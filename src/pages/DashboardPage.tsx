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
    <div className="w-full max-w-[1500px] min-w-0 overflow-x-hidden mx-auto pb-12 space-y-4 md:space-y-5 animate-in fade-in duration-200">
      <Header title="Dashboard" />

      {activeHabits.length > 0 && <CategoryFilterBar />}

      {activeHabits.length === 0 ? (
        <EmptyHabitsState />
      ) : (
        <>
          {/* Real-time Timetable Active Schedule HUD */}
          <LiveTimetableCard />

          {/* Smart Daily Briefing & Quick Studio Actions */}
          <DailyBriefingCard />

          {/* Executive Protocols In-Page Bento Command Deck */}
          <ProtocolsCommandDeck />

          {/* 2-Column Grid (collapses below 1000px) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
            {/* 1. PROGRESS card (left, wide) */}
            <ProgressCard />

            {/* 2. STREAK card (right) */}
            <StreakCard />

            {/* 3. DAILY COMPLETION card (wide) */}
            <DailyCompletionCard />

            {/* 4. MONTH CALENDAR card (right of the chart) */}
            <MonthCalendarCard />
          </div>

          {/* 5. TODAY card: full-width list of habits scheduled today with Drag & Drop & Category grouping */}
          <TodayHabitsCard />

          {/* 6-8. Below-the-fold heavy sections (lazy-loaded on demand) */}
          <Suspense fallback={null}>
            <ActivityHeatmapCard />
            <WeeksCardSection />
            <TopHabitsSection />
          </Suspense>
        </>
      )}
    </div>
  );
});
