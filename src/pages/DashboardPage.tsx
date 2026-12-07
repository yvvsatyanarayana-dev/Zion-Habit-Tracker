import React, { useMemo, useState, lazy, Suspense } from 'react';
import { Header } from '../components/ui/Header';
import { ProgressCard } from '../components/dashboard/ProgressCard';
import { StreakCard } from '../components/dashboard/StreakCard';
import { DailyCompletionCard } from '../components/dashboard/DailyCompletionCard';
import { MonthCalendarCard } from '../components/dashboard/MonthCalendarCard';
import { TodayHabitsCard } from '../components/dashboard/TodayHabitsCard';
import { CategoryFilterBar } from '../components/ui/CategoryFilterBar';
import { DailyBriefingCard } from '../components/dashboard/DailyBriefingCard';
import { LiveTimetableCard } from '../components/dashboard/LiveTimetableCard';
import { ProtocolsCommandDeck } from '../components/dashboard/ProtocolsCommandDeck';
import { MobileHeroPulse } from '../components/dashboard/MobileHeroPulse';
import { EmptyHabitsState } from '../components/habits/EmptyHabitsState';
import { useHabitStore } from '../store/useHabitStore';
import { sound } from '../lib/audio';

const ActivityHeatmapCard = lazy(() =>
  import('../components/dashboard/ActivityHeatmapCard').then((m) => ({ default: m.ActivityHeatmapCard }))
);
const WeeksCardSection = lazy(() =>
  import('../components/dashboard/WeeksCardSection').then((m) => ({ default: m.WeeksCardSection }))
);
const TopHabitsSection = lazy(() =>
  import('../components/dashboard/TopHabitsSection').then((m) => ({ default: m.TopHabitsSection }))
);

type MobileDashboardSection = 'today' | 'metrics' | 'studios';

export const DashboardPage: React.FC = React.memo(() => {
  const habits = useHabitStore((s) => s.habits);
  const activeHabits = useMemo(() => habits.filter((h) => !h?.archived), [habits]);
  const [mobileSection, setMobileSection] = useState<MobileDashboardSection>('today');

  return (
    <div className="w-full max-w-[1500px] min-w-0 overflow-x-hidden mx-auto pb-12 flex flex-col gap-4 md:gap-5 animate-in fade-in duration-200">
      <div className="hidden md:block">
        <Header title="Dashboard" />
      </div>

      {/* Flagship Mobile Hero Command Summary + 7-Day Strip */}
      <MobileHeroPulse />

      {activeHabits.length === 0 ? (
        <EmptyHabitsState />
      ) : (
        <>
          {/* Mobile Segmented Control (Today | Metrics | Studios) */}
          <div
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
            className="md:hidden grid grid-cols-3 gap-1 p-1 rounded-2xl border"
            role="tablist"
            aria-label="Dashboard Sections"
          >
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'metrics', label: 'Metrics' },
                { id: 'studios', label: 'Studios' },
              ] as const
            ).map(({ id, label }) => {
              const active = mobileSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    sound.playClick();
                    setMobileSection(id);
                  }}
                  style={{
                    backgroundColor: active ? 'var(--btn-primary-bg)' : 'transparent',
                    color: active ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                  }}
                  className="py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Today Section: Category Filter, Live Timetable, Today Habits */}
          <div className={`${mobileSection === 'today' ? 'block' : 'hidden'} md:block space-y-4 md:space-y-5`}>
            <CategoryFilterBar />
            <LiveTimetableCard />
          </div>

          {/* Studios Section (Desktop shows Briefing + Protocols before Grid, Mobile isolates to Studios tab) */}
          <div className={`${mobileSection === 'studios' ? 'block' : 'hidden'} md:block space-y-4 md:space-y-5`}>
            <DailyBriefingCard />
            <ProtocolsCommandDeck />
          </div>

          {/* Metrics Section: 2-Column Bento Grid */}
          <div
            className={`${
              mobileSection === 'metrics' ? 'grid' : 'hidden'
            } md:grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5`}
          >
            <ProgressCard />
            <StreakCard />
            <DailyCompletionCard />
            <MonthCalendarCard />
          </div>

          {/* Today Habits Card (shown on Mobile 'today' tab and always on Desktop) */}
          <div className={`${mobileSection === 'today' ? 'block' : 'hidden'} md:block`}>
            <TodayHabitsCard />
          </div>

          {/* Below-the-fold Heatmap, Weeks & Top Habits (shown on Mobile 'metrics' tab and always on Desktop) */}
          <div
            className={`${
              mobileSection === 'metrics' ? 'block' : 'hidden'
            } md:block space-y-4 md:space-y-5`}
          >
            <Suspense fallback={null}>
              <ActivityHeatmapCard />
              <WeeksCardSection />
              <TopHabitsSection />
            </Suspense>
          </div>
        </>
      )}
    </div>
  );
});
