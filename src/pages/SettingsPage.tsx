import React, { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { Header } from '../components/ui/Header';
import { Card } from '../components/ui/Card';
import { ToggleSwitch } from '../components/ui/ToggleSwitch';
import { useHabitStore } from '../store/useHabitStore';
import {
  Download,
  Upload,
  RotateCcw,
  Bell,
  Calendar,
  Sparkles,
  Shield,
  ShieldAlert,
  Brain,
  Palette,
  Sun,
  Moon,
  Check,
  Table,
  LayoutGrid,
  FolderOpen,
  Monitor,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  Copy,
  FileText,
  Trash2,
  AlertTriangle,
  Smartphone,
  X,
} from 'lucide-react';
import type { WeekStartDay, ClockFormat, DensityMode } from '../lib/types';
import {
  exportCSVHistory,
  exportCSVMatrix,
  exportJSONBackup,
  copyBackupToClipboard,
} from '../lib/exportUtils';
import { sound } from '../lib/audio';
import { APP_VERSION, GITHUB_RELEASES_URL } from '../lib/constants';
import { checkGitHubUpdate, applyAndroidOtaUpdate, openExternalUrl, UpdateInfo } from '../lib/updaterService';
import { ACCENT_PRESETS, getSavedAccentPreset, applyAccentPreset, type AccentPresetId } from '../lib/themePresets';

const LocalWifiSyncCard = lazy(() =>
  import('../components/settings/LocalWifiSyncCard').then((m) => ({ default: m.LocalWifiSyncCard }))
);
import {
  isAndroidApp,
  showAndroidTestReminder,
  syncAndroidDailyReminder,
  sendOsNotification,
} from '../lib/reminders';

export const SettingsPage: React.FC = () => {
  const settings = useHabitStore((s) => s.settings);
  const updateSetting = useHabitStore((s) => s.updateSetting);
  const importData = useHabitStore((s) => s.importData);
  const resetAllData = useHabitStore((s) => s.resetAllData);
  const uninstallApp = useHabitStore((s) => s.uninstallApp);
  const habits = useHabitStore((s) => s.habits);
  const checkins = useHabitStore((s) => s.checkins);
  const allCheckinsList = useHabitStore((s) => s.allCheckinsList);
  const habitDependencies = useHabitStore((s) => s.habitDependencies);
  const wellnessLogs = useHabitStore((s) => s.wellnessLogs);
  const skipReasons = useHabitStore((s) => s.skipReasons);
  const usersList = useHabitStore((s) => s.usersList);
  const currentDate = useHabitStore((s) => s.currentDate);
  const setFocusShieldModalOpen = useHabitStore((s) => s.setFocusShieldModalOpen);
  const setGhostDebriefOpen = useHabitStore((s) => s.setGhostDebriefOpen);
  const setCircadianModalOpen = useHabitStore((s) => s.setCircadianModalOpen);
  const setAndroidWidgetStudioOpen = useHabitStore((s) => s.setAndroidWidgetStudioOpen);

  const [notificationStatus, setNotificationStatus] = useState<string>('');
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [uninstallModalOpen, setUninstallModalOpen] = useState(false);
  const [uninstallInput, setUninstallInput] = useState('');
  const [isWipingData, setIsWipingData] = useState(false);
  const [isUninstalling, setIsUninstalling] = useState(false);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteContent, setPasteContent] = useState('');
  const [pasteStatus, setPasteStatus] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateInfo | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentTheme = settings.theme || 'dark';
  const isAndroid = isAndroidApp();
  const [readyToInstallVersion, setReadyToInstallVersion] = useState<string | null>(null);
  const [applyingInPlace, setApplyingInPlace] = useState(false);
  const [inPlaceProgressMsg, setInPlaceProgressMsg] = useState<string | null>(null);
  const [accentPreset, setAccentPreset] = useState<AccentPresetId>(() => getSavedAccentPreset());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.api?.updater?.onUpdateDownloaded) return;
    return window.api.updater.onUpdateDownloaded((info) => {
      setApplyingInPlace(false);
      setInPlaceProgressMsg(null);
      setReadyToInstallVersion(info?.version || 'latest');
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.api?.updater?.onStatus) return;
    return window.api.updater.onStatus((status) => {
      if (status?.status === 'downloading') {
        setApplyingInPlace(true);
        setInPlaceProgressMsg(
          status.message
            ? `${status.message} (${status.percent || 0}%)`
            : `Updating in-place... ${status.percent || 0}%`
        );
      } else if (status?.status === 'downloaded') {
        setApplyingInPlace(false);
        setInPlaceProgressMsg(null);
        setReadyToInstallVersion(status.version || 'latest');
      } else if (status?.status === 'error') {
        setApplyingInPlace(false);
        setInPlaceProgressMsg(null);
        if (status.error) setUpdateError(status.error);
      }
    });
  }, []);

  useEffect(() => {
    if (!isAndroid) return;
    let active = true;
    void syncAndroidDailyReminder(settings.reminder_time)
      .then((status) => {
        if (active) {
          setNotificationStatus(
            status ?? (settings.reminder_time ? 'Daily reminder is set on this device.' : '')
          );
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to schedule Android daily reminder:', error);
        if (active) {
          setNotificationStatus(
            error instanceof Error
              ? error.message
              : 'Could not schedule the reminder. Check Android notification settings and try again.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, [isAndroid, settings.reminder_time]);

  const handleExportJSON = async () => {
    const res = await exportJSONBackup(habits, checkins, allCheckinsList, settings, currentDate, {
      dependencies: habitDependencies,
      wellnessLogs,
      skipReasons,
      usersList,
    });
    setNotificationStatus(res.message);
    setTimeout(() => setNotificationStatus(''), 4500);
  };

  const handleCopyJSONBackup = async () => {
    const res = await copyBackupToClipboard(habits, checkins, allCheckinsList, settings, currentDate, {
      dependencies: habitDependencies,
      wellnessLogs,
      skipReasons,
      usersList,
    });
    setNotificationStatus(res.message);
    setTimeout(() => setNotificationStatus(''), 4500);
  };

  const handleExportCSV = async () => {
    const res = await exportCSVHistory(habits, checkins, allCheckinsList, settings, currentDate);
    setNotificationStatus(res.message);
    setTimeout(() => setNotificationStatus(''), 4500);
  };

  const handleExportMatrix = async () => {
    const res = await exportCSVMatrix(habits, checkins, allCheckinsList, settings, currentDate);
    setNotificationStatus(res.message);
    setTimeout(() => setNotificationStatus(''), 4500);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        const success = await importData(content);
        if (success) {
          setNotificationStatus('Backup data imported and restored successfully!');
        } else {
          setNotificationStatus('Failed to import data. Please ensure it is a valid Zion backup JSON.');
        }
        setTimeout(() => setNotificationStatus(''), 4500);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteRestore = async () => {
    if (!pasteContent.trim()) {
      setPasteStatus('Please paste your backup JSON text first.');
      return;
    }
    try {
      const success = await importData(pasteContent.trim());
      if (success) {
        setPasteStatus('Backup restored successfully!');
        setNotificationStatus('Data restored successfully!');
        setTimeout(() => {
          setPasteModalOpen(false);
          setPasteContent('');
          setPasteStatus(null);
          setNotificationStatus('');
        }, 1200);
      } else {
        setPasteStatus('Invalid JSON backup structure. Please ensure it is valid Zion backup text.');
      }
    } catch {
      setPasteStatus('Failed to parse JSON. Please check for formatting errors.');
    }
  };

  const handleTestNotification = async () => {
    try {
      if (isAndroid) {
        const status = await showAndroidTestReminder();
        setNotificationStatus(status ?? 'Test notification will arrive in a few seconds.');
      } else {
        const sent = await sendOsNotification(
          'Zion Habit Tracker',
          'Daily Momentum Alert: Time to complete your daily protocol and protect your streaks!'
        );
        setNotificationStatus(
          sent
            ? 'Desktop notification dispatched successfully!'
            : 'Could not display notification. Check OS permissions in Windows Settings.'
        );
      }
    } catch (error) {
      console.error('Failed to send test reminder:', error);
      setNotificationStatus(
        error instanceof Error ? error.message : 'Could not send the test notification. Check notification permissions.'
      );
    }
    setTimeout(() => setNotificationStatus(''), 4500);
  };

  const handleReminderTimeChange = async (reminderTime: string) => {
    try {
      await updateSetting('reminder_time', reminderTime);
      setNotificationStatus(
        reminderTime
          ? `Daily reminder scheduled for ${reminderTime}`
          : 'Daily reminder disabled'
      );
      setTimeout(() => setNotificationStatus(''), 4000);
    } catch (error) {
      console.error('Failed to save daily reminder time:', error);
      setNotificationStatus(
        error instanceof Error ? error.message : 'Could not save the reminder time.'
      );
    }
  };

  const handleToggleStartup = async (checked: boolean) => {
    await updateSetting('launch_on_startup', checked);
    if (window.api?.os) {
      await window.api.os.setLaunchOnStartup(checked);
    }
    setNotificationStatus(checked ? 'Configured to launch on Windows startup' : 'Removed from Windows startup');
    setTimeout(() => setNotificationStatus(''), 4000);
  };

  const handleToggleTray = async (checked: boolean) => {
    await updateSetting('minimize_to_tray', checked);
    setNotificationStatus(checked ? 'Minimize to System Tray enabled' : 'Minimize to System Tray disabled');
    setTimeout(() => setNotificationStatus(''), 4000);
  };

  const handleOpenDataFolder = async () => {
    if (window.api?.os) {
      await window.api.os.openDataFolder();
      setNotificationStatus('Opened application data directory in Windows Explorer');
    } else {
      setNotificationStatus('Local directory access is available in the desktop application.');
    }
    setTimeout(() => setNotificationStatus(''), 4000);
  };

  return (
    <div className="w-full max-w-[1400px] mx-auto pb-16 space-y-6 animate-in fade-in duration-200">
      <Header title="Settings" />

      {/* SECTION: VISUAL THEME & AESTHETICS (Studio Dark / Crisp Slate Light) */}
      <Card className="space-y-4">
        <div
          style={{ borderColor: 'var(--border-subtle)' }}
          className="flex items-center gap-2 border-b pb-3"
        >
          <Palette size={18} style={{ color: 'var(--accent-primary)' }} />
          <div>
            <h2
              style={{ color: 'var(--text-primary)', letterSpacing: '-0.015em' }}
              className="text-[16px] font-bold"
            >
              Visual Theme & Atmosphere
            </h2>
            <p style={{ color: 'var(--text-secondary)' }} className="text-[12px] font-normal">
              Switch between Minimalist Studio Dark and Crisp Slate Light aesthetic
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          {/* Dark Mode Tile */}
          <button
            type="button"
            onClick={() => updateSetting('theme', 'dark')}
            style={{
              backgroundColor: currentTheme === 'dark' ? 'rgba(99, 102, 241, 0.08)' : 'var(--bg-surface)',
              borderColor: currentTheme === 'dark' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              boxShadow: currentTheme === 'dark' ? '0 0 20px rgba(99, 102, 241, 0.2)' : 'none',
            }}
            className="p-4 rounded-[14px] border text-left transition-all cursor-pointer flex items-start justify-between group"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div
                  style={{
                    backgroundColor: '#16161a',
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                    color: '#f4f4f6',
                  }}
                  className="w-8 h-8 rounded-[8px] flex items-center justify-center border"
                >
                  <Moon size={16} />
                </div>
                <div>
                  <span
                    style={{ color: 'var(--text-primary)' }}
                    className="text-[14px] font-bold block"
                  >
                    Studio Dark (Default)
                  </span>
                  <span style={{ color: 'var(--text-muted)' }} className="text-[11.5px]">
                    Deep Canvas (#0e0e11) · Raycast/Linear aesthetic
                  </span>
                </div>
              </div>

              {/* Swatch chips */}
              <div className="flex items-center gap-1.5 pt-1">
                <span className="w-5 h-5 rounded-full bg-[#0e0e11] border border-white/10" title="Canvas #0e0e11" />
                <span className="w-5 h-5 rounded-full bg-[#16161a] border border-white/10" title="Surface #16161a" />
                <span className="w-5 h-5 rounded-full bg-[#1c1c22] border border-white/10" title="Cards #1c1c22" />
                <span className="w-5 h-5 rounded-full bg-[#6366f1] border border-white/20" title="Accent Violet #6366f1" />
                <span className="w-5 h-5 rounded-full bg-[#10b981]" title="Emerald #10b981" />
              </div>
            </div>

            {currentTheme === 'dark' && (
              <div
                style={{ backgroundColor: 'var(--accent-primary)' }}
                className="w-5 h-5 rounded-full flex items-center justify-center text-white"
              >
                <Check size={12} strokeWidth={3} />
              </div>
            )}
          </button>

          {/* Light Mode Tile */}
          <button
            type="button"
            onClick={() => updateSetting('theme', 'light')}
            style={{
              backgroundColor: currentTheme === 'light' ? 'rgba(99, 102, 241, 0.08)' : 'var(--bg-surface)',
              borderColor: currentTheme === 'light' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              boxShadow: currentTheme === 'light' ? '0 0 20px rgba(99, 102, 241, 0.15)' : 'none',
            }}
            className="p-4 rounded-[14px] border text-left transition-all cursor-pointer flex items-start justify-between group"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    color: '#0f172a',
                  }}
                  className="w-8 h-8 rounded-[8px] flex items-center justify-center border"
                >
                  <Sun size={16} />
                </div>
                <div>
                  <span
                    style={{ color: 'var(--text-primary)' }}
                    className="text-[14px] font-bold block"
                  >
                    Crisp Slate Light
                  </span>
                  <span style={{ color: 'var(--text-muted)' }} className="text-[11.5px]">
                    Clean Canvas (#f8fafc) · Crisp daylight workspace
                  </span>
                </div>
              </div>

              {/* Swatch chips */}
              <div className="flex items-center gap-1.5 pt-1">
                <span className="w-5 h-5 rounded-full bg-[#f8fafc] border border-slate-300" title="Canvas #f8fafc" />
                <span className="w-5 h-5 rounded-full bg-[#ffffff] border border-slate-300" title="Surface #ffffff" />
                <span className="w-5 h-5 rounded-full bg-[#f1f5f9] border border-slate-300" title="Cards #f1f5f9" />
                <span className="w-5 h-5 rounded-full bg-[#6366f1] border border-slate-300" title="Accent Violet #6366f1" />
                <span className="w-5 h-5 rounded-full bg-[#10b981]" title="Emerald #10b981" />
              </div>
            </div>

            {currentTheme === 'light' && (
              <div
                style={{ backgroundColor: 'var(--accent-primary)' }}
                className="w-5 h-5 rounded-full flex items-center justify-center text-white"
              >
                <Check size={12} strokeWidth={3} />
              </div>
            )}
          </button>
        </div>

        {/* Studio Accent Color Presets */}
        <div
          style={{ borderColor: 'var(--border-subtle)' }}
          className="pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div>
            <div style={{ color: 'var(--text-primary)' }} className="text-xs font-bold">
              Studio Accent Color
            </div>
            <div style={{ color: 'var(--text-muted)' }} className="text-[11px]">
              Personalize rings, active indicators, and highlights across Dark &amp; Light themes
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {ACCENT_PRESETS.map((preset) => {
              const active = accentPreset === preset.id;
              const swatchColor = currentTheme === 'light' ? preset.lightPrimary : preset.darkPrimary;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setAccentPreset(preset.id);
                    applyAccentPreset(preset.id, currentTheme);
                  }}
                  style={{
                    backgroundColor: active ? 'var(--bg-surface-elevated)' : 'var(--bg-surface)',
                    borderColor: active ? swatchColor : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer hover:border-[var(--border-medium)] active:scale-95"
                  title={`${preset.label} accent`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{
                      backgroundColor: swatchColor,
                      boxShadow: active ? `0 0 8px ${swatchColor}` : undefined,
                    }}
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION: GENERAL & DISPLAY */}
        <Card className="space-y-6">
          <div
            style={{ borderColor: 'var(--border-subtle)' }}
            className="flex items-center gap-2 border-b pb-3"
          >
            <Calendar size={18} style={{ color: 'var(--accent-primary)' }} />
            <h2
              style={{ color: 'var(--text-primary)', letterSpacing: '-0.015em' }}
              className="text-[16px] font-bold"
            >
              Display & Calendar
            </h2>
          </div>

          {/* Week Start Day */}
          <div className="flex items-center justify-between">
            <div>
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                Week Start Day
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                First column day in grids and weekly cards
              </span>
            </div>
            <div className="flex items-center p-0.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {(['mon', 'sun', 'thu'] as const).map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => updateSetting('week_start_day', day as WeekStartDay)}
                  className={`px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-all cursor-pointer ${
                    settings.week_start_day === day
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-primary)] shadow-sm font-bold border border-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {day === 'mon' ? 'Monday' : day === 'sun' ? 'Sunday' : 'Thursday'}
                </button>
              ))}
            </div>
          </div>

          {/* Clock Format */}
          <div className="flex items-center justify-between">
            <div>
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                Clock Format
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                Sidebar live time format
              </span>
            </div>
            <div className="flex items-center p-0.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {(['12h', '24h'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => updateSetting('clock_format', fmt as ClockFormat)}
                  className={`px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-all cursor-pointer ${
                    settings.clock_format === fmt
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-primary)] shadow-sm font-bold border border-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {fmt === '12h' ? '12-Hour' : '24-Hour'}
                </button>
              ))}
            </div>
          </div>

          {/* Density */}
          <div className="flex items-center justify-between">
            <div>
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                Layout Density
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                Table row height spacing in daily grid
              </span>
            </div>
            <div className="flex items-center p-0.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {(['comfortable', 'compact'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateSetting('density', mode as DensityMode)}
                  className={`px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-all cursor-pointer capitalize ${
                    settings.density === mode
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-primary)] shadow-sm font-bold border border-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Show Habit Icons */}
          <div className="flex items-center justify-between">
            <div>
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                Show Habit Icons
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                Display custom Lucide studio icons next to habit names
              </span>
            </div>
            <ToggleSwitch
              checked={settings.show_emoji}
              onChange={(checked) => updateSetting('show_emoji', checked)}
              ariaLabel="Toggle show habit icons"
            />
          </div>

          {/* Reduce Motion */}
          <div className="flex items-center justify-between">
            <div>
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                Reduce Motion
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                Disable spring animations and scale effects
              </span>
            </div>
            <ToggleSwitch
              checked={settings.reduce_motion}
              onChange={(checked) => updateSetting('reduce_motion', checked)}
              ariaLabel="Toggle reduce motion"
            />
          </div>

          {/* Audio Chimes & Sound Effects */}
          <div className="flex items-center justify-between">
            <div>
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                Audio Delight & Haptic Feedback
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                Satisfying chime audio on check-ins, steppers, and streak celebrations
              </span>
            </div>
            <ToggleSwitch
              checked={settings.sound_enabled !== false}
              onChange={(checked) => {
                updateSetting('sound_enabled', checked);
                sound.setEnabled(checked);
                if (checked) sound.playCheckin();
              }}
              ariaLabel="Toggle audio effects"
            />
          </div>
        </Card>

        {/* SECTION: TRACKING & STREAKS */}
        <Card className="space-y-6">
          <div
            style={{ borderColor: 'var(--border-subtle)' }}
            className="flex items-center gap-2 border-b pb-3"
          >
            <Sparkles size={18} className="text-[#f59e0b]" />
            <h2
              style={{ color: 'var(--text-primary)', letterSpacing: '-0.015em' }}
              className="text-[16px] font-bold"
            >
              Tracking & Consistency Rules
            </h2>
          </div>

          {/* Streak Threshold */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold">
                Streak Day Threshold
              </span>
              <span className="font-num text-[14px] font-bold text-[#f59e0b]">
                {settings.streak_threshold}%
              </span>
            </div>
            <p style={{ color: 'var(--text-secondary)' }} className="text-[12px] mb-3">
              Percentage of scheduled habits required to keep your streak burning
            </p>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={settings.streak_threshold}
              onChange={(e) => updateSetting('streak_threshold', Number(e.target.value))}
              className="w-full accent-[#f59e0b] cursor-pointer"
            />
          </div>

          {/* Allow Editing Future Days */}
          <div className="flex items-center justify-between">
            <div>
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                Allow Future Day Edits
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                Enable checking boxes for upcoming dates
              </span>
            </div>
            <ToggleSwitch
              checked={settings.allow_future_edits}
              onChange={(checked) => updateSetting('allow_future_edits', checked)}
              ariaLabel="Toggle allow future day edits"
            />
          </div>

          {/* Allow Editing Past Days */}
          <div className="flex items-center justify-between">
            <div>
              <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                Allow Past Day Edits
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                Enable checking or editing habits for previous dates. When disabled, only today's tasks can be marked.
              </span>
            </div>
            <ToggleSwitch
              checked={Boolean(settings.allow_past_edits)}
              onChange={(checked) => updateSetting('allow_past_edits', checked)}
              ariaLabel="Toggle allow past day edits"
            />
          </div>

        </Card>

        {/* SECTION: OPERATING SYSTEM & DESKTOP INTEGRATION */}
        <Card className="space-y-6 lg:col-span-2">
          <div
            style={{ borderColor: 'var(--border-subtle)' }}
            className="flex items-center gap-2 border-b pb-3"
          >
            <Monitor size={18} style={{ color: 'var(--accent-primary)' }} />
            <div>
              <h2
                style={{ color: 'var(--text-primary)', letterSpacing: '-0.015em' }}
                className="text-[16px] font-bold"
              >
                {isAndroid ? 'Notifications & Reminders' : 'Operating System & Native Desktop Integration'}
              </h2>
              <p style={{ color: 'var(--text-secondary)' }} className="text-[12px] font-normal">
                {isAndroid
                  ? 'Daily reminders on this device'
                  : 'Windows startup, background system tray, native OS notifications, and local storage'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {!isAndroid && (
              <div className="flex items-center justify-between p-3.5 rounded-[12px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                <div className="pr-3">
                  <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                    Launch on Windows Startup
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                    Automatically start Habit Tracker in background when signing in
                  </span>
                </div>
                <ToggleSwitch
                  checked={settings.launch_on_startup}
                  onChange={handleToggleStartup}
                  ariaLabel="Toggle launch on startup"
                />
              </div>
            )}

            {/* Minimize to System Tray */}
            {!isAndroid && (
              <div className="flex items-center justify-between p-3.5 rounded-[12px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                <div className="pr-3">
                  <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                    Minimize to System Tray
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                    Keep app active in Windows tray when closed so daily reminders fire
                  </span>
                </div>
                <ToggleSwitch
                  checked={settings.minimize_to_tray}
                  onChange={handleToggleTray}
                  ariaLabel="Toggle minimize to system tray"
                />
              </div>
            )}

            {/* Scheduled Daily Reminder */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-[12px] border gap-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="pr-0 sm:pr-3">
                <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                  Daily Reminder
                </span>
                <span style={{ color: 'var(--text-secondary)' }} className="text-[12px] leading-relaxed block mt-0.5">
                  {isAndroid
                    ? 'Get a daily Android notification. Stop dismisses only that reminder.'
                    : 'Sends a native OS notification at your chosen hour. Stop dismisses only that reminder.'}
                </span>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-center flex-shrink-0">
                <input
                  type="time"
                  value={settings.reminder_time}
                  onChange={(e) => void handleReminderTimeChange(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="text-[13px] font-num font-bold px-2.5 py-1.5 rounded-[10px] outline-none border cursor-pointer"
                />
                {settings.reminder_time && (
                  <button
                    type="button"
                    onClick={() => void handleReminderTimeChange('')}
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                    className="px-2.5 py-1.5 rounded-[10px] text-[12px] font-semibold border hover:text-[var(--text-primary)] cursor-pointer"
                    title="Disable daily reminder"
                  >
                    Off
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTestNotification}
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors border hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                  title="Send test desktop notification"
                >
                  <Bell size={13} style={{ color: 'var(--accent-primary)' }} />
                  <span>Test</span>
                </button>
              </div>
            </div>

            {/* Local Database Location */}
            {!isAndroid && (
              <div className="flex items-center justify-between p-3.5 rounded-[12px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                <div className="pr-3">
                  <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold block">
                    Local SQLite Data Location
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                    Access your offline database files in Windows File Explorer
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenDataFolder}
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors border hover:bg-[var(--bg-surface-hover)] cursor-pointer whitespace-nowrap"
                >
                  <FolderOpen size={13} style={{ color: 'var(--accent-primary)' }} />
                  <span>Open Folder</span>
                </button>
              </div>
            )}

            {/* Feature: Android Home Screen Widgets */}
            <div
              className="flex items-center justify-between p-3.5 rounded-[12px] border"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <div className="pr-3">
                <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold flex items-center gap-2">
                  <span>Android Home Screen Widgets</span>
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold">
                    WIDGETS
                  </span>
                </span>
                <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                  1-Tap home screen check-ins, consistency streaks, live countdown timer HUD, and instant OS pinning
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setAndroidWidgetStudioOpen(true);
                }}
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors border hover:bg-[var(--bg-surface-hover)] cursor-pointer whitespace-nowrap"
              >
                <Smartphone size={13} className="text-emerald-400" />
                <span>Configure Widgets</span>
              </button>
            </div>

            {/* Feature 1: Dynamic Floating HUD Island */}
            {!isAndroid && (
              <div className="flex items-center justify-between p-3.5 rounded-[12px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                <div className="pr-3">
                  <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold flex items-center gap-2">
                    <span>Dynamic Floating HUD Island</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-bold">
                      Ctrl+Alt+Space
                    </span>
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                    Always-on-top micro dock with 1-click habit check-in, focus countdown, and taskbar progress
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    void window.api?.os?.toggleTimerWidget?.();
                  }}
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors border hover:bg-[var(--bg-surface-hover)] cursor-pointer whitespace-nowrap"
                >
                  <Sparkles size={13} style={{ color: '#818cf8' }} />
                  <span>Toggle Island</span>
                </button>
              </div>
            )}

            {/* Feature 2: System-Level Focus Shield */}
            {!isAndroid && (
              <div className="flex items-center justify-between p-3.5 rounded-[12px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                <div className="pr-3">
                  <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold flex items-center gap-2">
                    <span>System-Level Focus Shield</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold">
                      ACTIVE
                    </span>
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                    Lock distracting Windows apps & websites during active routines and deep focus sessions
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setFocusShieldModalOpen(true);
                  }}
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors border hover:bg-[var(--bg-surface-hover)] cursor-pointer whitespace-nowrap"
                >
                  <Shield size={13} style={{ color: '#10b981' }} />
                  <span>Configure Shield</span>
                </button>
              </div>
            )}

            {/* Feature 3: The Ghost Protocol */}
            <div className="flex items-center justify-between p-3.5 rounded-[12px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="pr-3">
                <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold flex items-center gap-2">
                  <span>The Ghost Protocol</span>
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-pink-500/15 border border-pink-500/30 text-pink-300 font-bold">
                    Ctrl+Shift+G
                  </span>
                </span>
                <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                  Offline Stoic executive appraisal, behavioral friction bottleneck audit, and tomorrow's directives
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setGhostDebriefOpen(true);
                }}
                style={{
                  backgroundColor: 'rgba(236, 72, 153, 0.1)',
                  borderColor: 'rgba(236, 72, 153, 0.25)',
                  color: '#f472b6',
                }}
                className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors border hover:bg-pink-500/20 cursor-pointer whitespace-nowrap"
              >
                <ShieldAlert size={13} />
                <span>Run AI Debrief</span>
              </button>
            </div>

            {/* Feature 4: Neural Circadian Forecast & Burnout Predictor */}
            <div className="flex items-center justify-between p-3.5 rounded-[12px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="pr-3">
                <span style={{ color: 'var(--text-primary)' }} className="text-[14px] font-semibold flex items-center gap-2">
                  <span>Neural Circadian Forecast & Burnout Predictor</span>
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-bold">
                    Ctrl+Shift+C
                  </span>
                </span>
                <span style={{ color: 'var(--text-secondary)' }} className="text-[12px]">
                  Offline biological rhythm modeling, peak cognitive focus windows, atomic habit synergies & burnout mitigation
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setCircadianModalOpen(true);
                }}
                style={{
                  backgroundColor: 'rgba(99, 102, 241, 0.1)',
                  borderColor: 'rgba(99, 102, 241, 0.25)',
                  color: '#818cf8',
                }}
                className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors border hover:bg-indigo-500/20 cursor-pointer whitespace-nowrap"
              >
                <Brain size={13} />
                <span>View Bioclock AI</span>
              </button>
            </div>
          </div>

          {notificationStatus && (
            <div
              role="status"
              className={`px-3.5 py-2 rounded-[8px] border text-[12.5px] font-semibold animate-in fade-in duration-150 ${
                /allow|could not|failed|unavailable/i.test(notificationStatus)
                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
              }`}
            >
              {notificationStatus}
            </div>
          )}
        </Card>

        {/* SECTION: DATA MANAGEMENT & BACKUP */}
        {/* Zero-Cloud Local Wi-Fi Sync (Windows <-> Android) */}
        <Suspense fallback={null}>
          <LocalWifiSyncCard />
        </Suspense>

        <Card className="space-y-6 lg:col-span-2">
          <div
            style={{ borderColor: 'var(--border-subtle)' }}
            className="flex items-center gap-2 border-b pb-3"
          >
            <Shield size={18} style={{ color: 'var(--accent-primary)' }} />
            <h2
              style={{ color: 'var(--text-primary)', letterSpacing: '-0.015em' }}
              className="text-[16px] font-bold"
            >
              Data Management & Backup
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* Export JSON */}
            <button
              type="button"
              onClick={handleExportJSON}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="p-3.5 sm:p-4 rounded-[14px] border flex flex-col items-center justify-center text-center gap-1.5 transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer group touch-manipulation"
            >
              <Download size={22} style={{ color: 'var(--accent-primary)' }} className="group-hover:scale-110 transition-transform" />
              <span style={{ color: 'var(--text-primary)' }} className="text-[13px] font-bold">
                Export JSON
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[10.5px]">
                Full backup file
              </span>
            </button>

            {/* Copy Backup JSON to Clipboard */}
            <button
              type="button"
              onClick={handleCopyJSONBackup}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="p-3.5 sm:p-4 rounded-[14px] border flex flex-col items-center justify-center text-center gap-1.5 transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer group touch-manipulation"
              title="Copy entire backup JSON to clipboard"
            >
              <Copy size={22} className="text-indigo-400 group-hover:scale-110 transition-transform" />
              <span style={{ color: 'var(--text-primary)' }} className="text-[13px] font-bold">
                Copy JSON
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[10.5px]">
                Copy to clipboard
              </span>
            </button>

            {/* Export Activity Ledger CSV */}
            <button
              type="button"
              onClick={handleExportCSV}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="p-3.5 sm:p-4 rounded-[14px] border flex flex-col items-center justify-center text-center gap-1.5 transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer group touch-manipulation"
            >
              <Table size={22} className="text-emerald-400 group-hover:scale-110 transition-transform" />
              <span style={{ color: 'var(--text-primary)' }} className="text-[13px] font-bold">
                Ledger (CSV)
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[10.5px]">
                Daily history
              </span>
            </button>

            {/* Export Habit Matrix CSV */}
            <button
              type="button"
              onClick={handleExportMatrix}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="p-3.5 sm:p-4 rounded-[14px] border flex flex-col items-center justify-center text-center gap-1.5 transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer group touch-manipulation"
            >
              <LayoutGrid size={22} className="text-teal-400 group-hover:scale-110 transition-transform" />
              <span style={{ color: 'var(--text-primary)' }} className="text-[13px] font-bold">
                Matrix (CSV)
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[10.5px]">
                Pivot table grid
              </span>
            </button>

            {/* Import JSON */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="p-3.5 sm:p-4 rounded-[14px] border flex flex-col items-center justify-center text-center gap-1.5 transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer group touch-manipulation"
            >
              <Upload size={22} className="text-[#f59e0b] group-hover:scale-110 transition-transform" />
              <span style={{ color: 'var(--text-primary)' }} className="text-[13px] font-bold">
                Import File
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[10.5px]">
                Restore .json
              </span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json,application/json,text/plain,*/*"
              onChange={handleImportFile}
              className="hidden"
            />

            {/* Paste JSON to Restore (100% Guaranteed Android Restore) */}
            <button
              type="button"
              onClick={() => {
                setPasteContent('');
                setPasteStatus(null);
                setPasteModalOpen(true);
              }}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="p-3.5 sm:p-4 rounded-[14px] border flex flex-col items-center justify-center text-center gap-1.5 transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer group touch-manipulation"
            >
              <FileText size={22} className="text-cyan-400 group-hover:scale-110 transition-transform" />
              <span style={{ color: 'var(--text-primary)' }} className="text-[13px] font-bold">
                Paste JSON
              </span>
              <span style={{ color: 'var(--text-secondary)' }} className="text-[10.5px]">
                Text restore
              </span>
            </button>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
            <span style={{ color: 'var(--text-muted)' }} className="text-[11px] font-mono font-bold uppercase tracking-wider block">
              Danger Zone & System Management
            </span>

            {/* Option 1: Clear All System Data (Start Fresh) */}
            <div
              className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-[12px] border gap-3"
              style={{ borderColor: 'rgba(244, 63, 94, 0.25)', backgroundColor: 'rgba(244, 63, 94, 0.04)' }}
            >
              <div className="pr-0 sm:pr-3">
                <span className="text-[13.5px] font-bold text-rose-400 flex items-center gap-2">
                  <RotateCcw size={14} />
                  <span>Clear All System Data (Start Fresh)</span>
                </span>
                <span style={{ color: 'var(--text-secondary)' }} className="text-[12px] block mt-0.5 leading-relaxed">
                  Clear all habits, check-ins, timetable schedules, streaks, and user profiles in real time to start completely fresh.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                className="px-3.5 py-1.5 rounded-[10px] text-[12px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25 transition-all cursor-pointer whitespace-nowrap self-start sm:self-center"
              >
                Clear Data
              </button>
            </div>

            {/* Option 2: Uninstall Zion Permanently */}
            <div
              className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-[12px] border gap-3"
              style={{ borderColor: 'rgba(239, 68, 68, 0.4)', backgroundColor: 'rgba(239, 68, 68, 0.07)' }}
            >
              <div className="pr-0 sm:pr-3">
                <span className="text-[13.5px] font-bold text-red-500 flex items-center gap-2">
                  <Trash2 size={14} />
                  <span>Uninstall Zion & Erase Entire App</span>
                </span>
                <span style={{ color: 'var(--text-secondary)' }} className="text-[12px] block mt-0.5 leading-relaxed">
                  Permanently remove Zion from your system and delete all offline SQLite databases, caches, logs, and files. There will be no data left.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUninstallInput('');
                  setUninstallModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-[10px] text-[12px] font-bold bg-red-600 hover:bg-red-500 text-white shadow-md hover:shadow-red-600/30 transition-all cursor-pointer whitespace-nowrap self-start sm:self-center"
              >
                Uninstall App
              </button>
            </div>
          </div>
        </Card>

        {/* App Version & Updates (100% Free GitHub Releases) */}
        <Card className="!p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                style={{
                  backgroundColor: 'rgba(99, 102, 241, 0.12)',
                  color: 'var(--accent-primary)',
                }}
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              >
                <Sparkles size={20} />
              </div>
              <div>
                <h3
                  style={{ color: 'var(--text-primary)' }}
                  className="text-base font-bold flex items-center gap-2"
                >
                  <span>App Version & Updates</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--bg-surface-subtle)] text-[var(--accent-primary)] font-bold border border-[var(--border-subtle)]">
                    v{APP_VERSION}
                  </span>
                </h3>
                <p style={{ color: 'var(--text-secondary)' }} className="text-xs mt-0.5">
                  100% Free GitHub-hosted releases & automatic update checks
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={checkingUpdate}
              onClick={async () => {
                setCheckingUpdate(true);
                setUpdateError(null);
                try {
                  const [info] = await Promise.all([
                    checkGitHubUpdate(),
                    window.api?.updater?.check().catch(() => null),
                  ]);
                  setUpdateResult(info);
                } catch {
                  setUpdateError('Could not reach GitHub Releases. Please check your internet connection.');
                } finally {
                  setCheckingUpdate(false);
                }
              }}
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border hover:border-[var(--border-medium)] hover:bg-[var(--bg-surface-hover)] transition-all cursor-pointer disabled:opacity-50 flex-shrink-0 touch-manipulation"
            >
              <RefreshCw size={13} className={checkingUpdate ? 'animate-spin text-[var(--accent-primary)]' : ''} />
              <span>{checkingUpdate ? 'Checking GitHub...' : 'Check for Updates'}</span>
            </button>
          </div>

          {updateResult && (
            <div
              style={{
                backgroundColor: updateResult.hasUpdate
                  ? 'rgba(99, 102, 241, 0.08)'
                  : 'rgba(16, 185, 129, 0.08)',
                borderColor: updateResult.hasUpdate
                  ? 'rgba(99, 102, 241, 0.25)'
                  : 'rgba(16, 185, 129, 0.25)',
              }}
              className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2.5">
                {updateResult.hasUpdate ? (
                  <Sparkles size={16} className="text-[var(--accent-primary)] flex-shrink-0" />
                ) : (
                  <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0" />
                )}
                <div>
                  <span
                    style={{ color: 'var(--text-primary)' }}
                    className="font-bold text-xs"
                  >
                    {updateResult.hasUpdate
                      ? `New Version Available: v${updateResult.latestVersion}`
                      : 'You are on the latest version!'}
                  </span>
                  <p style={{ color: 'var(--text-secondary)' }} className="text-[11px] mt-0.5">
                    {updateResult.hasUpdate
                      ? updateResult.releaseTitle || 'Ready to download from GitHub'
                      : 'Zion is fully up to date.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {readyToInstallVersion && (
                  <button
                    type="button"
                    onClick={() => void window.api?.updater?.install()}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer touch-manipulation"
                  >
                    <Download size={13} />
                    <span>Restart &amp; Apply v{readyToInstallVersion}</span>
                  </button>
                )}
                {updateResult.hasUpdate && !readyToInstallVersion && (
                  window.api?.updater?.applyInPlace && !isAndroid ? (
                    <button
                      type="button"
                      disabled={applyingInPlace}
                      onClick={async () => {
                        setApplyingInPlace(true);
                        setUpdateError(null);
                        setInPlaceProgressMsg(`Starting in-place update to v${updateResult.latestVersion}...`);
                        try {
                          const res = await window.api!.updater!.applyInPlace!(updateResult.latestVersion);
                          if (res?.status === 'downloaded') {
                            setReadyToInstallVersion(res.version || updateResult.latestVersion);
                          } else if (res?.status === 'error') {
                            setUpdateError(res.error || 'In-place update failed.');
                          }
                        } catch (err: any) {
                          setUpdateError(err?.message || 'In-place update failed.');
                        } finally {
                          setApplyingInPlace(false);
                        }
                      }}
                      style={{ backgroundColor: 'var(--accent-primary)', color: '#ffffff' }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-bold hover:brightness-110 cursor-pointer disabled:opacity-60 touch-manipulation"
                    >
                      <RefreshCw size={13} className={applyingInPlace ? 'animate-spin' : ''} />
                      <span>
                        {applyingInPlace
                          ? inPlaceProgressMsg || 'Updating in-place...'
                          : `Update App to v${updateResult.latestVersion}`}
                      </span>
                    </button>
                  ) : isAndroid && updateResult.otaBundleUrl ? (
                    <button
                      type="button"
                      disabled={applyingInPlace}
                      onClick={async () => {
                        setApplyingInPlace(true);
                        setUpdateError(null);
                        setInPlaceProgressMsg(`Updating to v${updateResult.latestVersion}...`);
                        try {
                          await applyAndroidOtaUpdate(
                            updateResult.otaBundleUrl!,
                            updateResult.latestVersion,
                            (pct, msg) => setInPlaceProgressMsg(`${msg} (${pct}%)`)
                          );
                        } catch (err: any) {
                          setUpdateError(err?.message || 'Android OTA update failed.');
                        } finally {
                          setApplyingInPlace(false);
                        }
                      }}
                      style={{ backgroundColor: 'var(--accent-primary)', color: '#ffffff' }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-bold hover:brightness-110 cursor-pointer disabled:opacity-60 touch-manipulation"
                    >
                      <RefreshCw size={13} className={applyingInPlace ? 'animate-spin' : ''} />
                      <span>
                        {applyingInPlace
                          ? inPlaceProgressMsg || 'Updating in-place...'
                          : `Update App to v${updateResult.latestVersion}`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (updateResult.downloadUrl) openExternalUrl(updateResult.downloadUrl);
                      }}
                      style={{ backgroundColor: 'var(--accent-primary)', color: '#ffffff' }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-bold hover:brightness-110 cursor-pointer touch-manipulation"
                    >
                      <Download size={13} />
                      <span>View Update</span>
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => openExternalUrl(updateResult.releaseUrl || GITHUB_RELEASES_URL)}
                  style={{ color: 'var(--text-muted)' }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-medium)] transition-colors cursor-pointer touch-manipulation"
                >
                  <span>Releases</span>
                  <ExternalLink size={11} />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const url = updateResult.downloadUrl || updateResult.releaseUrl || GITHUB_RELEASES_URL;
                    try {
                      await navigator.clipboard.writeText(url);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2500);
                    } catch {}
                  }}
                  style={{ color: 'var(--text-muted)' }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-medium)] transition-colors cursor-pointer touch-manipulation"
                  title="Copy release link"
                >
                  {copiedLink ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          )}

          {updateError && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-lg">
              {updateError}
            </p>
          )}

          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-dim)]">
            <span>Repository: github.com/yvvsatyanarayana-dev/Zion-Habit-Tracker</span>
            <button
              type="button"
              onClick={() => openExternalUrl(GITHUB_RELEASES_URL)}
              className="hover:text-[var(--accent-primary)] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View GitHub Releases</span>
              <ExternalLink size={10} />
            </button>
          </div>
        </Card>
      </div>

      {/* Paste JSON Backup to Restore Modal */}
      {pasteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[8px] animate-in fade-in duration-200">
          <div
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-dropdown)',
            }}
            className="border max-w-lg w-full rounded-[20px] p-5 sm:p-6 text-left flex flex-col gap-4 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <FileText size={18} className="text-cyan-400" />
                <h3 className="font-bold text-[16px] text-[var(--text-primary)]">
                  Restore Backup from Text
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ color: 'var(--text-secondary)' }} className="text-xs leading-relaxed">
              Paste your Zion JSON backup text into the box below and tap <strong>Restore Now</strong>. This restores all your habits, check-ins, settings, and streaks without needing a file picker.
            </p>

            <textarea
              value={pasteContent}
              onChange={(e) => {
                setPasteContent(e.target.value);
                setPasteStatus(null);
              }}
              placeholder='Paste JSON backup here (e.g. {"app": "Zion Habit Tracker Studio", "habits": [...], ...})'
              rows={8}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-medium)',
                color: 'var(--text-primary)',
              }}
              className="w-full text-xs font-mono p-3 rounded-xl border outline-none resize-none focus:border-[var(--accent-primary)] transition-colors"
            />

            {pasteStatus && (
              <div
                className={`p-2.5 rounded-lg text-xs font-semibold ${
                  pasteStatus.includes('success')
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                }`}
              >
                {pasteStatus}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold border hover:text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePasteRestore}
                style={{
                  backgroundColor: 'var(--btn-primary-bg)',
                  color: 'var(--btn-primary-text)',
                  boxShadow: 'var(--btn-primary-shadow)',
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold hover:brightness-105 active:scale-95 transition-all cursor-pointer"
              >
                Restore Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Data & Start Fresh Modal */}
      {resetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[10px] animate-in fade-in duration-200">
          <div
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-dropdown)',
            }}
            className="border max-w-md w-full rounded-[22px] p-6 text-center select-none"
          >
            <div
              style={{
                backgroundColor: 'rgba(244, 63, 94, 0.12)',
                color: 'var(--status-danger)',
              }}
              className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-rose-500/25 shadow-lg shadow-rose-500/10"
            >
              <RotateCcw size={26} className={isWipingData ? 'animate-spin' : ''} />
            </div>
            <h3
              style={{ color: 'var(--text-primary)' }}
              className="text-xl font-bold tracking-tight"
            >
              Clear All Data & Start Fresh?
            </h3>
            <p style={{ color: 'var(--text-secondary)' }} className="text-[13px] mt-2 mb-6 leading-relaxed">
              This will wipe all habits, daily logs, timetable blocks, custom routines, and user accounts from your system in real time. The app will immediately start fresh.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={isWipingData}
                onClick={() => setResetModalOpen(false)}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="px-5 py-2.5 rounded-[12px] border text-[13px] font-semibold transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isWipingData}
                onClick={async () => {
                  setIsWipingData(true);
                  try {
                    sound.playClick();
                    await resetAllData();
                    setResetModalOpen(false);
                    setNotificationStatus('All system data cleared. Started completely fresh!');
                    setTimeout(() => setNotificationStatus(''), 4500);
                  } finally {
                    setIsWipingData(false);
                  }
                }}
                className="px-5 py-2.5 rounded-[12px] bg-rose-600 hover:bg-rose-500 text-white text-[13px] font-bold transition-all shadow-md hover:shadow-rose-600/30 cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                {isWipingData ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Clearing Data...</span>
                  </>
                ) : (
                  <span>Clear Data & Start Fresh</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Uninstall & Total System Data Erasure Modal */}
      {uninstallModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-[12px] animate-in fade-in duration-200">
          <div
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'rgba(239, 68, 68, 0.4)',
              boxShadow: '0 25px 60px -15px rgba(239, 68, 68, 0.3)',
            }}
            className="border max-w-lg w-full rounded-[24px] p-6 text-center select-none"
          >
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 bg-red-500/15 text-red-500 border border-red-500/30 shadow-xl shadow-red-500/10">
              <Trash2 size={30} className={isUninstalling ? 'animate-pulse' : ''} />
            </div>

            <h3
              style={{ color: 'var(--text-primary)' }}
              className="text-xl font-bold tracking-tight text-red-400"
            >
              Permanent Uninstall & Complete Data Erase
            </h3>

            <div className="my-4 p-3.5 rounded-xl bg-red-950/40 border border-red-500/30 text-left text-xs text-red-200/90 leading-relaxed space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-red-300">
                <AlertTriangle size={14} />
                <span>IRREVERSIBLE SYSTEM ACTION</span>
              </div>
              <p>
                This will completely delete all local SQLite databases, personal habit tracking logs, caches, user profiles, and application settings from your operating system. Zion's uninstaller will run to permanently remove all application files. <strong>No data will be left.</strong>
              </p>
            </div>

            <div className="mb-6 text-left">
              <label className="block text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">
                To confirm permanent deletion, type <span className="font-mono font-bold text-red-400 select-all">UNINSTALL</span> below:
              </label>
              <input
                type="text"
                value={uninstallInput}
                onChange={(e) => setUninstallInput(e.target.value.toUpperCase())}
                placeholder="Type UNINSTALL"
                disabled={isUninstalling}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: uninstallInput === 'UNINSTALL' ? '#ef4444' : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3.5 py-2.5 rounded-[12px] border text-sm font-mono tracking-wider outline-none transition-all focus:border-red-500 text-center font-bold"
              />
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={isUninstalling}
                onClick={() => {
                  setUninstallModalOpen(false);
                  setUninstallInput('');
                }}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="px-5 py-2.5 rounded-[12px] border text-[13px] font-semibold transition-colors hover:bg-[var(--bg-surface-hover)] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={uninstallInput !== 'UNINSTALL' || isUninstalling}
                onClick={async () => {
                  if (uninstallInput !== 'UNINSTALL') return;
                  setIsUninstalling(true);
                  try {
                    sound.playClick();
                    await uninstallApp();
                  } catch (err) {
                    console.error('Uninstall failed:', err);
                    setIsUninstalling(false);
                  }
                }}
                className="px-5 py-2.5 rounded-[12px] bg-red-600 hover:bg-red-500 text-white text-[13px] font-bold transition-all shadow-lg hover:shadow-red-600/40 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isUninstalling ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Uninstalling & Wiping App...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Permanently Delete & Uninstall</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
