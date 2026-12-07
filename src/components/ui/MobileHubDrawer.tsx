import React, { useMemo } from 'react';
import {
  BarChart3,
  CheckSquare,
  LayoutDashboard,
  Flame,
  Settings,
  CalendarClock,
  X,
  Headphones,
  Timer,
  Zap,
  ShieldCheck,
  Lock,
  Eye,
  Swords,
  Clock,
  Smile,
  Compass,
  Sparkles,
  Ghost,
  Sun,
  ChevronRight,
  Smartphone,
} from 'lucide-react';
import { useHabitStore } from '../../store/useHabitStore';
import type { TabType } from '../../lib/types';
import { calculateLevelFromXp, getRankTitle } from '../../lib/levelingSystem';

export const MobileHubDrawer: React.FC = () => {
  const currentUser = useHabitStore((state) => state.currentUser);
  const setTab = useHabitStore((state) => state.setTab);
  const setMobileMenuOpen = useHabitStore((state) => state.setMobileMenuOpen);
  const activeTab = useHabitStore((state) => state.activeTab);
  const allCheckinsList = useHabitStore((state) => state.allCheckinsList);
  const rpgProfile = useHabitStore((state) => state.rpgProfile);

  // Modals launchers
  const setFocusStudioOpen = useHabitStore((state) => state.setFocusStudioOpen);
  const setZenStudioOpen = useHabitStore((state) => state.setZenStudioModalOpen);
  const setRoutineManagerOpen = useHabitStore((state) => state.setRoutineManagerOpen);
  const setFocusShieldModalOpen = useHabitStore((state) => state.setFocusShieldModalOpen);
  const setHardcoreLockdownOpen = useHabitStore((state) => state.setHardcoreLockdownModalOpen);
  const setAiVisionSentinelOpen = useHabitStore((state) => state.setAiVisionSentinelModalOpen);
  const setRpgSkillTreeOpen = useHabitStore((state) => state.setRpgSkillTreeModalOpen);
  const setTitanBossArenaOpen = useHabitStore((state) => state.setTitanBossArenaModalOpen);
  const setP2PDuelOpen = useHabitStore((state) => state.setP2PDuelModalOpen);
  const setTimeCapsuleOpen = useHabitStore((state) => state.setTimeCapsuleModalOpen);
  const setGhostDebriefOpen = useHabitStore((state) => state.setGhostDebriefOpen);
  const setCircadianModalOpen = useHabitStore((state) => state.setCircadianModalOpen);
  const setWellnessModalOpen = useHabitStore((state) => state.setWellnessModalOpen);
  const setAndroidWidgetStudioOpen = useHabitStore((state) => state.setAndroidWidgetStudioOpen);

  const totalCompletions = useMemo(
    () => allCheckinsList.filter((c) => c.completed).length,
    [allCheckinsList]
  );
  const levelInfo = useMemo(
    () => calculateLevelFromXp(rpgProfile?.totalXp || totalCompletions * 25),
    [rpgProfile?.totalXp, totalCompletions]
  );
  const level = levelInfo.level;
  const title = getRankTitle(level);

  const isAvatarLight =
    !currentUser?.avatarColor ||
    currentUser.avatarColor.toLowerCase() === '#ffffff' ||
    currentUser.avatarColor.toLowerCase() === '#fff' ||
    currentUser.avatarColor.toLowerCase() === 'white' ||
    currentUser.avatarColor.toLowerCase() === '#f4f4f5' ||
    currentUser.avatarColor.toLowerCase() === '#e4e4e7';

  const avatarBg = currentUser?.avatarColor || '#6366f1';
  const avatarTextColor = isAvatarLight ? '#09090b' : '#ffffff';

  const handleNav = (tab: TabType) => {
    setTab(tab);
    setMobileMenuOpen(false);
  };

  const handleAction = (callback: () => void) => {
    callback();
    setMobileMenuOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      {/* Blurred Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-md transition-opacity"
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Drawer Surface (Theme-Adaptive Studio Sheet) */}
      <div
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-medium)',
          color: 'var(--text-primary)',
          boxShadow: 'var(--shadow-dropdown)',
        }}
        className="relative z-10 w-full max-h-[86vh] rounded-t-[28px] border-t border-x flex flex-col overflow-hidden animate-slide-up"
      >
        {/* Drag Handle & Top Bar */}
        <div
          style={{ borderColor: 'var(--border-subtle)' }}
          className="h-12 px-5 flex items-center justify-center border-b relative shrink-0"
        >
          <div
            style={{ backgroundColor: 'var(--border-strong)' }}
            className="w-10 h-1 rounded-full opacity-60"
          />
          <button
            onClick={() => setMobileMenuOpen(false)}
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              color: 'var(--text-secondary)',
              borderColor: 'var(--border-subtle)',
            }}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full border active:scale-95 transition-all cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Hub Content */}
        <div
          style={{ paddingBottom: 'max(28px, env(safe-area-inset-bottom))' }}
          className="overflow-y-auto p-4 space-y-5 custom-scrollbar"
        >
          {/* User Profile Card */}
          <div
            onClick={() => handleNav('profile')}
            style={{
              backgroundColor: 'var(--bg-surface-card)',
              borderColor: 'var(--border-subtle)',
            }}
            className="p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                style={{
                  backgroundColor: avatarBg,
                  color: avatarTextColor,
                  border: isAvatarLight ? '1.5px solid #cbd5e1' : '1px solid rgba(255, 255, 255, 0.1)',
                }}
                className="w-11 h-11 rounded-2xl flex items-center justify-center font-black shadow-sm text-base shrink-0"
              >
                {currentUser?.name?.[0]?.toUpperCase() || 'Z'}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm text-[var(--text-primary)] truncate flex items-center gap-2">
                  <span>{currentUser?.name || 'Zion Pioneer'}</span>
                  <span
                    style={{
                      backgroundColor: 'var(--accent-surface)',
                      color: 'var(--accent-text)',
                      borderColor: 'var(--accent-border)',
                    }}
                    className="text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold"
                  >
                    Lv. {level}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                  {title} • {totalCompletions} Check-ins
                </div>
              </div>
            </div>
            <ChevronRight size={16} className="text-[var(--text-muted)] shrink-0" />
          </div>

          {/* Core Views Section */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
              Main Views
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'dashboard' as TabType, label: 'Today Home', Icon: LayoutDashboard, color: '#0ea5e9' },
                { id: 'habits' as TabType, label: 'Habits Matrix', Icon: CheckSquare, color: '#10b981' },
                { id: 'timetable' as TabType, label: 'Timetable', Icon: CalendarClock, color: '#6366f1' },
                { id: 'analytics' as TabType, label: 'Analytics', Icon: BarChart3, color: '#f59e0b' },
                { id: 'streaks' as TabType, label: 'Streaks & Badges', Icon: Flame, color: '#f97316' },
                { id: 'settings' as TabType, label: 'Settings', Icon: Settings, color: '#a855f7' },
              ].map(({ id, label, Icon, color }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    onClick={() => handleNav(id)}
                    style={{
                      backgroundColor: isActive ? 'var(--accent-surface)' : 'var(--bg-surface-card)',
                      borderColor: isActive ? 'var(--accent-border)' : 'var(--border-subtle)',
                      color: isActive ? 'var(--accent-text)' : 'var(--text-primary)',
                    }}
                    className="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <div
                      style={{ backgroundColor: `${color}18`, color }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    >
                      <Icon size={15} />
                    </div>
                    <span className={`text-xs truncate ${isActive ? 'font-bold' : 'font-semibold'}`}>
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Studios & Advanced Protocols */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
              Focus Studios &amp; Protocols
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleAction(() => setAndroidWidgetStudioOpen(true))}
                className="p-3.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] hover:bg-emerald-500/[0.12] flex items-center gap-3 text-left transition-all active:scale-[0.99] cursor-pointer col-span-2"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
                  <Smartphone size={17} />
                </div>
                <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5 flex-wrap">
                      <span>Android Home Widgets</span>
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-500">
                        WIDGETS
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                      1-Tap Pin, Live Checklists &amp; Focus HUD
                    </div>
                  </div>
                  <ChevronRight size={14} className="text-[var(--text-muted)] shrink-0" />
                </div>
              </button>

              {[
                { label: 'Focus Studio', sub: 'Pomodoro & Timer', Icon: Timer, color: '#6366f1', action: () => setFocusStudioOpen(true) },
                { label: 'Zen Studio', sub: 'Ambient Sounds', Icon: Headphones, color: '#06b6d4', action: () => setZenStudioOpen(true) },
                { label: 'Routines', sub: 'Step Flows', Icon: Zap, color: '#f59e0b', action: () => setRoutineManagerOpen(true) },
                { label: 'Focus Shield', sub: 'Distraction Blocker', Icon: ShieldCheck, color: '#10b981', action: () => setFocusShieldModalOpen(true) },
                { label: 'RPG Skill Tree', sub: 'Mastery & Perks', Icon: Sparkles, color: '#eab308', action: () => setRpgSkillTreeOpen(true) },
                { label: 'Boss Arena', sub: 'Habit Raids', Icon: Swords, color: '#f43f5e', action: () => setTitanBossArenaOpen(true) },
                { label: 'Lockdown', sub: 'Deep Discipline', Icon: Lock, color: '#ef4444', action: () => setHardcoreLockdownOpen(true) },
                { label: 'AI Vision', sub: 'Posture Sentinel', Icon: Eye, color: '#14b8a6', action: () => setAiVisionSentinelOpen(true) },
                { label: 'P2P Duel', sub: 'Habit Battles', Icon: Swords, color: '#3b82f6', action: () => setP2PDuelOpen(true) },
                { label: 'Time Capsule', sub: 'Verifiable Proof', Icon: Clock, color: '#10b981', action: () => setTimeCapsuleOpen(true) },
                { label: 'Circadian', sub: 'Energy Peaks', Icon: Sun, color: '#f59e0b', action: () => setCircadianModalOpen(true) },
                { label: 'Ghost Debrief', sub: 'AI Pace Analysis', Icon: Ghost, color: '#a855f7', action: () => setGhostDebriefOpen(true) },
              ].map(({ label, sub, Icon, color, action }) => (
                <button
                  key={label}
                  onClick={() => handleAction(action)}
                  style={{
                    backgroundColor: 'var(--bg-surface-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-[0.98] cursor-pointer"
                >
                  <div
                    style={{ backgroundColor: `${color}18`, color }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  >
                    <Icon size={15} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{label}</div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate">{sub}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Actions & Utilities */}
          <div
            style={{ borderColor: 'var(--border-subtle)' }}
            className="pt-3 flex items-center gap-2 border-t"
          >
            <button
              onClick={() => handleAction(() => setWellnessModalOpen(true))}
              style={{
                backgroundColor: 'var(--bg-surface-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="flex-1 py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer"
            >
              <Smile size={14} className="text-pink-500" />
              <span>Log Mood &amp; Energy</span>
            </button>

            <button
              onClick={() => handleNav('guide')}
              style={{
                backgroundColor: 'var(--bg-surface-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="py-2.5 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer"
            >
              <Compass size={14} className="text-indigo-500" />
              <span>Guide</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
