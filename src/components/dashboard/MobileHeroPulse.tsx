import React, { useMemo } from 'react';
import { Flame, Plus, Timer, Smile, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { useHabitStore } from '../../store/useHabitStore';
import { formatLocalDate } from '../../lib/dateUtils';
import { isHabitScheduledOnDay, computeStreakStats } from '../../lib/statsUtils';
import { sound } from '../../lib/audio';

export const MobileHeroPulse: React.FC = React.memo(() => {
  const habits = useHabitStore((s) => s.habits);
  const checkins = useHabitStore((s) => s.checkins);
  const allCheckinsList = useHabitStore((s) => s.allCheckinsList);
  const currentDate = useHabitStore((s) => s.currentDate);
  const currentUser = useHabitStore((s) => s.currentUser);
  const streakThreshold = useHabitStore((s) => s.settings.streak_threshold);
  const openHabitModal = useHabitStore((s) => s.openHabitModal);
  const setFocusStudioOpen = useHabitStore((s) => s.setFocusStudioOpen);
  const setWellnessModalOpen = useHabitStore((s) => s.setWellnessModalOpen);

  const todayStr = formatLocalDate(currentDate);
  const todayWday = currentDate.getDay();

  const { doneCount, totalCount, pct } = useMemo(() => {
    const active = habits.filter((h) => !h.archived);
    const scheduled = active.filter((h) => isHabitScheduledOnDay(h, todayWday));
    const pool = scheduled.length > 0 ? scheduled : active;
    const done = pool.filter((h) => checkins[`${h.id}_${todayStr}`]?.completed).length;
    const total = pool.length;
    return {
      doneCount: done,
      totalCount: total,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [habits, checkins, todayWday, todayStr]);

  const streakStats = useMemo(
    () => computeStreakStats(habits, allCheckinsList, streakThreshold, currentDate),
    [habits, allCheckinsList, streakThreshold, currentDate]
  );

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = currentUser?.name?.split(' ')[0] || currentUser?.username || 'Builder';

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div
      className="md:hidden studio-card rounded-[22px] p-4 relative overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface-elevated)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Subtle Ambient Accent Glow */}
      <div
        className="absolute -top-12 -right-12 w-36 h-36 rounded-full pointer-events-none opacity-15 blur-2xl"
        style={{ backgroundColor: 'var(--accent-primary)' }}
      />

      <div className="relative z-10 flex items-center justify-between gap-3">
        {/* Left: Greeting & Live Streak */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              style={{
                backgroundColor: 'var(--accent-surface)',
                color: 'var(--accent-text)',
                borderColor: 'var(--accent-border)',
              }}
              className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider"
            >
              {format(currentDate, 'EEE, MMM d')}
            </span>
            <span className="inline-flex items-center gap-1 text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-500 border border-amber-500/25">
              <Flame size={11} />
              <span>{streakStats.currentStreak}d</span>
            </span>
          </div>

          <h2
            style={{ color: 'var(--text-primary)' }}
            className="text-lg font-extrabold tracking-tight truncate"
          >
            {greeting}, {firstName}
          </h2>

          <div
            style={{ color: 'var(--text-secondary)' }}
            className="text-xs font-medium flex items-center gap-1.5"
          >
            <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
            <span>
              {totalCount === 0
                ? 'Ready to build your first habit'
                : doneCount === totalCount
                ? 'All protocols complete today'
                : `${doneCount} of ${totalCount} protocols complete`}
            </span>
          </div>
        </div>

        {/* Right: Precision SVG Ring */}
        <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
          <svg className="w-16 h-16 -rotate-90 activity-ring-svg" viewBox="0 0 64 64">
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="var(--ring-track)"
              strokeWidth="5.5"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke={pct === 100 ? '#10b981' : 'var(--accent-primary)'}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </svg>
          <span
            style={{ color: 'var(--text-primary)' }}
            className="absolute text-xs font-black font-num"
          >
            {pct}%
          </span>
        </div>
      </div>

      {/* Quick Action Strip */}
      <div className="relative z-10 grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            openHabitModal();
          }}
          style={{
            backgroundColor: 'var(--btn-primary-bg)',
            color: 'var(--btn-primary-text)',
          }}
          className="py-2 px-2.5 rounded-xl text-[11.5px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
        >
          <Plus size={13} strokeWidth={2.5} />
          <span>Habit</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setFocusStudioOpen(true);
          }}
          style={{
            backgroundColor: 'var(--bg-surface-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          className="py-2 px-2.5 rounded-xl border text-[11.5px] font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
        >
          <Timer size={13} className="text-indigo-500" />
          <span>Focus</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setWellnessModalOpen(true);
          }}
          style={{
            backgroundColor: 'var(--bg-surface-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          className="py-2 px-2.5 rounded-xl border text-[11.5px] font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
        >
          <Smile size={13} className="text-pink-500" />
          <span>Mood</span>
        </button>
      </div>
    </div>
  );
});
