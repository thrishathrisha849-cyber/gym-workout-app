import { Flame, TrendingUp, Trophy, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  filterWorkoutsByRange,
  getActivityHeatmap,
  getExerciseBests,
  getExerciseProgression,
  getMuscleGroupDistribution,
  getStreaks,
  getWeeklyVolume,
} from '../lib/analytics';
import {
  formatShortDate,
  formatVolume,
  formatWeight,
  kgToDisplay,
  roundWeight,
} from '../lib/units';

const PIE_COLORS = ['#a3e635', '#38bdf8', '#f59e0b', '#c084fc', '#fb7185', '#34d399', '#94a3b8'];

export function AnalyticsView() {
  const { workouts, exercises, settings } = useApp();
  const unit = settings.weightUnit;

  const [range, setRange] = useState<'4w' | '3m' | '6m' | '1y' | 'all'>('3m');
  const [selectedExId, setSelectedExId] = useState<string>('ex_bench_press');
  const [metric, setMetric] = useState<'e1rm' | 'maxWeight' | 'volume'>('e1rm');

  const rangedWorkouts = useMemo(() => filterWorkoutsByRange(workouts, range), [range, workouts]);
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const loggedExerciseOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of rangedWorkouts) {
      for (const we of w.exercises) {
        counts.set(we.exerciseId, (counts.get(we.exerciseId) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({ id, name: exMap.get(id)?.name ?? id, count }))
      .sort((a, b) => b.count - a.count);
  }, [exMap, rangedWorkouts]);

  const activeExId = loggedExerciseOptions.some((o) => o.id === selectedExId)
    ? selectedExId
    : loggedExerciseOptions[0]?.id || 'ex_bench_press';

  const progressionRaw = useMemo(
    () => getExerciseProgression(rangedWorkouts, activeExId),
    [activeExId, rangedWorkouts]
  );

  const progressionData = useMemo(
    () =>
      progressionRaw.map((p) => ({
        date: p.date,
        value: roundWeight(
          kgToDisplay(
            metric === 'e1rm' ? p.e1rmKg : metric === 'maxWeight' ? p.maxWeightKg : p.totalVolumeKg,
            unit
          ),
          1
        ),
        workoutName: p.workoutName,
      })),
    [metric, progressionRaw, unit]
  );

  const gainStats = useMemo(() => {
    if (progressionData.length < 2) return null;
    const first = progressionData[0].value;
    const last = progressionData[progressionData.length - 1].value;
    const diff = roundWeight(last - first, 1);
    const pct = first > 0 ? roundWeight((diff / first) * 100, 1) : 0;
    return { first, last, diff, pct };
  }, [progressionData]);

  const weeklyVol = useMemo(
    () =>
      getWeeklyVolume(rangedWorkouts, range === '4w' ? 5 : 10).map((w) => ({
        label: w.label,
        volume: Math.round(kgToDisplay(w.volumeKg, unit)),
        workouts: w.workouts,
      })),
    [range, rangedWorkouts, unit]
  );

  const muscleDist = useMemo(
    () => getMuscleGroupDistribution(rangedWorkouts, exercises),
    [exercises, rangedWorkouts]
  );

  const bests = useMemo(
    () => Array.from(getExerciseBests(rangedWorkouts).values()).sort((a, b) => b.e1rm - a.e1rm),
    [rangedWorkouts]
  );

  const heatmap = useMemo(() => getActivityHeatmap(workouts, 12), [workouts]);
  const streaks = useMemo(() => getStreaks(workouts), [workouts]);

  const totalVolKg = rangedWorkouts.reduce((a, w) => a + w.totalVolumeKg, 0);
  const totalSets = rangedWorkouts.reduce((a, w) => a + w.totalSets, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Strength Analytics
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track estimated 1RM progression, tonnage trends, muscle balance, and personal records.
          </p>
        </div>
        <div className="inline-flex rounded-xl border bg-[var(--bg-elevated)] p-1">
          {(['4w', '3m', '6m', '1y', 'all'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase transition ${
                range === r
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Period Summary Pills */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-surface rounded-2xl p-4">
          <span className="text-xs font-medium text-[var(--text-muted)]">Sessions</span>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
            {rangedWorkouts.length}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <span className="text-xs font-medium text-[var(--text-muted)]">Total Volume</span>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
            {formatVolume(totalVolKg, unit)}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <span className="text-xs font-medium text-[var(--text-muted)]">Working Sets</span>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
            {totalSets}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <span className="flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
            <Flame className="h-3.5 w-3.5 text-[var(--accent)]" /> Weekly Streak
          </span>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--accent)]">
            {streaks.currentWeeklyStreak} wk{streaks.currentWeeklyStreak === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Exercise Strength Progression */}
      <div className="card-surface rounded-2xl p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Strength Gain Over Time
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {gainStats ? (
                  <>
                    <span className="font-mono-num font-semibold text-[var(--accent)]">
                      {gainStats.diff >= 0 ? '+' : ''}
                      {gainStats.diff} {unit} ({gainStats.pct >= 0 ? '+' : ''}
                      {gainStats.pct}%)
                    </span>{' '}
                    from {gainStats.first} → {gainStats.last} {unit}
                  </>
                ) : (
                  'Select an exercise logged at least twice to visualize strength gains.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeExId}
              onChange={(e) => setSelectedExId(e.target.value)}
              className="input-field rounded-xl px-3 py-2 text-xs font-medium"
            >
              {loggedExerciseOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.count})
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-xl border bg-[var(--bg-elevated)] p-0.5 text-xs">
              {[
                { id: 'e1rm' as const, label: 'Est. 1RM' },
                { id: 'maxWeight' as const, label: 'Max Weight' },
                { id: 'volume' as const, label: 'Volume' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetric(m.id)}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    metric === m.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {progressionData.length >= 2 ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={progressionData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="strengthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="date" tick={{ fill: 'var(--chart-tick)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={metric === 'volume' ? [0, 'auto'] : ['dataMin - 4', 'dataMax + 4']}
                  tick={{ fill: 'var(--chart-tick)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 12,
                    color: 'var(--text-primary)',
                    fontSize: 12,
                  }}
                  formatter={(v: unknown) => [`${v} ${unit}`, metric === 'e1rm' ? 'Est. 1RM' : metric === 'maxWeight' ? 'Max Weight' : 'Session Volume']}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: 'var(--accent)', strokeWidth: 0 }}
                  activeDot={{ r: 6 }}
                  fill="url(#strengthGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-56 items-center justify-center rounded-xl border border-dashed text-sm text-[var(--text-muted)]">
            Log this exercise in at least 2 sessions within this time window to chart progression.
          </div>
        )}
      </div>

      {/* Volume + Muscle Distribution */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card-surface rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-4 w-4 text-[var(--info)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Weekly Tonnage ({unit})
            </h2>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyVol}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="label" tick={{ fill: 'var(--chart-tick)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: 'var(--chart-tick)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
                />
                <Tooltip
                  cursor={{ fill: 'var(--info-soft)' }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 12,
                    color: 'var(--text-primary)',
                    fontSize: 12,
                  }}
                  formatter={(v: unknown) => [`${Number(v).toLocaleString()} ${unit}`, 'Volume']}
                />
                <Bar dataKey="volume" fill="var(--info)" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface rounded-2xl p-5">
          <h2 className="mb-4 text-base font-semibold text-[var(--text-primary)]">
            Muscle Group Distribution
          </h2>
          {muscleDist.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-[var(--text-muted)]">
              No completed sets in this period.
            </div>
          ) : (
            <div className="grid items-center gap-4 sm:grid-cols-2">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={muscleDist}
                      dataKey="sets"
                      nameKey="muscle"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {muscleDist.map((entry, idx) => (
                        <Cell key={entry.muscle} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: 12,
                        color: 'var(--text-primary)',
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {muscleDist.map((m, idx) => (
                  <div key={m.muscle} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="font-medium text-[var(--text-primary)]">{m.muscle}</span>
                    </div>
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      {m.sets} sets ({m.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Consistency Heatmap */}
      <div className="card-surface rounded-2xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              12-Week Training Consistency
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Current streak: {streaks.currentWeeklyStreak} wk(s) • Longest streak:{' '}
              {streaks.longestWeeklyStreak} wk(s)
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span
                key={lvl}
                className="h-3 w-3 rounded-[3px]"
                style={{
                  backgroundColor:
                    lvl === 0
                      ? 'var(--bg-elevated)'
                      : `rgba(163, 230, 53, ${0.22 + lvl * 0.19})`,
                }}
              />
            ))}
            <span>More</span>
          </div>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="grid grid-flow-col grid-rows-7 gap-1.5" style={{ width: 'max-content' }}>
            {heatmap.map((cell) => (
              <div
                key={cell.date}
                title={`${cell.date}: ${cell.workouts} workout(s), ${formatVolume(cell.volumeKg, unit)}`}
                className="h-4 w-4 rounded-[4px] border border-transparent transition hover:border-[var(--text-primary)]"
                style={{
                  backgroundColor:
                    cell.level === 0
                      ? 'var(--bg-elevated)'
                      : `rgba(163, 230, 53, ${0.22 + cell.level * 0.19})`,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* PR Leaderboard */}
      <div className="card-surface overflow-hidden rounded-2xl">
        <div className="flex items-center gap-2 border-b px-5 py-3.5">
          <Trophy className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Personal Records Leaderboard
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b bg-[var(--bg-elevated)]/60 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Exercise</th>
                <th className="px-4 py-3">Best Est. 1RM</th>
                <th className="px-4 py-3">Max Weight</th>
                <th className="px-4 py-3">Best Set</th>
                <th className="px-4 py-3">Sessions</th>
                <th className="px-4 py-3">Last Trained</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {bests.map((b) => (
                <tr key={b.exerciseId} className="hover:bg-[var(--bg-elevated)]/30">
                  <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                    {exMap.get(b.exerciseId)?.name ?? b.exerciseId}
                  </td>
                  <td className="font-mono-num px-4 py-3 font-bold text-[var(--accent)]">
                    {formatWeight(b.e1rm, unit)}
                  </td>
                  <td className="font-mono-num px-4 py-3 text-[var(--text-primary)]">
                    {formatWeight(b.maxWeight, unit)} × {b.maxWeightReps}
                  </td>
                  <td className="font-mono-num px-4 py-3 text-[var(--text-secondary)]">
                    {formatWeight(b.maxSetWeight, unit)} × {b.maxSetReps}
                  </td>
                  <td className="font-mono-num px-4 py-3 text-[var(--text-secondary)]">
                    {b.totalSessions}
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                    {b.lastPerformedAt ? formatShortDate(b.lastPerformedAt) : '—'}
                  </td>
                </tr>
              ))}
              {bests.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--text-muted)]">
                    Complete workouts to populate your PR leaderboard.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
