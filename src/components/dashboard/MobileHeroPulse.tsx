import React, { useMemo } from 'react';
import { Flame, Plus, Timer, Smile, CheckCircle2, Sparkles } from 'lucide-react';
import { format, startOfWeek, addDays, isSameDay } from 'date-fns';
import { useHabitStore } from '../../store/useHabitStore';
import { formatLocalDate } from '../../lib/dateUtils';
import { isHabitScheduledOnDay, computeStreakStats } from '../../lib/statsUtils';
import { calculateLevelFromXp } from '../../lib/levelingSystem';
import { sound } from '../../lib/audio';

export const MobileHeroPulse: React.FC = React.memo(() => {
  const habits = useHabitStore((s) => s.habits);
  const checkins = useHabitStore((s) => s.checkins);
  const allCheckinsList = useHabitStore((s) => s.allCheckinsList);
  const currentDate = useHabitStore((s) => s.currentDate);
  const selectDate = useHabitStore((s) => s.selectDate);
  const currentUser = useHabitStore((s) => s.currentUser);
  const rpgProfile = useHabitStore((s) => s.rpgProfile);
  const streakThreshold = useHabitStore((s) => s.settings.streak_threshold);
  const weekStartDay = useHabitStore((s) => s.settings.week_start_day ?? 'mon');
  const openHabitModal = useHabitStore((s) => s.openHabitModal);
  const setFocusStudioOpen = useHabitStore((s) => s.setFocusStudioOpen);
  const setWellnessModalOpen = useHabitStore((s) => s.setWellnessModalOpen);

  const todayStr = formatLocalDate(currentDate);
  const todayWday = currentDate.getDay();

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);

  const { doneCount, totalCount, pct } = useMemo(() => {
    const scheduled = activeHabits.filter((h) => isHabitScheduledOnDay(h, todayWday));
    const pool = scheduled.length > 0 ? scheduled : activeHabits;
    const done = pool.filter((h) => checkins[`${h.id}_${todayStr}`]?.completed).length;
    const total = pool.length;
    return {
      doneCount: done,
      totalCount: total,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [activeHabits, checkins, todayWday, todayStr]);

  const { weekDays, weeklyPct } = useMemo(() => {
    const weekStartsOn = weekStartDay === 'sun' ? 0 : weekStartDay === 'thu' ? 4 : 1;
    const start = startOfWeek(currentDate, { weekStartsOn });
    const now = new Date();
    let totalRate = 0;
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      const dStr = formatLocalDate(d);
      const wday = d.getDay();
      const scheduled = activeHabits.filter((h) => isHabitScheduledOnDay(h, wday));
      const pool = scheduled.length > 0 ? scheduled : activeHabits;
      const done = pool.filter((h) => checkins[`${h.id}_${dStr}`]?.completed).length;
      const rate = pool.length > 0 ? done / pool.length : 0;
      totalRate += rate;
      return {
        date: d,
        dateStr: dStr,
        dayShort: format(d, 'EEEEE'),
        dayNum: format(d, 'd'),
        isSelected: isSameDay(d, currentDate),
        isToday: isSameDay(d, now),
        rate,
      };
    });
    return {
      weekDays: days,
      weeklyPct: Math.round((totalRate / 7) * 100),
    };
  }, [currentDate, weekStartDay, activeHabits, checkins]);

  const streakStats = useMemo(
    () => computeStreakStats(habits, allCheckinsList, streakThreshold, currentDate),
    [habits, allCheckinsList, streakThreshold, currentDate]
  );

  const levelInfo = useMemo(() => {
    const completedCount = allCheckinsList.filter((c) => c.completed).length;
    return calculateLevelFromXp(rpgProfile?.totalXp || completedCount * 25);
  }, [rpgProfile?.totalXp, allCheckinsList]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = currentUser?.name?.split(' ')[0] || currentUser?.username || 'Builder';

  // Dual Concentric SVG Rings (Outer: Today %, Inner: Weekly %)
  const outerR = 30;
  const outerC = 2 * Math.PI * outerR;
  const outerOffset = outerC - (pct / 100) * outerC;

  const innerR = 21;
  const innerC = 2 * Math.PI * innerR;
  const innerOffset = innerC - (weeklyPct / 100) * innerC;

  return (
    <div
      className="md:hidden studio-card rounded-[26px] p-4 relative overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface-elevated)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Multi-Tone Ambient Mesh Glow */}
      <div
        className="absolute -top-14 -right-14 w-44 h-44 rounded-full pointer-events-none opacity-20 blur-2xl"
        style={{ backgroundColor: 'var(--accent-primary)' }}
      />
      <div
        className="absolute -bottom-16 -left-12 w-36 h-36 rounded-full pointer-events-none opacity-10 blur-2xl"
        style={{ backgroundColor: '#10b981' }}
      />

      <div className="relative z-10 flex items-center justify-between gap-3">
        {/* Left: Greeting & Live Telemetry Pills */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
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
            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-500 border border-amber-500/25">
              <Flame size={10} />
              <span>{streakStats.currentStreak}d</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-500 border border-emerald-500/25">
              <Sparkles size={10} />
              <span>Lv.{levelInfo.level}</span>
            </span>
          </div>

          <h2
            style={{ color: 'var(--text-primary)' }}
            className="text-[19px] font-extrabold tracking-tight truncate leading-tight"
          >
            {greeting}, {firstName}
          </h2>

          <div
            style={{ color: 'var(--text-secondary)' }}
            className="text-xs font-medium flex items-center gap-1.5"
          >
            <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
            <span className="truncate">
              {totalCount === 0
                ? 'Ready to build your first habit'
                : doneCount === totalCount
                ? 'All protocols complete today'
                : `${doneCount}/${totalCount} done · ${weeklyPct}% wk`}
            </span>
          </div>
        </div>

        {/* Right: Dual Concentric Fitness-Grade Progress Rings */}
        <div className="relative w-[76px] h-[76px] flex items-center justify-center shrink-0">
          <svg className="w-[76px] h-[76px] -rotate-90 activity-ring-svg" viewBox="0 0 76 76">
            <defs>
              <linearGradient id="zionMobileOuterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
            {/* Outer Track & Arc (Today %) */}
            <circle
              cx="38"
              cy="38"
              r={outerR}
              fill="none"
              stroke="var(--ring-track)"
              strokeWidth="5.5"
            />
            <circle
              cx="38"
              cy="38"
              r={outerR}
              fill="none"
              stroke={pct === 100 ? '#10b981' : 'url(#zionMobileOuterGrad)'}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={outerC}
              strokeDashoffset={outerOffset}
              style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            {/* Inner Track & Arc (Weekly Consistency %) */}
            <circle
              cx="38"
              cy="38"
              r={innerR}
              fill="none"
              stroke="var(--ring-track)"
              strokeWidth="4"
              opacity="0.7"
            />
            <circle
              cx="38"
              cy="38"
              r={innerR}
              fill="none"
              stroke="#06b6d4"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={innerC}
              strokeDashoffset={innerOffset}
              style={{ transition: 'stroke-dashoffset 550ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </svg>
          <span
            style={{ color: 'var(--text-primary)' }}
            className="absolute text-[12px] font-black font-num"
          >
            {pct}%
          </span>
        </div>
      </div>

      {/* Interactive 7-Day Momentum Week Strip */}
      <div className="relative z-10 grid grid-cols-7 gap-1.5 mt-4 pt-3 border-t border-[var(--border-subtle)]">
        {weekDays.map((day) => {
          const isComplete = day.rate >= 1;
          const isPartial = day.rate > 0 && day.rate < 1;
          return (
            <button
              key={day.dateStr}
              type="button"
              onClick={() => {
                sound.playClick();
                selectDate(day.date);
              }}
              style={{
                backgroundColor: day.isSelected
                  ? 'var(--btn-primary-bg)'
                  : day.isToday
                  ? 'var(--accent-surface)'
                  : 'var(--bg-surface-card)',
                color: day.isSelected ? 'var(--btn-primary-text)' : 'var(--text-primary)',
                borderColor: day.isSelected
                  ? 'var(--btn-primary-bg)'
                  : day.isToday
                  ? 'var(--accent-border)'
                  : 'var(--border-subtle)',
              }}
              className="py-2 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
            >
              <span className="text-[9.5px] font-bold uppercase opacity-70">
                {day.dayShort}
              </span>
              <span className="text-xs font-extrabold font-num leading-none">
                {day.dayNum}
              </span>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isComplete
                    ? 'bg-emerald-500'
                    : isPartial
                    ? 'bg-indigo-400'
                    : day.isSelected
                    ? 'bg-current opacity-30'
                    : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Quick Action Strip */}
      <div className="relative z-10 grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-[var(--border-subtle)]">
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
          className="py-2.5 px-2.5 rounded-xl text-[11.5px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer shadow-sm"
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
          className="py-2.5 px-2.5 rounded-xl border text-[11.5px] font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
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
          className="py-2.5 px-2.5 rounded-xl border text-[11.5px] font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
        >
          <Smile size={13} className="text-pink-500" />
          <span>Mood</span>
        </button>
      </div>
    </div>
  );
});
