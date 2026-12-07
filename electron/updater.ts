import { Notification, app, BrowserWindow } from 'electron';
import path from 'path';
import fs from 'fs';
import https from 'https';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const GITHUB_API_LATEST_RELEASE =
  'https://api.github.com/repos/satya7799/Zion-Habit-Tracker/releases/latest';

export interface UpdaterStatus {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'downloading'
    | 'downloaded'
    | 'not-available'
    | 'dev-mode'
    | 'error';
  version?: string;
  releaseDate?: string;
  releaseNotes?: string;
  percent?: number;
  bytesPerSecond?: number;
  transferred?: number;
  total?: number;
  error?: string;
  message?: string;
}

interface OtaManifest {
  version: string;
  entryHtml: string;
  updatedAt: string;
}

let lastStatus: UpdaterStatus = {
  status: 'idle',
  version: app?.getVersion ? app.getVersion() : '2.0.1',
};

let isSilentBackgroundCheck = false;
let isUpdatingInPlace = false;

function compareSemver(v1: string, v2: string): number {
  const clean1 = (v1 || '').replace(/^v/, '').trim();
  const clean2 = (v2 || '').replace(/^v/, '').trim();
  const parts1 = clean1.split('.').map((p) => parseInt(p, 10) || 0);
  const parts2 = clean2.split('.').map((p) => parseInt(p, 10) || 0);
  const len = Math.max(parts1.length, parts2.length);
  for (let i = 0; i < len; i++) {
    const n1 = parts1[i] ?? 0;
    const n2 = parts2[i] ?? 0;
    if (n1 > n2) return 1;
    if (n1 < n2) return -1;
  }
  return 0;
}

function getOtaManifestPath(): string {
  return path.join(app.getPath('userData'), 'ota-manifest.json');
}

export function getOtaManifest(): OtaManifest | null {
  try {
    const manifestPath = getOtaManifestPath();
    if (!fs.existsSync(manifestPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as OtaManifest;
    if (parsed?.version && parsed?.entryHtml && fs.existsSync(parsed.entryHtml)) {
      return parsed;
    }
  } catch {
    // ignore corrupt manifest
  }
  return null;
}

export function getEffectiveAppVersion(): string {
  const baseVersion = app?.getVersion ? app.getVersion() : '2.0.1';
  const manifest = getOtaManifest();
  if (manifest && compareSemver(manifest.version, baseVersion) > 0) {
    return manifest.version;
  }
  return baseVersion;
}

export function resolveRendererEntryPath(defaultHtmlPath: string): string {
  const baseVersion = app?.getVersion ? app.getVersion() : '2.0.1';
  const manifest = getOtaManifest();
  if (manifest && compareSemver(manifest.version, baseVersion) >= 0) {
    return manifest.entryHtml;
  }
  return defaultHtmlPath;
}

function emitStatus(win: BrowserWindow | null, status: UpdaterStatus): void {
  lastStatus = status;
  if (win && !win.isDestroyed()) {
    win.webContents.send('updater:status', status);
  }
}

function fetchJson(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'Zion-Habit-Tracker-Updater',
          Accept: 'application/vnd.github.v3+json',
        },
      },
      (res) => {
        if (
          res.statusCode &&
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          res.resume();
          fetchJson(res.headers.location).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error('Request timed out'));
    });
  });
}

function downloadFileWithProgress(
  url: string,
  destPath: string,
  onProgress: (percent: number, transferred: number, total: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'Zion-Habit-Tracker-Updater',
        },
      },
      (res) => {
        if (
          res.statusCode &&
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          res.resume();
          downloadFileWithProgress(res.headers.location, destPath, onProgress).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`Download failed with HTTP ${res.statusCode}`));
          return;
        }

        const total = parseInt(res.headers['content-length'] || '0', 10) || 0;
        let transferred = 0;
        const fileStream = fs.createWriteStream(destPath);

        res.on('data', (chunk: Buffer) => {
          transferred += chunk.length;
          const pct = total > 0 ? Math.min(95, Math.round((transferred / total) * 90)) : 50;
          onProgress(pct, transferred, total);
        });

        res.pipe(fileStream);
        fileStream.on('finish', () => {
          fileStream.close();
          resolve();
        });
        fileStream.on('error', (err) => {
          fileStream.close();
          reject(err);
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(60000, () => {
      req.destroy(new Error('Download timed out'));
    });
  });
}

function findWorkspaceRoot(): string | null {
  const candidates = [
    path.resolve(__dirname, '..'),
    app.getAppPath(),
    process.cwd(),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, '.git')) && fs.existsSync(path.join(dir, 'package.json'))) {
      return dir;
    }
  }
  return null;
}

function findDistHtmlRecursive(rootDir: string, depth = 0): string | null {
  if (depth > 3) return null;
  const direct = path.join(rootDir, 'dist', 'index.html');
  if (fs.existsSync(direct)) return direct;
  const rootIndex = path.join(rootDir, 'index.html');
  if (depth > 0 && fs.existsSync(rootIndex) && fs.existsSync(path.join(rootDir, 'assets'))) {
    return rootIndex;
  }
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== '.git') {
      const found = findDistHtmlRecursive(path.join(rootDir, entry.name), depth + 1);
      if (found) return found;
    }
  }
  return null;
}

export function setupAutoUpdater(getMainWindow: () => BrowserWindow | null): void {
  // Check silently on startup after 6 seconds and auto-apply in-place (no .exe)
  setTimeout(() => {
    void checkUpdate(false, getMainWindow());
  }, 6000);

  // Real-time periodic background check every 30 minutes
  setInterval(() => {
    void checkUpdate(false, getMainWindow());
  }, 30 * 60 * 1000);
}

export async function checkUpdate(
  manual = false,
  win: BrowserWindow | null = null
): Promise<UpdaterStatus> {
  isSilentBackgroundCheck = !manual;
  const currentVersion = getEffectiveAppVersion();

  if (manual) {
    emitStatus(win, { status: 'checking', version: currentVersion });
  }

  try {
    const data = await fetchJson(GITHUB_API_LATEST_RELEASE);
    const latestVersion = String(data?.tag_name || '').replace(/^v/, '').trim();

    if (latestVersion && compareSemver(latestVersion, currentVersion) > 0) {
      const availableStatus: UpdaterStatus = {
        status: 'available',
        version: latestVersion,
        releaseDate: data?.published_at,
        releaseNotes: data?.body,
        message: `New version v${latestVersion} is ready to update in-place (no .exe download required).`,
      };
      emitStatus(win, availableStatus);

      if (Notification.isSupported() && !isSilentBackgroundCheck) {
        const iconPath = path.join(__dirname, '../assets/icon.png');
        new Notification({
          title: 'Zion Update Available',
          body: `Version ${latestVersion} is updating automatically in-place (no .exe).`,
          icon: fs.existsSync(iconPath) ? iconPath : undefined,
        }).show();
      }

      // Automatic real-time background update without downloading an .exe
      if (!manual && !isUpdatingInPlace) {
        void performInPlaceUpdate(win, latestVersion);
      }
      return availableStatus;
    }

    const upToDate: UpdaterStatus = {
      status: 'not-available',
      version: currentVersion,
      message: 'You are running the latest version.',
    };
    if (manual) {
      emitStatus(win, upToDate);
    } else {
      lastStatus = upToDate;
    }
    return upToDate;
  } catch (err: any) {
    const rawMsg = err?.message || 'Could not check for updates.';
    const friendly =
      rawMsg.includes('404')
        ? 'No new update releases published yet.'
        : rawMsg.includes('timed out') || rawMsg.includes('ENOTFOUND') || rawMsg.includes('EAI_AGAIN')
        ? 'Network connection unavailable.'
        : rawMsg;

    const errStatus: UpdaterStatus = {
      status: 'error',
      version: currentVersion,
      error: friendly,
    };
    if (manual) {
      emitStatus(win, errStatus);
    } else {
      lastStatus = errStatus;
    }
    return errStatus;
  }
}

/**
 * Updates the entire application version in-place WITHOUT downloading or running an .exe installer.
 * - If running inside a Git workspace: pulls latest changes and rebuilds `dist` + `dist-electron`.
 * - If running standalone/packaged: downloads the release bundle (.zip / zipball, never .exe),
 *   extracts it to userData/ota-app, and registers it in ota-manifest.json.
 */
export async function performInPlaceUpdate(
  win: BrowserWindow | null = null,
  targetVersion?: string
): Promise<UpdaterStatus> {
  if (isUpdatingInPlace) {
    return lastStatus;
  }
  isUpdatingInPlace = true;

  try {
    const currentVersion = getEffectiveAppVersion();
    emitStatus(win, {
      status: 'downloading',
      version: targetVersion || currentVersion,
      percent: 10,
      message: 'Preparing in-place update (no .exe)...',
    });

    const workspaceRoot = findWorkspaceRoot();

    if (workspaceRoot) {
      // Mode 1: Git + npm workspace in-place update
      emitStatus(win, {
        status: 'downloading',
        version: targetVersion || currentVersion,
        percent: 25,
        message: 'Pulling latest version from GitHub...',
      });

      await execAsync('git fetch origin --tags', { cwd: workspaceRoot });
      try {
        await execAsync('git pull --ff-only origin main', { cwd: workspaceRoot });
      } catch {
        if (targetVersion) {
          await execAsync(`git checkout v${targetVersion.replace(/^v/, '')}`, { cwd: workspaceRoot });
        } else {
          throw new Error('Could not fast-forward local branch. Please commit or stash local changes.');
        }
      }

      emitStatus(win, {
        status: 'downloading',
        version: targetVersion || currentVersion,
        percent: 65,
        message: 'Building updated app bundle (no .exe)...',
      });

      await execAsync('npm run build', { cwd: workspaceRoot });

      let updatedVersion = targetVersion || currentVersion;
      try {
        const pkg = JSON.parse(fs.readFileSync(path.join(workspaceRoot, 'package.json'), 'utf8'));
        if (pkg?.version) updatedVersion = pkg.version;
      } catch {}

      const doneStatus: UpdaterStatus = {
        status: 'downloaded',
        version: updatedVersion,
        percent: 100,
        message: `v${updatedVersion} built in-place. Restart to apply.`,
      };
      emitStatus(win, doneStatus);
      return doneStatus;
    }

    // Mode 2: Standalone OTA Zip Bundle Update (No .exe)
    const release = await fetchJson(GITHUB_API_LATEST_RELEASE);
    const latestVersion = String(release?.tag_name || targetVersion || currentVersion)
      .replace(/^v/, '')
      .trim();

    const assets = Array.isArray(release?.assets) ? release.assets : [];
    const zipAsset = assets.find(
      (a: any) =>
        typeof a?.name === 'string' &&
        a.name.toLowerCase().endsWith('.zip') &&
        !a.name.toLowerCase().includes('source')
    );
    const bundleUrl: string | undefined = zipAsset?.browser_download_url || release?.zipball_url;

    if (!bundleUrl) {
      throw new Error('No OTA bundle archive found in the latest GitHub release.');
    }

    const userData = app.getPath('userData');
    const tempZipPath = path.join(userData, 'ota-update.zip');
    const otaDir = path.join(userData, 'ota-app');

    await downloadFileWithProgress(bundleUrl, tempZipPath, (percent, transferred, total) => {
      emitStatus(win, {
        status: 'downloading',
        version: latestVersion,
        percent,
        transferred,
        total,
        message: `Downloading v${latestVersion} app bundle...`,
      });
    });

    emitStatus(win, {
      status: 'downloading',
      version: latestVersion,
      percent: 96,
      message: `Extracting v${latestVersion} in-place...`,
    });

    if (fs.existsSync(otaDir)) {
      fs.rmSync(otaDir, { recursive: true, force: true });
    }
    fs.mkdirSync(otaDir, { recursive: true });

    if (process.platform === 'win32') {
      await execAsync(
        `powershell -NoProfile -Command "Expand-Archive -LiteralPath '${tempZipPath.replace(/'/g, "''")}' -DestinationPath '${otaDir.replace(/'/g, "''")}' -Force"`
      );
    } else {
      await execAsync(`unzip -o "${tempZipPath}" -d "${otaDir}"`);
    }

    try {
      fs.unlinkSync(tempZipPath);
    } catch {}

    let entryHtml = findDistHtmlRecursive(otaDir);
    if (!entryHtml) {
      // If it was a source zipball without prebuilt dist, try building web bundle if npm exists
      const extractedDirs = fs
        .readdirSync(otaDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => path.join(otaDir, d.name));
      const pkgDir = [otaDir, ...extractedDirs].find((d) =>
        fs.existsSync(path.join(d, 'package.json'))
      );
      if (pkgDir) {
        await execAsync('npm install --omit=dev && npm run build:web', { cwd: pkgDir });
        entryHtml = findDistHtmlRecursive(pkgDir);
      }
    }

    if (!entryHtml) {
      throw new Error('Downloaded archive did not contain a runnable web bundle (dist/index.html).');
    }

    const manifest: OtaManifest = {
      version: latestVersion,
      entryHtml,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(getOtaManifestPath(), JSON.stringify(manifest, null, 2), 'utf8');

    const doneStatus: UpdaterStatus = {
      status: 'downloaded',
      version: latestVersion,
      percent: 100,
      message: `v${latestVersion} installed in-place. Restart to launch new version.`,
    };
    emitStatus(win, doneStatus);
    return doneStatus;
  } catch (err: any) {
    const errStatus: UpdaterStatus = {
      status: 'error',
      error: err?.message || 'In-place update failed.',
    };
    emitStatus(win, errStatus);
    return errStatus;
  } finally {
    isUpdatingInPlace = false;
  }
}

export function getLastStatus(): UpdaterStatus {
  return lastStatus;
}

export function quitAndInstall(): void {
  app.relaunch();
  app.exit(0);
}
