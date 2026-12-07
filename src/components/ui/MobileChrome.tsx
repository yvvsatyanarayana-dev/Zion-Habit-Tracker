import React, { lazy, Suspense, useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  LayoutDashboard,
  Search,
  Plus,
  CalendarClock,
  Menu,
  X,
  Headphones,
  Sun,
  Moon,
  Timer,
  Smile,
  Upload,
} from 'lucide-react';
import { useHabitStore } from '../../store/useHabitStore';
import appLogo from '../../assets/icon.png';
import type { TabType } from '../../lib/types';

const MobileHubDrawer = lazy(() =>
  import('./MobileHubDrawer').then((m) => ({ default: m.MobileHubDrawer }))
);

interface NavTab {
  id: TabType | 'hub';
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
}

const mobileTabs: NavTab[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'habits', label: 'Habits', icon: CheckSquare },
  { id: 'timetable', label: 'Timetable', icon: CalendarClock },
  { id: 'analytics', label: 'Stats', icon: BarChart3 },
  { id: 'hub', label: 'Hub', icon: Menu },
];

export const MobileHeader: React.FC = () => {
  const activeTab = useHabitStore((state) => state.activeTab);
  const authScreen = useHabitStore((state) => state.authScreen);
  const setTab = useHabitStore((state) => state.setTab);
  const openHabitModal = useHabitStore((state) => state.openHabitModal);
  const setCommandPaletteOpen = useHabitStore((state) => state.setCommandPaletteOpen);
  const setZenStudioOpen = useHabitStore((state) => state.setZenStudioModalOpen);
  const setMobileMenuOpen = useHabitStore((state) => state.setMobileMenuOpen);
  const mobileMenuOpen = useHabitStore((state) => state.mobileMenuOpen);
  const theme = useHabitStore((state) => state.settings.theme || 'dark');
  const toggleTheme = useHabitStore((state) => state.toggleTheme);

  const isAuthPage = Boolean(authScreen);

  const getPageTitle = () => {
    switch (activeTab) {
      case 'dashboard':
        return 'Today';
      case 'habits':
        return 'Habits';
      case 'timetable':
        return 'Timetable';
      case 'analytics':
        return 'Analytics';
      case 'streaks':
        return 'Streaks';
      case 'profile':
        return 'Account';
      case 'settings':
        return 'Settings';
      case 'guide':
        return 'Guide';
      default:
        return 'Zion';
    }
  };

  return (
    <header className="mobile-header">
      <div className="mobile-header-inner">
        {/* Left: Brand Identity / View Title */}
        <div
          className="mobile-header-left"
          onClick={() => {
            if (!isAuthPage) setTab('dashboard');
          }}
        >
          <img src={appLogo} alt="Zion" className="mobile-header-logo" />
          <div className="mobile-header-title-wrap">
            <span className="mobile-header-title">{getPageTitle()}</span>
            <span className="mobile-header-brand">Zion</span>
          </div>
        </div>

        {/* Right: Actions */}
        {!isAuthPage && (
          <div className="mobile-header-right">
            <button
              type="button"
              className="mobile-header-icon-btn"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Search"
              title="Search (Ctrl+K)"
            >
              <Search size={16} strokeWidth={1.8} />
            </button>

            <button
              type="button"
              className="mobile-header-icon-btn"
              onClick={() => void toggleTheme()}
              aria-label="Toggle Light/Dark Theme"
              title="Toggle Theme"
            >
              {theme === 'light' ? (
                <Moon size={16} strokeWidth={1.8} />
              ) : (
                <Sun size={16} strokeWidth={1.8} className="text-amber-400" />
              )}
            </button>

            <button
              type="button"
              className="mobile-header-icon-btn"
              onClick={() => setZenStudioOpen(true)}
              aria-label="Zen Ambient Audio"
              title="Zen Studio (Ambient Sounds)"
            >
              <Headphones size={16} strokeWidth={1.8} className="text-indigo-400" />
            </button>

            <button
              type="button"
              className="mobile-header-add-btn"
              onClick={() => openHabitModal()}
              aria-label="New habit"
              title="Add Habit"
            >
              <Plus size={16} strokeWidth={2.4} />
            </button>

            <button
              type="button"
              className={`mobile-header-icon-btn${mobileMenuOpen ? ' is-active' : ''}`}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Open Studio Menu"
              title="All Features & Protocols"
            >
              {mobileMenuOpen ? <X size={17} strokeWidth={2} /> : <Menu size={17} strokeWidth={1.8} />}
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export const MobileNavigation: React.FC = () => {
  const activeTab = useHabitStore((state) => state.activeTab);
  const setTab = useHabitStore((state) => state.setTab);
  const setMobileMenuOpen = useHabitStore((state) => state.setMobileMenuOpen);
  const mobileMenuOpen = useHabitStore((state) => state.mobileMenuOpen);
  const openHabitModal = useHabitStore((state) => state.openHabitModal);
  const setFocusStudioOpen = useHabitStore((state) => state.setFocusStudioOpen);
  const setWellnessModalOpen = useHabitStore((state) => state.setWellnessModalOpen);
  const setTimetableImportModalOpen = useHabitStore((state) => state.setTimetableImportModalOpen);
  const [fabOpen, setFabOpen] = useState(false);

  const isHubActive =
    mobileMenuOpen || ['streaks', 'profile', 'settings', 'guide'].includes(activeTab);

  const quickActions = [
    {
      label: 'Import Timetable',
      icon: Upload,
      onClick: () => {
        setFabOpen(false);
        setTimetableImportModalOpen(true);
      },
    },
    {
      label: 'Log Mood',
      icon: Smile,
      onClick: () => {
        setFabOpen(false);
        setWellnessModalOpen(true);
      },
    },
    {
      label: 'Focus Timer',
      icon: Timer,
      onClick: () => {
        setFabOpen(false);
        setFocusStudioOpen(true);
      },
    },
    {
      label: 'New Habit',
      icon: Plus,
      onClick: () => {
        setFabOpen(false);
        openHabitModal();
      },
    },
  ];

  return (
    <>
      {fabOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/35 backdrop-blur-[2px] md:hidden"
          onClick={() => setFabOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-40 flex flex-col items-end gap-2 md:hidden">
        {fabOpen && (
          <div className="flex flex-col items-end gap-2 mb-1">
            {quickActions.map((action) => {
              const ActionIcon = action.icon;
              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={action.onClick}
                  className="flex items-center gap-2.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-lg transition-transform active:scale-95"
                >
                  <span>{action.label}</span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                    <ActionIcon size={14} />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => setFabOpen((prev) => !prev)}
          aria-label={fabOpen ? 'Close quick actions' : 'Open quick actions'}
          aria-expanded={fabOpen}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-primary)] text-white shadow-xl transition-transform active:scale-95"
        >
          {fabOpen ? <X size={20} strokeWidth={2.2} /> : <Plus size={22} strokeWidth={2.2} />}
        </button>
      </div>

      <nav className="mobile-navigation" aria-label="Bottom Navigation">
        {mobileTabs.map(({ id, label, icon: Icon }) => {
          const isHub = id === 'hub';
          const isActive = isHub ? isHubActive : activeTab === id;

          return (
            <button
              key={id}
              type="button"
              className={`mobile-nav-item${isActive ? ' is-active' : ''}`}
              onClick={() => {
                setFabOpen(false);
                if (isHub) {
                  setMobileMenuOpen(!mobileMenuOpen);
                } else {
                  setMobileMenuOpen(false);
                  setTab(id as TabType);
                }
              }}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="mobile-nav-icon">
                <Icon size={20} strokeWidth={isActive ? 2.2 : 1.7} />
              </span>
              <span className="mobile-nav-label">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Full Feature Mobile Studio Drawer (Loaded on demand) */}
      {mobileMenuOpen && (
        <Suspense fallback={null}>
          <MobileHubDrawer />
        </Suspense>
      )}
    </>
  );
};
