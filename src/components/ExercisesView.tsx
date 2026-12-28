import {
  Dumbbell,
  Edit3,
  Plus,
  Search,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { getExerciseBests, getExerciseProgression } from '../lib/analytics';
import { formatFullDate, formatWeight, kgToDisplay, roundWeight } from '../lib/units';
import type { Equipment, Exercise, MuscleGroup } from '../types';
import { ExerciseAnimation } from './ExerciseAnimation';
import { EQUIPMENT_LIST, ExerciseFormModal, MUSCLE_GROUPS } from './ExerciseFormModal';
import { Modal } from './ui/Modal';

export function ExercisesView() {
  const { exercises, workouts, settings, saveExercise, deleteExercise } = useApp();
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'All'>('All');
  const [equipmentFilter, setEquipmentFilter] = useState<Equipment | 'All' | 'DB_BW'>('DB_BW');
  const [customOnly, setCustomOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [selected, setSelected] = useState<Exercise | null>(null);

  const unit = settings.weightUnit;
  const bests = useMemo(() => getExerciseBests(workouts), [workouts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises
      .filter((e) => {
        if (customOnly && !e.isCustom) return false;
        if (muscleFilter !== 'All' && e.primaryMuscle !== muscleFilter) return false;
        if (equipmentFilter === 'DB_BW') {
          if (e.equipment !== 'Dumbbell' && e.equipment !== 'Bodyweight') return false;
        } else if (equipmentFilter !== 'All' && e.equipment !== equipmentFilter) {
          return false;
        }
        if (
          q &&
          !e.name.toLowerCase().includes(q) &&
          !e.primaryMuscle.toLowerCase().includes(q) &&
          !e.equipment.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aSessions = bests.get(a.id)?.totalSessions ?? 0;
        const bSessions = bests.get(b.id)?.totalSessions ?? 0;
        if (bSessions !== aSessions) return bSessions - aSessions;
        return a.name.localeCompare(b.name);
      });
  }, [bests, customOnly, equipmentFilter, exercises, muscleFilter, query]);

  const customCount = exercises.filter((e) => e.isCustom).length;

  const selectedProgression = useMemo(() => {
    if (!selected) return [];
    return getExerciseProgression(workouts, selected.id).map((p) => ({
      ...p,
      e1rm: roundWeight(kgToDisplay(p.e1rmKg, unit), 1),
    }));
  }, [selected, unit, workouts]);

  const selectedBest = selected ? bests.get(selected.id) : undefined;

  const selectedHistory = useMemo(() => {
    if (!selected) return [];
    return workouts
      .filter((w) => !w.deletedAt && w.completedAt && w.exercises.some((we) => we.exerciseId === selected.id))
      .map((w) => ({
        workout: w,
        entry: w.exercises.find((we) => we.exerciseId === selected.id)!,
      }))
      .slice(0, 10);
  }, [selected, workouts]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Exercise Library
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {exercises.length} exercises total • {customCount} custom movement{customCount === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
        >
          <Plus className="h-4 w-4" />
          Create Custom Exercise
        </button>
      </div>

      {/* Filters */}
      <div className="card-surface space-y-3 rounded-2xl p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, muscle, or equipment..."
              className="input-field w-full rounded-xl py-2.5 pr-4 pl-10 text-sm"
            />
          </div>
          <select
            value={equipmentFilter}
            onChange={(e) => setEquipmentFilter(e.target.value as Equipment | 'All' | 'DB_BW')}
            className="input-field rounded-xl px-3.5 py-2.5 text-sm sm:w-52"
          >
            <option value="DB_BW">2 Dumbbells + Bodyweight</option>
            <option value="All">All Equipment</option>
            {EQUIPMENT_LIST.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCustomOnly((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
              customOnly
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Custom Only
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['All', ...MUSCLE_GROUPS] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMuscleFilter(m)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                muscleFilter === m
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Exercise Cards Grid */}
      {filtered.length === 0 ? (
        <div className="card-surface rounded-2xl py-16 text-center">
          <Dumbbell className="mx-auto h-9 w-9 text-[var(--text-muted)]" />
          <p className="mt-3 font-semibold text-[var(--text-primary)]">No exercises match</p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Adjust your filters or create a brand-new custom exercise.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ex) => {
            const b = bests.get(ex.id);
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => setSelected(ex)}
                className="card-surface group flex flex-col justify-between rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent)]/50"
              >
                <div>
                  <div className="mb-3">
                    <ExerciseAnimation exercise={ex} compact autoPlay={false} />
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                      {ex.name}
                    </h3>
                    {ex.isCustom && (
                      <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                        CUSTOM
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                      {ex.primaryMuscle}
                    </span>
                    <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                      {ex.equipment}
                    </span>
                    <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                      {ex.category}
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs">
                  {b ? (
                    <>
                      <span className="text-[var(--text-muted)]">
                        {b.totalSessions} session{b.totalSessions === 1 ? '' : 's'}
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--accent)]">
                        e1RM {formatWeight(b.e1rm, unit)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <Timer className="h-3 w-3" /> {ex.defaultRestSec}s rest
                      </span>
                      <span className="text-[var(--text-muted)]">Not logged yet</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Exercise Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        size="lg"
        title={selected?.name}
        subtitle={
          selected
            ? `${selected.primaryMuscle} • ${selected.equipment} • ${selected.category}${
                selected.secondaryMuscles.length
                  ? ` • Secondary: ${selected.secondaryMuscles.join(', ')}`
                  : ''
              }`
            : ''
        }
        footer={
          selected && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Delete "${selected.name}" from your exercise library?`)) {
                    deleteExercise(selected.id);
                    setSelected(null);
                  }
                }}
                className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(selected);
                  setSelected(null);
                  setFormOpen(true);
                }}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
              >
                <Edit3 className="h-4 w-4" />
                Edit Exercise
              </button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-5">
            {/* Full Interactive Animation */}
            <ExerciseAnimation exercise={selected} />

            {selectedBest && (
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border bg-[var(--bg-elevated)]/60 p-3">
                  <p className="flex items-center gap-1 text-[11px] font-medium uppercase text-[var(--text-muted)]">
                    <Trophy className="h-3 w-3 text-[var(--accent)]" /> Best e1RM
                  </p>
                  <p className="font-mono-num mt-1 text-lg font-bold text-[var(--accent)]">
                    {formatWeight(selectedBest.e1rm, unit)}
                  </p>
                </div>
                <div className="rounded-xl border bg-[var(--bg-elevated)]/60 p-3">
                  <p className="text-[11px] font-medium uppercase text-[var(--text-muted)]">
                    Max Weight
                  </p>
                  <p className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
                    {formatWeight(selectedBest.maxWeight, unit)} × {selectedBest.maxWeightReps}
                  </p>
                </div>
                <div className="rounded-xl border bg-[var(--bg-elevated)]/60 p-3">
                  <p className="text-[11px] font-medium uppercase text-[var(--text-muted)]">
                    Sessions
                  </p>
                  <p className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
                    {selectedBest.totalSessions}
                  </p>
                </div>
              </div>
            )}

            {selectedProgression.length >= 2 && (
              <div className="rounded-xl border bg-[var(--bg-elevated)]/30 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Estimated 1RM Progression ({unit})
                </p>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={selectedProgression}>
                      <defs>
                        <linearGradient id="exGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                      <XAxis dataKey="date" tick={{ fill: 'var(--chart-tick)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis
                        domain={['dataMin - 5', 'dataMax + 5']}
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
                      />
                      <Area
                        type="monotone"
                        dataKey="e1rm"
                        name={`Est. 1RM (${unit})`}
                        stroke="var(--accent)"
                        strokeWidth={2.5}
                        fill="url(#exGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {selected.instructions && (
              <div>
                <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Form Cues
                </h4>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {selected.instructions}
                </p>
              </div>
            )}

            {selected.notes && (
              <div className="rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/50 p-3 text-sm text-[var(--text-primary)]">
                <strong className="text-xs uppercase tracking-wide text-[var(--accent)]">
                  Personal Note:{' '}
                </strong>
                {selected.notes}
              </div>
            )}

            {selectedHistory.length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Recent History
                </h4>
                <div className="space-y-2">
                  {selectedHistory.map(({ workout, entry }) => (
                    <div key={workout.id} className="rounded-xl border bg-[var(--bg-elevated)]/40 p-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">{workout.name}</span>
                        <span className="text-[var(--text-muted)]">{formatFullDate(workout.startedAt)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {entry.sets.map((s) => (
                          <span
                            key={s.id}
                            className={`font-mono-num rounded-md px-2 py-0.5 text-xs ${
                              s.isPR
                                ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {s.type === 'warmup' ? 'W: ' : ''}
                            {formatWeight(s.weightKg, unit, false)}×{s.reps}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ExerciseFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        onSave={saveExercise}
      />
    </div>
  );
}
