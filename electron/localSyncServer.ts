import http from 'http';
import os from 'os';
import { BrowserWindow, ipcMain } from 'electron';

export interface LanSyncHostInfo {
  running: boolean;
  port: number;
  pin: string;
  urls: string[];
  primaryUrl: string;
  syncCode: string;
  deviceName: string;
  lastSyncAt?: string;
  lastSyncSummary?: string;
}

let server: http.Server | null = null;
let currentPort = 47821;
let currentPin = '';
let lastSyncAt: string | undefined;
let lastSyncSummary: string | undefined;
let requestCounter = 0;

function getLanIpv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];

  for (const name of Object.keys(interfaces)) {
    const list = interfaces[name] || [];
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }

  // Prioritize typical Wi-Fi / Hotspot subnets (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  return addresses.sort((a, b) => {
    const score = (ip: string) =>
      ip.startsWith('192.168.') ? 3 : ip.startsWith('10.') ? 2 : 1;
    return score(b) - score(a);
  });
}

function generatePin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function setCorsHeaders(res: http.ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-zion-pin');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
}

function readJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const MAX_BYTES = 25 * 1024 * 1024; // 25 MB safety limit

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function invokeRendererSync(
  getMainWindow: () => BrowserWindow | null,
  action: 'export' | 'import' | 'merge',
  payload?: any
): Promise<any> {
  return new Promise((resolve, reject) => {
    const win = getMainWindow();
    if (!win || win.isDestroyed()) {
      reject(new Error('Zion desktop window is not active.'));
      return;
    }

    const requestId = `sync_${Date.now()}_${++requestCounter}`;
    const responseChannel = `lan-sync:response:${requestId}`;

    const timeout = setTimeout(() => {
      ipcMain.removeAllListeners(responseChannel);
      reject(new Error('Desktop app did not respond in time.'));
    }, 15000);

    ipcMain.once(responseChannel, (_event, result: { ok: boolean; data?: any; error?: string }) => {
      clearTimeout(timeout);
      if (result?.ok) {
        resolve(result.data);
      } else {
        reject(new Error(result?.error || 'Renderer sync failed'));
      }
    });

    win.webContents.send('lan-sync:request', { requestId, action, payload });
  });
}

export function getLanSyncStatus(): LanSyncHostInfo {
  const ips = getLanIpv4Addresses();
  const urls = ips.map((ip) => `http://${ip}:${currentPort}`);
  const primaryIp = ips[0] || '127.0.0.1';
  const primaryUrl = `http://${primaryIp}:${currentPort}`;
  const syncCode = server ? `zion://${primaryIp}:${currentPort}?pin=${currentPin}` : '';

  return {
    running: Boolean(server),
    port: currentPort,
    pin: currentPin,
    urls,
    primaryUrl,
    syncCode,
    deviceName: os.hostname(),
    lastSyncAt,
    lastSyncSummary,
  };
}

export async function startLanSyncServer(
  getMainWindow: () => BrowserWindow | null
): Promise<LanSyncHostInfo> {
  if (server) {
    return getLanSyncStatus();
  }

  currentPin = generatePin();

  const createAndListen = (port: number): Promise<number> => {
    return new Promise((resolve, reject) => {
      const httpServer = http.createServer(async (req, res) => {
        setCorsHeaders(res);

        if (req.method === 'OPTIONS') {
          res.writeHead(204);
          res.end();
          return;
        }

        const pinHeader = String(req.headers['x-zion-pin'] || '').trim();
        if (pinHeader !== currentPin) {
          res.writeHead(401);
          res.end(JSON.stringify({ ok: false, error: 'Invalid 6-digit Sync PIN' }));
          return;
        }

        try {
          if (req.method === 'GET' && req.url === '/ping') {
            res.writeHead(200);
            res.end(
              JSON.stringify({
                ok: true,
                app: 'Zion',
                deviceName: os.hostname(),
              })
            );
            return;
          }

          if (req.method === 'GET' && req.url === '/sync/export') {
            const payload = await invokeRendererSync(getMainWindow, 'export');
            lastSyncAt = new Date().toISOString();
            lastSyncSummary = 'Android pulled snapshot from Windows';
            const win = getMainWindow();
            if (win && !win.isDestroyed()) {
              win.webContents.send('lan-sync:status-updated', getLanSyncStatus());
            }
            res.writeHead(200);
            res.end(JSON.stringify({ ok: true, payload }));
            return;
          }

          if (req.method === 'POST' && req.url === '/sync/import') {
            const body = await readJsonBody(req);
            await invokeRendererSync(getMainWindow, 'import', body);
            lastSyncAt = new Date().toISOString();
            lastSyncSummary = 'Android pushed snapshot to Windows';
            const win = getMainWindow();
            if (win && !win.isDestroyed()) {
              win.webContents.send('lan-sync:status-updated', getLanSyncStatus());
            }
            res.writeHead(200);
            res.end(JSON.stringify({ ok: true }));
            return;
          }

          if (req.method === 'POST' && req.url === '/sync/merge') {
            const body = await readJsonBody(req);
            const result = await invokeRendererSync(getMainWindow, 'merge', body);
            lastSyncAt = new Date().toISOString();
            lastSyncSummary = `2-Way Sync complete (${result?.stats?.habitsTotal ?? 0} habits, ${result?.stats?.checkinsTotal ?? 0} check-ins)`;
            const win = getMainWindow();
            if (win && !win.isDestroyed()) {
              win.webContents.send('lan-sync:status-updated', getLanSyncStatus());
            }
            res.writeHead(200);
            res.end(JSON.stringify({ ok: true, merged: result.merged, stats: result.stats }));
            return;
          }

          res.writeHead(404);
          res.end(JSON.stringify({ ok: false, error: 'Endpoint not found' }));
        } catch (err: any) {
          res.writeHead(500);
          res.end(JSON.stringify({ ok: false, error: err?.message || 'Sync error' }));
        }
      });

      httpServer.on('error', (err: any) => {
        reject(err);
      });

      httpServer.listen(port, '0.0.0.0', () => {
        const addr = httpServer.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : port;
        server = httpServer;
        resolve(boundPort);
      });
    });
  };

  try {
    currentPort = await createAndListen(47821);
  } catch {
    currentPort = await createAndListen(0);
  }

  return getLanSyncStatus();
}

export function stopLanSyncServer(): LanSyncHostInfo {
  if (server) {
    try {
      server.close();
    } catch {}
    server = null;
  }
  currentPin = '';
  return getLanSyncStatus();
}
