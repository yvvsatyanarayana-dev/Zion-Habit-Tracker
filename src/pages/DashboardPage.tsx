import React, { useMemo, lazy, Suspense } from 'react';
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

const ActivityHeatmapCard = lazy(() =>
  import('../components/dashboard/ActivityHeatmapCard').then((m) => ({ default: m.ActivityHeatmapCard }))
);
const WeeksCardSection = lazy(() =>
  import('../components/dashboard/WeeksCardSection').then((m) => ({ default: m.WeeksCardSection }))
);
const TopHabitsSection = lazy(() =>
  import('../components/dashboard/TopHabitsSection').then((m) => ({ default: m.TopHabitsSection }))
);

export const DashboardPage: React.FC = React.memo(() => {
  const habits = useHabitStore((s) => s.habits);
  const activeHabits = useMemo(() => habits.filter((h) => !h?.archived), [habits]);

  return (
    <div className="w-full max-w-[1500px] min-w-0 overflow-x-hidden mx-auto pb-12 flex flex-col gap-4 md:gap-5 animate-in fade-in duration-200">
      <div className="hidden md:block">
        <Header title="Dashboard" />
      </div>

      {/* Flagship Mobile Hero Command Summary */}
      <MobileHeroPulse />

      {activeHabits.length > 0 && (
        <div className="order-1 md:order-none">
          <CategoryFilterBar />
        </div>
      )}

      {activeHabits.length === 0 ? (
        <EmptyHabitsState />
      ) : (
        <>
          {/* Real-time Timetable Active Schedule HUD */}
          <div className="order-1 md:order-none">
            <LiveTimetableCard />
          </div>

          {/* Smart Daily Briefing & Quick Studio Actions */}
          <div className="order-4 md:order-none">
            <DailyBriefingCard />
          </div>

          {/* Executive Protocols In-Page Bento Command Deck */}
          <div className="order-5 md:order-none">
            <ProtocolsCommandDeck />
          </div>

          {/* 2-Column Grid (collapses below 1000px) */}
          <div className="order-3 md:order-none grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
            {/* 1. PROGRESS card (left, wide) */}
            <ProgressCard />

            {/* 2. STREAK card (right) */}
            <StreakCard />

            {/* 3. DAILY COMPLETION card (wide) */}
            <DailyCompletionCard />

            {/* 4. MONTH CALENDAR card (right of the chart) */}
            <MonthCalendarCard />
          </div>

          {/* 5. TODAY card: prioritized right under Hero Pulse on mobile */}
          <div className="order-2 md:order-none">
            <TodayHabitsCard />
          </div>

          {/* 6-8. Below-the-fold heavy sections (lazy-loaded on demand) */}
          <div className="order-6 md:order-none space-y-4 md:space-y-5">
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
