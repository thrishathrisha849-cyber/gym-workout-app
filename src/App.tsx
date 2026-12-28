import {
  BarChart3,
  Camera,
  Cloud,
  Dumbbell,
  FileText,
  Flame,
  LayoutDashboard,
  ListChecks,
  Moon,
  Play,
  Shield,
  Sun,
  WifiOff,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AnalyticsView } from './components/AnalyticsView';
import { DashboardView } from './components/DashboardView';
import { ExercisesView } from './components/ExercisesView';
import { GuidedCircuitView } from './components/GuidedCircuitView';
import { ProgressView } from './components/ProgressView';
import { ReportsView } from './components/ReportsView';
import { RestTimerBar } from './components/RestTimerBar';
import { SyncSettingsView } from './components/SyncSettingsView';
import { SyncBadge } from './components/ui/SyncBadge';
import { ToastContainer } from './components/ui/ToastContainer';
import { WorkoutSummaryModal } from './components/WorkoutSummaryModal';
import { WorkoutView } from './components/WorkoutView';
import type { AppView } from './types';

const NAV_ITEMS: { id: AppView; label: string; shortLabel: string; icon: typeof LayoutDashboard; mobile?: boolean }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, mobile: true },
  { id: 'workout', label: '2-DB Workout', shortLabel: 'Split', icon: Dumbbell, mobile: true },
  { id: 'cardio', label: 'Cardio & HIIT', shortLabel: 'Cardio', icon: Flame, mobile: true },
  { id: 'abs', label: 'Abs & Core', shortLabel: 'Abs', icon: Shield, mobile: true },
  { id: 'exercises', label: 'Exercises', shortLabel: 'Library', icon: ListChecks, mobile: false },
  { id: 'progress', label: 'Progress & Photos', shortLabel: 'Photos', icon: Camera, mobile: true },
  { id: 'analytics', label: 'Analytics', shortLabel: 'Charts', icon: BarChart3, mobile: true },
  { id: 'reports', label: 'Reports & Export', shortLabel: 'Reports', icon: FileText, mobile: false },
  { id: 'sync', label: 'Sync & Settings', shortLabel: 'Sync', icon: Cloud, mobile: false },
];

function IronLogShell() {
  const {
    ready,
    view,
    setView,
    settings,
    updateSettings,
    activeSession,
    startEmptyWorkout,
    isOnline,
    pendingCount,
    lastFinishedWorkout,
    clearLastFinishedWorkout,
  } = useApp();

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)]">
            <Dumbbell className="h-6 w-6 animate-pulse" />
          </div>
          <p className="text-sm font-medium text-[var(--text-secondary)]">
            Loading IronLog offline database…
          </p>
        </div>
      </div>
    );
  }

  const toggleTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    updateSettings({ theme: isCurrentlyDark ? 'light' : 'dark' });
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-[var(--bg-surface)] px-3.5 py-5 lg:flex">
        {/* Brand */}
        <button
          type="button"
          onClick={() => setView('dashboard')}
          className="mb-6 flex items-center gap-3 px-2 text-left"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#09090b] ring-1 ring-[var(--accent)]/40">
            <Dumbbell className="h-5 w-5 text-[#a3e635]" />
          </div>
          <div>
            <div className="text-lg font-extrabold leading-none tracking-tight text-[var(--text-primary)]">
              Iron<span className="text-[var(--accent)]">Log</span>
            </div>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
              Strength & Progress
            </p>
          </div>
        </button>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={() => startEmptyWorkout()}
          className={`mb-5 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
            activeSession
              ? 'animate-pulse border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'btn-primary shadow-md shadow-[var(--accent)]/15'
          }`}
        >
          <Play className="h-4 w-4 fill-current" />
          {activeSession ? 'Resume Active Workout' : 'Start Workout'}
        </button>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
                {id === 'sync' && pendingCount > 0 && (
                  <span className="font-mono-num ml-auto rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-primary)]">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Status & Theme */}
        <div className="mt-4 space-y-2.5 border-t pt-4">
          <div className="flex items-center justify-between px-1">
            <SyncBadge onClick={() => setView('sync')} />
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              aria-label="Toggle dark/light mode"
              title="Toggle theme"
            >
              {settings.theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
          </div>
          {!isOnline && (
            <div className="flex items-center gap-1.5 rounded-xl bg-[var(--warn-soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--warn)]">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              Offline — edits queued locally
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-[var(--bg-surface)]/90 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="flex items-center gap-2"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#09090b] ring-1 ring-[var(--accent)]/40">
              <Dumbbell className="h-4 w-4 text-[#a3e635]" />
            </div>
            <span className="font-extrabold tracking-tight">
              Iron<span className="text-[var(--accent)]">Log</span>
            </span>
          </button>
          <div className="flex items-center gap-2">
            <SyncBadge compact onClick={() => setView('sync')} />
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)]"
              aria-label="Toggle theme"
            >
              {settings.theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Active Workout Floating Banner when on another tab */}
        {activeSession && view !== 'workout' && (
          <button
            type="button"
            onClick={() => setView('workout')}
            className="no-print flex items-center justify-between border-b border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--accent)] transition hover:brightness-105"
          >
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 animate-ping rounded-full bg-[var(--accent)]" />
              Active Workout: {activeSession.workout.name}
            </span>
            <span>Tap to resume →</span>
          </button>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {view === 'dashboard' && <DashboardView />}
          {view === 'workout' && <WorkoutView />}
          {view === 'cardio' && <GuidedCircuitView mode="cardio" />}
          {view === 'abs' && <GuidedCircuitView mode="abs" />}
          {view === 'exercises' && <ExercisesView />}
          {view === 'progress' && <ProgressView />}
          {view === 'analytics' && <AnalyticsView />}
          {view === 'reports' && <ReportsView />}
          {view === 'sync' && <SyncSettingsView />}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print safe-area-pb fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t bg-[var(--bg-surface)]/95 px-1 pt-1.5 backdrop-blur-md lg:hidden">
        {NAV_ITEMS.filter((i) => i.mobile).map(({ id, shortLabel, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition ${
                active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <RestTimerBar />
      <ToastContainer />
      <WorkoutSummaryModal
        workout={lastFinishedWorkout}
        isJustFinished
        onClose={clearLastFinishedWorkout}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <IronLogShell />
    </AppProvider>
  );
}
