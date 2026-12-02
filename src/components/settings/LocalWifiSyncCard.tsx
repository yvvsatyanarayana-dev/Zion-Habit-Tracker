import React, { useState, useEffect } from 'react';
import {
  Wifi,
  Smartphone,
  Monitor,
  RefreshCw,
  ArrowLeftRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  Copy,
  Check,
  ShieldCheck,
  Power,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { useHabitStore } from '../../store/useHabitStore';
import {
  parseSyncEndpoint,
  pingLanHost,
  pullFromLanHost,
  pushToLanHost,
  smartMergeWithLanHost,
} from '../../lib/localSyncMerge';

const LAST_HOST_KEY = 'zion_last_lan_sync_host';
const LAST_PIN_KEY = 'zion_last_lan_sync_pin';

interface HostStatus {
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

export const LocalWifiSyncCard: React.FC = () => {
  const exportData = useHabitStore((s) => s.exportData);
  const importData = useHabitStore((s) => s.importData);

  const hasElectronHost = typeof window !== 'undefined' && Boolean(window.api?.lanSync);

  // Desktop Host State
  const [hostStatus, setHostStatus] = useState<HostStatus | null>(null);
  const [startingHost, setStartingHost] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Client Sync State (Android or Peer Desktop)
  const [hostInput, setHostInput] = useState(() => localStorage.getItem(LAST_HOST_KEY) || '');
  const [pinInput, setPinInput] = useState(() => localStorage.getItem(LAST_PIN_KEY) || '');
  const [syncBusy, setSyncBusy] = useState<'ping' | 'merge' | 'pull' | 'push' | null>(null);
  const [syncMessage, setSyncMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const lanSync = window.api?.lanSync;
    if (!lanSync) return;

    void lanSync.getStatus().then((st: HostStatus) => {
      if (st) setHostStatus(st);
    }).catch(() => {});

    const unsub = lanSync.onStatusUpdated?.((st: HostStatus) => {
      if (st) setHostStatus(st);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const handleToggleHost = async () => {
    const lanSync = window.api?.lanSync;
    if (!lanSync) return;
    setStartingHost(true);
    try {
      const next = hostStatus?.running ? await lanSync.stop() : await lanSync.start();
      setHostStatus(next);
    } catch (err: any) {
      setSyncMessage({ type: 'error', text: err?.message || 'Failed to toggle Wi-Fi sync host.' });
    } finally {
      setStartingHost(false);
    }
  };

  const handleCopySyncCode = async () => {
    if (!hostStatus?.syncCode) return;
    try {
      await navigator.clipboard.writeText(hostStatus.syncCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {}
  };

  const handleHostInputChange = (val: string) => {
    setHostInput(val);
    if (val.trim().startsWith('zion://')) {
      const parsed = parseSyncEndpoint(val, pinInput);
      if (parsed?.pin) {
        setPinInput(parsed.pin);
      }
    }
  };

  const resolveCredentials = (): { baseUrl: string; pin: string } | null => {
    const parsed = parseSyncEndpoint(hostInput, pinInput);
    if (!parsed || !parsed.baseUrl) {
      setSyncMessage({ type: 'error', text: 'Enter the Windows Sync Code or Host IP (e.g. 192.168.1.42:47821).' });
      return null;
    }
    if (!parsed.pin || parsed.pin.length < 4) {
      setSyncMessage({ type: 'error', text: 'Enter the 6-digit Sync PIN shown on Windows.' });
      return null;
    }
    localStorage.setItem(LAST_HOST_KEY, hostInput.trim());
    localStorage.setItem(LAST_PIN_KEY, parsed.pin);
    return parsed;
  };

  const handlePing = async () => {
    const creds = resolveCredentials();
    if (!creds) return;
    setSyncBusy('ping');
    setSyncMessage(null);
    const res = await pingLanHost(creds.baseUrl, creds.pin);
    setSyncBusy(null);
    if (res.ok) {
      setSyncMessage({
        type: 'ok',
        text: `Connected to "${res.deviceName || 'Windows PC'}" on local Wi-Fi.`,
      });
    } else {
      setSyncMessage({ type: 'error', text: res.error || 'Could not reach Windows host.' });
    }
  };

  const handleSmartMerge = async () => {
    const creds = resolveCredentials();
    if (!creds) return;
    setSyncBusy('merge');
    setSyncMessage(null);
    try {
      const localPayload = JSON.parse(await exportData());
      const { merged, stats } = await smartMergeWithLanHost(creds.baseUrl, creds.pin, localPayload);
      await importData(JSON.stringify(merged));
      setSyncMessage({
        type: 'ok',
        text: `2-Way Sync complete! Both devices now have ${stats.habitsTotal} habits and ${stats.checkinsTotal} check-ins.`,
      });
    } catch (err: any) {
      setSyncMessage({ type: 'error', text: err?.message || '2-Way Sync failed.' });
    } finally {
      setSyncBusy(null);
    }
  };

  const handlePullFromHost = async () => {
    const creds = resolveCredentials();
    if (!creds) return;
    setSyncBusy('pull');
    setSyncMessage(null);
    try {
      const remotePayload = await pullFromLanHost(creds.baseUrl, creds.pin);
      const ok = await importData(JSON.stringify(remotePayload));
      if (!ok) throw new Error('Failed to import snapshot from Windows.');
      setSyncMessage({
        type: 'ok',
        text: 'Pulled latest data from Windows to this device.',
      });
    } catch (err: any) {
      setSyncMessage({ type: 'error', text: err?.message || 'Pull failed.' });
    } finally {
      setSyncBusy(null);
    }
  };

  const handlePushToHost = async () => {
    const creds = resolveCredentials();
    if (!creds) return;
    setSyncBusy('push');
    setSyncMessage(null);
    try {
      const localPayload = JSON.parse(await exportData());
      await pushToLanHost(creds.baseUrl, creds.pin, localPayload);
      setSyncMessage({
        type: 'ok',
        text: 'Pushed this device’s data to Windows successfully.',
      });
    } catch (err: any) {
      setSyncMessage({ type: 'error', text: err?.message || 'Push failed.' });
    } finally {
      setSyncBusy(null);
    }
  };

  return (
    <Card className="space-y-5 lg:col-span-2">
      <div
        style={{ borderColor: 'var(--border-subtle)' }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3"
      >
        <div className="flex items-center gap-2.5">
          <Wifi size={18} className="text-emerald-400 shrink-0" />
          <div>
            <h2
              style={{ color: 'var(--text-primary)', letterSpacing: '-0.015em' }}
              className="text-[16px] font-bold flex items-center gap-2 flex-wrap"
            >
              <span>Local Wi-Fi Sync (Windows &harr; Android)</span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                ZERO CLOUD
              </span>
            </h2>
            <p style={{ color: 'var(--text-muted)' }} className="text-[11.5px] mt-0.5">
              Keep Windows and Android 100% synchronized over your local Wi-Fi or mobile hotspot with no cloud server.
            </p>
          </div>
        </div>
      </div>

      {/* Desktop Host Section (Windows) */}
      {hasElectronHost && (
        <div
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: hostStatus?.running ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-subtle)',
          }}
          className="p-4 rounded-2xl border space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-400 shrink-0">
                <Monitor size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Windows Sync Host {hostStatus?.running ? '(Active)' : '(Offline)'}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Start host on Windows, then enter the Sync Code or IP + PIN on your Android phone.
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={startingHost}
              onClick={handleToggleHost}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                hostStatus?.running
                  ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25'
                  : 'bg-emerald-600 text-white hover:bg-emerald-500'
              }`}
            >
              <Power size={13} />
              <span>{hostStatus?.running ? 'Stop Sync Host' : 'Start Wi-Fi Sync Host'}</span>
            </button>
          </div>

          {hostStatus?.running && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Host Address</div>
                <div className="text-xs font-mono font-bold text-[var(--text-primary)] mt-1 break-all">
                  {hostStatus.primaryUrl.replace('http://', '')}
                </div>
                {hostStatus.urls.length > 1 && (
                  <div className="text-[10px] text-[var(--text-muted)] mt-1">
                    Alt: {hostStatus.urls.slice(1).map((u) => u.replace('http://', '')).join(', ')}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">6-Digit Sync PIN</div>
                <div className="text-lg font-mono font-black tracking-widest text-emerald-400 mt-0.5">
                  {hostStatus.pin}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex flex-col justify-between gap-2">
                <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">1-Click Sync Code</div>
                <button
                  type="button"
                  onClick={handleCopySyncCode}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-indigo-500/25 cursor-pointer"
                >
                  {copiedCode ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                  <span>{copiedCode ? 'Copied Sync Code' : 'Copy Sync Code'}</span>
                </button>
              </div>
            </div>
          )}

          {hostStatus?.lastSyncSummary && (
            <div className="text-[11px] text-emerald-400 flex items-center gap-1.5 pt-1">
              <ShieldCheck size={13} />
              <span>{hostStatus.lastSyncSummary}</span>
            </div>
          )}
        </div>
      )}

      {/* Client Sync Section (Android or Peer PC) */}
      <div
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        className="p-4 rounded-2xl border space-y-3.5"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Smartphone size={18} />
          </div>
          <div>
            <div className="text-xs font-bold text-[var(--text-primary)]">
              Connect &amp; Sync with Windows Host
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Paste the Sync Code (or IP + PIN) from your Windows Zion Settings while on the same Wi-Fi/Hotspot.
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="sm:col-span-2">
            <label className="block text-[10.5px] font-mono uppercase text-[var(--text-muted)] mb-1">
              Sync Code or Host IP:Port
            </label>
            <input
              type="text"
              value={hostInput}
              onChange={(e) => handleHostInputChange(e.target.value)}
              placeholder="zion://192.168.1.42:47821?pin=123456 or 192.168.1.42:47821"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          <div>
            <label className="block text-[10.5px] font-mono uppercase text-[var(--text-muted)] mb-1">
              6-Digit PIN
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="123456"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-emerald-500/50"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={syncBusy !== null}
            onClick={handleSmartMerge}
            className="flex-1 min-w-[160px] py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowLeftRight size={14} className={syncBusy === 'merge' ? 'animate-spin' : ''} />
            <span>{syncBusy === 'merge' ? 'Merging...' : 'Smart 2-Way Sync'}</span>
          </button>

          <button
            type="button"
            disabled={syncBusy !== null}
            onClick={handlePullFromHost}
            className="py-2.5 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowDownToLine size={13} />
            <span>{syncBusy === 'pull' ? 'Pulling...' : 'Pull from Windows'}</span>
          </button>

          <button
            type="button"
            disabled={syncBusy !== null}
            onClick={handlePushToHost}
            className="py-2.5 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowUpFromLine size={13} />
            <span>{syncBusy === 'push' ? 'Pushing...' : 'Push to Windows'}</span>
          </button>

          <button
            type="button"
            disabled={syncBusy !== null}
            onClick={handlePing}
            className="py-2.5 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={syncBusy === 'ping' ? 'animate-spin' : ''} />
            <span>Test</span>
          </button>
        </div>

        {syncMessage && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              syncMessage.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
            }`}
          >
            {syncMessage.type === 'ok' ? (
              <ShieldCheck size={14} className="shrink-0" />
            ) : (
              <AlertCircle size={14} className="shrink-0" />
            )}
            <span>{syncMessage.text}</span>
          </div>
        )}
      </div>
    </Card>
  );
};
