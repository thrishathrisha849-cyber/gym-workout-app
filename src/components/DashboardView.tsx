import {
  ArrowUpRight,
  Calendar,
  Camera,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Play,
  Plus,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  getActiveWorkouts,
  getExerciseBests,
  getMuscleGroupDistribution,
  getStreaks,
  getWeeklyVolume,
} from '../lib/analytics';
import {
  formatDuration,
  formatShortDate,
  formatVolume,
  formatWeight,
  kgToDisplay,
  roundWeight,
} from '../lib/units';
import type { Workout } from '../types';
import { WeeklySplitStrip } from './WeeklySplitStrip';
import { WorkoutSummaryModal } from './WorkoutSummaryModal';

export function DashboardView() {
  const {
    exercises,
    workouts,
    templates,
    measurements,
    photos,
    settings,
    activeSession,
    startEmptyWorkout,
    startWorkoutFromTemplate,
    setView,
  } = useApp();
  const [selectedWorkout, setSelectedWorkout] = useState<Workout | null>(null);

  const unit = settings.weightUnit;
  const activeWorkouts = useMemo(() => getActiveWorkouts(workouts), [workouts]);
  const streaks = useMemo(() => getStreaks(activeWorkouts), [activeWorkouts]);
  const weeklyVol = useMemo(() => getWeeklyVolume(activeWorkouts, 8), [activeWorkouts]);
  const muscleDist = useMemo(
    () => getMuscleGroupDistribution(activeWorkouts, exercises).slice(0, 5),
    [activeWorkouts, exercises]
  );
  const bests = useMemo(() => getExerciseBests(activeWorkouts), [activeWorkouts]);
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const monthVolumeKg = useMemo(() => {
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    return activeWorkouts
      .filter((w) => new Date(w.startedAt) >= start)
      .reduce((acc, w) => acc + w.totalVolumeKg, 0);
  }, [activeWorkouts]);

  const totalPRsRecent = useMemo(() => {
    const cutoff = Date.now() - 30 * 86400000;
    return activeWorkouts
      .filter((w) => new Date(w.startedAt).getTime() >= cutoff)
      .reduce((acc, w) => acc + w.prCount, 0);
  }, [activeWorkouts]);

  const latestBW = measurements[0]?.bodyweightKg;
  const oldestBW = measurements[measurements.length - 1]?.bodyweightKg;
  const bwDelta =
    latestBW != null && oldestBW != null ? roundWeight(kgToDisplay(latestBW - oldestBW, unit), 1) : null;

  const chartData = weeklyVol.map((w) => ({
    label: w.label,
    volume: Math.round(kgToDisplay(w.volumeKg, unit)),
    workouts: w.workouts,
  }));

  const goalPct = Math.min(
    100,
    Math.round((streaks.workoutsThisWeek / Math.max(1, settings.weeklyGoalWorkouts)) * 100)
  );

  const topLifts = useMemo(() => {
    const priority = ['ex_bench_press', 'ex_squat', 'ex_deadlift', 'ex_ohp'];
    return priority
      .map((id) => ({ id, ex: exMap.get(id), best: bests.get(id) }))
      .filter((x) => x.ex && x.best);
  }, [bests, exMap]);

  return (
    <div className="space-y-6">
      {/* Hero header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Welcome back, {settings.athleteName}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {streaks.currentWeeklyStreak > 0
              ? `${streaks.currentWeeklyStreak}-week training streak • ${streaks.workoutsThisWeek}/${settings.weeklyGoalWorkouts} sessions this week`
              : 'Ready to log your next strength session.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setView('progress')}
            className="btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <Camera className="h-4 w-4" />
            Log Photo
          </button>
          <button
            type="button"
            onClick={() => startEmptyWorkout()}
            className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm shadow-lg shadow-[var(--accent)]/15"
          >
            {activeSession ? <Play className="h-4 w-4 fill-current" /> : <Plus className="h-4 w-4" />}
            {activeSession ? 'Resume Workout' : 'Start Workout'}
          </button>
        </div>
      </div>

      {/* 6-Day Weekly Split Schedule (Mon-Sat) */}
      <WeeklySplitStrip />

      {/* Quick Home Shortcut Pills (Cardio, Abs, Library, Reports) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setView('cardio')}
          className="card-surface flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]/50"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#fb7185]" />
          Cardio & HIIT
        </button>
        <button
          type="button"
          onClick={() => setView('abs')}
          className="card-surface flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]/50"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#c084fc]" />
          Abs & Core
        </button>
        <button
          type="button"
          onClick={() => setView('exercises')}
          className="card-surface flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]/50"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#38bdf8]" />
          Exercise Library
        </button>
        <button
          type="button"
          onClick={() => setView('reports')}
          className="card-surface flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]/50"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#a3e635]" />
          Reports & PDF
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Weekly Goal</span>
            <Flame className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
              {streaks.workoutsThisWeek}
            </span>
            <span className="text-sm text-[var(--text-muted)]">
              / {settings.weeklyGoalWorkouts} sessions
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Month Volume</span>
            <TrendingUp className="h-4 w-4 text-[var(--info)]" />
          </div>
          <div className="font-mono-num mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {formatVolume(monthVolumeKg, unit)}
          </div>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            {streaks.workoutsThisMonth} completed workouts
          </p>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">PRs (30d)</span>
            <Trophy className="h-4 w-4 text-[var(--warn)]" />
          </div>
          <div className="font-mono-num mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {totalPRsRecent}
          </div>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            {bests.size} exercises tracked
          </p>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Bodyweight</span>
            <Calendar className="h-4 w-4 text-[var(--success)]" />
          </div>
          <div className="font-mono-num mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {latestBW != null ? formatWeight(latestBW, unit) : '—'}
          </div>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            {bwDelta != null
              ? `${bwDelta > 0 ? '+' : ''}${bwDelta} ${unit} vs start`
              : `${photos.length} progress photos`}
          </p>
        </div>
      </div>

      {/* Main grid: Volume chart + Top Lifts */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card-surface rounded-2xl p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Weekly Training Volume
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Total working tonnage ({unit}) across the last 8 weeks
              </p>
            </div>
            <button
              type="button"
              onClick={() => setView('analytics')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Full Analytics <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--chart-tick)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--chart-tick)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
                />
                <Tooltip
                  cursor={{ fill: 'var(--accent-soft)' }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 12,
                    color: 'var(--text-primary)',
                    fontSize: 12,
                  }}
                  formatter={(value: unknown) => [`${Number(value).toLocaleString()} ${unit}`, 'Volume']}
                />
                <Bar dataKey="volume" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface flex flex-col rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Key Lift Est. 1RMs
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">Epley projected maxes</p>
            </div>
            <Trophy className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="flex-1 space-y-2.5">
            {topLifts.length > 0 ? (
              topLifts.map(({ id, ex, best }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView('analytics')}
                  className="flex w-full items-center justify-between rounded-xl border bg-[var(--bg-elevated)]/50 px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {ex?.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Best: {formatWeight(best!.maxWeight, unit)} × {best!.maxWeightReps}
                    </p>
                  </div>
                  <div className="font-mono-num ml-3 text-right">
                    <p className="text-sm font-bold text-[var(--accent)]">
                      {formatWeight(best!.e1rm, unit)}
                    </p>
                    <p className="text-[10px] uppercase text-[var(--text-muted)]">e1RM</p>
                  </div>
                </button>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-[var(--text-muted)]">
                Complete a workout to calculate estimated 1RMs.
              </p>
            )}
          </div>
          {muscleDist.length > 0 && (
            <div className="mt-4 border-t pt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Top Muscle Focus
              </p>
              <div className="flex flex-wrap gap-1.5">
                {muscleDist.map((m) => (
                  <span
                    key={m.muscle}
                    className="rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    {m.muscle} <span className="font-mono-num text-[var(--text-primary)]">{m.percentage}%</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Start Templates */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Weekly Split Routines</h2>
          <button
            type="button"
            onClick={() => setView('workout')}
            className="text-xs font-medium text-[var(--accent)] hover:underline"
          >
            Manage all ({templates.length})
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...templates]
            .sort((a, b) => (a.scheduledDay ?? 99) - (b.scheduledDay ?? 99))
            .slice(0, 6)
            .map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => startWorkoutFromTemplate(tpl.id)}
              className="card-surface group flex flex-col justify-between rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent)]/50"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: tpl.color || '#a3e635' }}
                  />
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    {tpl.exercises.length} exercises
                  </span>
                </div>
                <h3 className="mt-2.5 font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                  {tpl.name}
                </h3>
                {tpl.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                    {tpl.description}
                  </p>
                )}
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                <Play className="h-3.5 w-3.5 fill-current" />
                Start session
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Workouts */}
      <div className="card-surface rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Recent Workouts</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Click any session to inspect sets, PRs, or repeat it
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView('reports')}
            className="text-xs font-medium text-[var(--accent)] hover:underline"
          >
            Export CSV / PDF
          </button>
        </div>

        {activeWorkouts.length === 0 ? (
          <div className="py-10 text-center">
            <Dumbbell className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">No workouts yet</p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Start an empty workout or pick a routine above.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {activeWorkouts.slice(0, 6).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWorkout(w)}
                className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-[var(--bg-elevated)]/40 sm:rounded-xl sm:px-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-semibold text-[var(--text-primary)]">
                      {w.name}
                    </span>
                    {w.prCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                        <Trophy className="h-2.5 w-2.5" /> {w.prCount} PR
                      </span>
                    )}
                    {w.syncStatus === 'pending' && (
                      <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                        Queued
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                    <span>{formatShortDate(w.startedAt)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {formatDuration(w.durationSec)}
                    </span>
                    <span>{w.exercises.length} exercises</span>
                    <span>{w.totalSets} sets</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                    {formatVolume(w.totalVolumeKg, unit)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <WorkoutSummaryModal
        workout={selectedWorkout}
        onClose={() => setSelectedWorkout(null)}
      />
    </div>
  );
}
