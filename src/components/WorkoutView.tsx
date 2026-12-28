import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Dumbbell,
  Edit3,
  Play,
  Plus,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getActiveWorkouts, getExerciseBests, getLastSetsForExercise } from '../lib/analytics';
import {
  displayToKg,
  formatDuration,
  formatShortDate,
  formatTimer,
  formatVolume,
  formatWeight,
  generateId,
  getSetPRStatus,
  kgToDisplay,
  roundWeight,
} from '../lib/units';
import type { Exercise, SetType, TemplateExercise, Workout, WorkoutTemplate } from '../types';
import { ExerciseAnimation } from './ExerciseAnimation';
import { ExercisePickerModal } from './ExercisePickerModal';
import { Modal } from './ui/Modal';
import { WeeklySplitStrip } from './WeeklySplitStrip';
import { WorkoutSummaryModal } from './WorkoutSummaryModal';

const SET_TYPES: SetType[] = ['normal', 'warmup', 'dropset', 'failure'];
const SET_BADGE: Record<SetType, { label: string; cls: string }> = {
  warmup: { label: 'W', cls: 'bg-[var(--info-soft)] text-[var(--info)]' },
  normal: { label: '', cls: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]' },
  dropset: { label: 'D', cls: 'bg-[var(--warn-soft)] text-[var(--warn)]' },
  failure: { label: 'F', cls: 'bg-[var(--danger-soft)] text-[var(--danger)]' },
};

const TEMPLATE_COLORS = ['#a3e635', '#38bdf8', '#f59e0b', '#c084fc', '#fb7185', '#34d399'];

export function WorkoutView() {
  const {
    exercises,
    workouts,
    templates,
    settings,
    activeSession,
    startEmptyWorkout,
    startWorkoutFromTemplate,
    updateActiveWorkout,
    finishActiveWorkout,
    discardActiveWorkout,
    startRestTimer,
    saveTemplate,
    deleteTemplate,
    duplicateTemplate,
    notify,
  } = useApp();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [tplPickerOpen, setTplPickerOpen] = useState(false);
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<WorkoutTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplColor, setTplColor] = useState('#a3e635');
  const [tplExercises, setTplExercises] = useState<TemplateExercise[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [selectedHistory, setSelectedHistory] = useState<Workout | null>(null);
  const [openDemos, setOpenDemos] = useState<Record<string, boolean>>({});

  const unit = settings.weightUnit;
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const priorBests = useMemo(
    () => getExerciseBests(workouts, activeSession?.workout.id),
    [activeSession?.workout.id, workouts]
  );

  useEffect(() => {
    if (!activeSession?.workout.startedAt) {
      setElapsedSec(0);
      return;
    }
    const tick = () => {
      setElapsedSec(
        Math.max(0, Math.floor((Date.now() - new Date(activeSession.workout.startedAt).getTime()) / 1000))
      );
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeSession?.workout.startedAt]);

  const openTemplateModal = (tpl?: WorkoutTemplate) => {
    if (tpl) {
      setEditingTpl(tpl);
      setTplName(tpl.name);
      setTplDesc(tpl.description || '');
      setTplColor(tpl.color || '#a3e635');
      setTplExercises(tpl.exercises.map((e) => ({ ...e })));
    } else {
      setEditingTpl(null);
      setTplName('');
      setTplDesc('');
      setTplColor(TEMPLATE_COLORS[templates.length % TEMPLATE_COLORS.length]);
      setTplExercises([]);
    }
    setTplModalOpen(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    await saveTemplate({
      id: editingTpl?.id || '',
      name: tplName.trim(),
      description: tplDesc.trim() || undefined,
      color: tplColor,
      exercises: tplExercises,
      version: editingTpl?.version,
    });
    setTplModalOpen(false);
  };

  // ACTIVE WORKOUT LOGGER
  if (activeSession) {
    const wk = activeSession.workout;

    const addExerciseToWorkout = (ex: Exercise) => {
      const lastSets = getLastSetsForExercise(workouts, ex.id, wk.id);
      const initialWeight = lastSets[0]?.weightKg ?? 0;
      const initialReps = lastSets[0]?.reps ?? 10;
      updateActiveWorkout((cur) => ({
        ...cur,
        exercises: [
          ...cur.exercises,
          {
            id: generateId('we'),
            exerciseId: ex.id,
            restTimerSec: ex.defaultRestSec || settings.defaultRestSec,
            sets: [
              {
                id: generateId('set'),
                setNumber: 1,
                type: 'normal',
                weightKg: initialWeight,
                reps: initialReps,
                completed: false,
              },
              {
                id: generateId('set'),
                setNumber: 2,
                type: 'normal',
                weightKg: initialWeight,
                reps: initialReps,
                completed: false,
              },
              {
                id: generateId('set'),
                setNumber: 3,
                type: 'normal',
                weightKg: initialWeight,
                reps: initialReps,
                completed: false,
              },
            ],
          },
        ],
      }));
    };

    const moveExercise = (index: number, delta: -1 | 1) => {
      updateActiveWorkout((cur) => {
        const target = index + delta;
        if (target < 0 || target >= cur.exercises.length) return cur;
        const copy = [...cur.exercises];
        [copy[index], copy[target]] = [copy[target], copy[index]];
        return { ...cur, exercises: copy };
      });
    };

    const removeExercise = (weId: string) => {
      updateActiveWorkout((cur) => ({
        ...cur,
        exercises: cur.exercises.filter((x) => x.id !== weId),
      }));
    };

    const addSet = (weId: string) => {
      updateActiveWorkout((cur) => ({
        ...cur,
        exercises: cur.exercises.map((we) => {
          if (we.id !== weId) return we;
          const prev = we.sets[we.sets.length - 1];
          return {
            ...we,
            sets: [
              ...we.sets,
              {
                id: generateId('set'),
                setNumber: we.sets.length + 1,
                type: 'normal',
                weightKg: prev?.weightKg ?? 0,
                reps: prev?.reps ?? 10,
                completed: false,
              },
            ],
          };
        }),
      }));
    };

    const removeSet = (weId: string, setId: string) => {
      updateActiveWorkout((cur) => ({
        ...cur,
        exercises: cur.exercises.map((we) => {
          if (we.id !== weId) return we;
          const nextSets = we.sets
            .filter((s) => s.id !== setId)
            .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
          return { ...we, sets: nextSets };
        }),
      }));
    };

    const updateSetField = (
      weId: string,
      setId: string,
      patch: { weightKg?: number; reps?: number; rpe?: number; type?: SetType; completed?: boolean }
    ) => {
      const weRef = wk.exercises.find((x) => x.id === weId);
      const exRef = weRef ? exMap.get(weRef.exerciseId) : undefined;
      const best = weRef ? priorBests.get(weRef.exerciseId) : undefined;

      let triggerRest = false;
      let hitPR = false;

      updateActiveWorkout((cur) => ({
        ...cur,
        exercises: cur.exercises.map((we) => {
          if (we.id !== weId) return we;
          return {
            ...we,
            sets: we.sets.map((s) => {
              if (s.id !== setId) return s;
              const next = { ...s, ...patch };
              if (patch.completed === true && !s.completed) {
                next.completedAt = new Date().toISOString();
                triggerRest = true;
              }
              const pr = getSetPRStatus(next, {
                e1rm: best?.e1rm ?? 0,
                weight: best?.maxWeight ?? 0,
                volume: best?.maxSetVolume ?? 0,
              });
              next.isPR = pr.isPR;
              next.prTypes = pr.prTypes;
              if (patch.completed === true && pr.isPR) hitPR = true;
              return next;
            }),
          };
        }),
      }));

      if (hitPR && exRef) {
        notify(`New PR on ${exRef.name}!`, 'pr');
      }
      if (triggerRest && settings.autoStartRestTimer) {
        const restDur = weRef?.restTimerSec || exRef?.defaultRestSec || settings.defaultRestSec;
        startRestTimer(restDur, exRef?.name || 'Next set');
      }
    };

    const completedSetsCount = wk.exercises.reduce(
      (a, we) => a + we.sets.filter((s) => s.completed).length,
      0
    );

    return (
      <div className="space-y-5 pb-24">
        {/* Session Header Bar */}
        <div className="card-surface sticky top-14 z-20 rounded-2xl p-4 sm:top-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <input
                type="text"
                value={wk.name}
                onChange={(e) => updateActiveWorkout((cur) => ({ ...cur, name: e.target.value }))}
                className="w-full bg-transparent text-xl font-bold tracking-tight text-[var(--text-primary)] focus:outline-none"
                placeholder="Workout Name"
              />
              <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                <span className="font-mono-num inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
                  <Clock className="h-3.5 w-3.5" /> {formatTimer(elapsedSec)}
                </span>
                <span className="font-mono-num">Volume: {formatVolume(wk.totalVolumeKg, unit)}</span>
                <span className="font-mono-num">Sets: {completedSetsCount}</span>
                {wk.prCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--warn)]">
                    <Trophy className="h-3.5 w-3.5" /> {wk.prCount} PR
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (confirm('Discard this active workout? Logged sets will be lost.')) {
                    discardActiveWorkout();
                  }
                }}
                className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => {
                  if (completedSetsCount === 0) {
                    notify('Complete at least one set before finishing.', 'warning');
                    return;
                  }
                  finishActiveWorkout();
                }}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
              >
                <CheckCircle2 className="h-4 w-4" />
                Finish
              </button>
            </div>
          </div>
          <input
            type="text"
            value={wk.notes || ''}
            onChange={(e) => updateActiveWorkout((cur) => ({ ...cur, notes: e.target.value }))}
            placeholder="Session notes (energy, sleep, gym conditions)..."
            className="mt-3 w-full rounded-lg border bg-[var(--bg-elevated)]/60 px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* Exercise Cards */}
        <div className="space-y-4">
          {wk.exercises.map((we, weIdx) => {
            const ex = exMap.get(we.exerciseId);
            const prevSets = getLastSetsForExercise(workouts, we.exerciseId, wk.id);

            return (
              <div key={we.id} className="card-surface overflow-hidden rounded-2xl">
                <div className="flex items-center justify-between gap-2 border-b bg-[var(--bg-elevated)]/40 px-4 py-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-[var(--text-primary)]">
                      {ex?.name ?? we.exerciseId}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {ex?.primaryMuscle} • {ex?.equipment} • Rest {we.restTimerSec || ex?.defaultRestSec || settings.defaultRestSec}s
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenDemos((prev) => ({ ...prev, [we.id]: !prev[we.id] }))
                      }
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                        openDemos[we.id]
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110'
                      }`}
                      title="Toggle form animation"
                    >
                      {openDemos[we.id] ? 'Hide Demo' : 'Form Demo'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        startRestTimer(
                          we.restTimerSec || ex?.defaultRestSec || settings.defaultRestSec,
                          ex?.name || 'Rest'
                        )
                      }
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent)]"
                      title="Start rest timer"
                    >
                      <Timer className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={weIdx === 0}
                      onClick={() => moveExercise(weIdx, -1)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={weIdx === wk.exercises.length - 1}
                      onClick={() => moveExercise(weIdx, 1)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeExercise(we.id)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      title="Remove exercise"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Live Exercise Form Animation */}
                {openDemos[we.id] && (
                  <div className="border-b bg-[var(--bg-canvas)]/60 p-3">
                    <ExerciseAnimation exercise={ex} />
                  </div>
                )}

                {/* Set Table */}
                <div className="overflow-x-auto px-3 py-2.5 sm:px-4">
                  <table className="w-full min-w-[440px] border-separate border-spacing-y-1.5">
                    <thead>
                      <tr className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        <th className="w-11 px-1 text-center">Set</th>
                        <th className="px-2 text-left">Previous</th>
                        <th className="w-24 px-1 text-center">{unit.toUpperCase()}</th>
                        <th className="w-20 px-1 text-center">Reps</th>
                        <th className="w-16 px-1 text-center">RPE</th>
                        <th className="w-12 px-1 text-center">Done</th>
                        <th className="w-8" />
                      </tr>
                    </thead>
                    <tbody>
                      {we.sets.map((s, sIdx) => {
                        const prev = prevSets[sIdx];
                        const badge = SET_BADGE[s.type];
                        const weightDisplay =
                          s.weightKg > 0 ? roundWeight(kgToDisplay(s.weightKg, unit), 1) : '';

                        return (
                          <tr
                            key={s.id}
                            className={`rounded-xl transition ${
                              s.completed ? 'bg-[var(--success-soft)]/50' : ''
                            }`}
                          >
                            <td className="px-1 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextType =
                                    SET_TYPES[(SET_TYPES.indexOf(s.type) + 1) % SET_TYPES.length];
                                  updateSetField(we.id, s.id, { type: nextType });
                                }}
                                title="Click to cycle set type: Normal / Warmup / Dropset / Failure"
                                className={`font-mono-num inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${badge.cls}`}
                              >
                                {badge.label || s.setNumber}
                              </button>
                            </td>
                            <td className="font-mono-num px-2 text-xs text-[var(--text-muted)]">
                              {prev
                                ? `${formatWeight(prev.weightKg, unit, false)} × ${prev.reps}`
                                : '—'}
                            </td>
                            <td className="px-1">
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={weightDisplay}
                                placeholder="0"
                                onChange={(e) => {
                                  const raw = parseFloat(e.target.value);
                                  updateSetField(we.id, s.id, {
                                    weightKg: Number.isFinite(raw) ? displayToKg(raw, unit) : 0,
                                  });
                                }}
                                className="input-field font-mono-num w-full rounded-lg px-2 py-1.5 text-center text-sm font-semibold"
                              />
                            </td>
                            <td className="px-1">
                              <input
                                type="number"
                                min="0"
                                value={s.reps || ''}
                                placeholder="0"
                                onChange={(e) => {
                                  const raw = parseInt(e.target.value, 10);
                                  updateSetField(we.id, s.id, {
                                    reps: Number.isFinite(raw) ? raw : 0,
                                  });
                                }}
                                className="input-field font-mono-num w-full rounded-lg px-2 py-1.5 text-center text-sm font-semibold"
                              />
                            </td>
                            <td className="px-1">
                              <input
                                type="number"
                                step="0.5"
                                min="5"
                                max="10"
                                value={s.rpe ?? ''}
                                placeholder="—"
                                onChange={(e) => {
                                  const raw = parseFloat(e.target.value);
                                  updateSetField(we.id, s.id, {
                                    rpe: Number.isFinite(raw) ? Math.min(10, Math.max(5, raw)) : undefined,
                                  });
                                }}
                                className="input-field font-mono-num w-full rounded-lg px-2 py-1.5 text-center text-xs"
                              />
                            </td>
                            <td className="px-1 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSetField(we.id, s.id, { completed: !s.completed })
                                }
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                                  s.completed
                                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                                    : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)]'
                                }`}
                                aria-label="Toggle set complete"
                              >
                                {s.isPR && s.completed ? (
                                  <Trophy className="h-4 w-4" />
                                ) : (
                                  <Check className="h-4 w-4" />
                                )}
                              </button>
                            </td>
                            <td className="px-0.5 text-center">
                              <button
                                type="button"
                                onClick={() => removeSet(we.id, s.id)}
                                className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                                title="Remove set"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => addSet(we.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Set
                  </button>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Tip: Tap set # badge to cycle Normal / W / D / F
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/40 py-4 text-sm font-semibold text-[var(--accent)] transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/40"
        >
          <Plus className="h-5 w-5" />
          Add Exercise
        </button>

        <ExercisePickerModal
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={addExerciseToWorkout}
          alreadySelectedIds={wk.exercises.map((e) => e.exerciseId)}
        />
      </div>
    );
  }

  // NO ACTIVE WORKOUT: ROUTINES & HISTORY HUB
  const history = getActiveWorkouts(workouts);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Workout Hub
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Start a live session, manage reusable routines, or review past workouts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => openTemplateModal()}
            className="btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" />
            New Routine
          </button>
          <button
            type="button"
            onClick={() => startEmptyWorkout()}
            className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <Play className="h-4 w-4 fill-current" />
            Start Empty Workout
          </button>
        </div>
      </div>

      {/* Weekly Split Schedule */}
      <WeeklySplitStrip />

      {/* Routine Templates */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Routine Templates ({templates.length})
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {[...templates]
            .sort((a, b) => (a.scheduledDay ?? 99) - (b.scheduledDay ?? 99))
            .map((tpl) => (
            <div key={tpl.id} className="card-surface flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: tpl.color || '#a3e635' }}
                    />
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">{tpl.name}</h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openTemplateModal(tpl)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      title="Edit routine"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateTemplate(tpl.id)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      title="Duplicate routine"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete routine "${tpl.name}"?`)) deleteTemplate(tpl.id);
                      }}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      title="Delete routine"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {tpl.description && (
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{tpl.description}</p>
                )}
                <div className="mt-3 space-y-1">
                  {tpl.exercises.slice(0, 5).map((te, i) => (
                    <div key={`${te.exerciseId}-${i}`} className="flex items-center justify-between text-xs">
                      <span className="truncate text-[var(--text-secondary)]">
                        {exMap.get(te.exerciseId)?.name ?? te.exerciseId}
                      </span>
                      <span className="font-mono-num shrink-0 text-[var(--text-muted)]">
                        {te.targetSets} × {te.targetReps}
                      </span>
                    </div>
                  ))}
                  {tpl.exercises.length > 5 && (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      +{tpl.exercises.length - 5} more exercise(s)
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => startWorkoutFromTemplate(tpl.id)}
                className="btn-primary mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Routine
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Full History */}
      <div className="card-surface rounded-2xl p-5">
        <h2 className="mb-4 text-base font-semibold text-[var(--text-primary)]">
          Workout History ({history.length})
        </h2>
        {history.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            <Dumbbell className="mx-auto mb-2 h-8 w-8 opacity-50" />
            No completed workouts yet.
          </div>
        ) : (
          <div className="divide-y">
            {history.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedHistory(w)}
                className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-[var(--bg-elevated)]/40 sm:rounded-xl sm:px-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{w.name}</span>
                    {w.prCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                        <Trophy className="h-2.5 w-2.5" /> {w.prCount} PR
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {formatShortDate(w.startedAt)} • {formatDuration(w.durationSec)} • {w.exercises.length} exercises • {w.totalSets} sets
                  </p>
                </div>
                <span className="font-mono-num shrink-0 text-sm font-semibold text-[var(--text-primary)]">
                  {formatVolume(w.totalVolumeKg, unit)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Template Editor Modal */}
      <Modal
        open={tplModalOpen}
        onClose={() => setTplModalOpen(false)}
        size="lg"
        title={editingTpl ? 'Edit Routine Template' : 'Create Routine Template'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setTplModalOpen(false)}
              className="btn-secondary rounded-xl px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="tpl-form"
              className="btn-primary rounded-xl px-4 py-2 text-sm"
            >
              Save Routine
            </button>
          </>
        }
      >
        <form id="tpl-form" onSubmit={handleSaveTemplate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Routine Name *
              </label>
              <input
                type="text"
                required
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="e.g., Full Body A"
                className="input-field w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Accent Color
              </label>
              <div className="flex items-center gap-2 pt-1.5">
                {TEMPLATE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTplColor(c)}
                    className={`h-7 w-7 rounded-full transition ${
                      tplColor === c ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Description
            </label>
            <input
              type="text"
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              placeholder="Optional focus or progression goal..."
              className="input-field w-full rounded-xl px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Exercises ({tplExercises.length})
              </span>
              <button
                type="button"
                onClick={() => setTplPickerOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add exercise
              </button>
            </div>
            {tplExercises.length === 0 ? (
              <p className="rounded-xl border border-dashed py-6 text-center text-xs text-[var(--text-muted)]">
                No exercises yet. Click "Add exercise" above.
              </p>
            ) : (
              <div className="space-y-2">
                {tplExercises.map((te, idx) => (
                  <div
                    key={`${te.exerciseId}-${idx}`}
                    className="flex flex-wrap items-center gap-2 rounded-xl border bg-[var(--bg-elevated)]/50 p-2.5"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text-primary)]">
                      {exMap.get(te.exerciseId)?.name ?? te.exerciseId}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={te.targetSets}
                      onChange={(e) =>
                        setTplExercises((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, targetSets: Number(e.target.value) || 3 } : x
                          )
                        )
                      }
                      className="input-field font-mono-num w-14 rounded-lg px-2 py-1 text-center text-xs"
                      title="Target sets"
                    />
                    <span className="text-xs text-[var(--text-muted)]">×</span>
                    <input
                      type="text"
                      value={te.targetReps}
                      onChange={(e) =>
                        setTplExercises((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, targetReps: e.target.value } : x))
                        )
                      }
                      className="input-field font-mono-num w-16 rounded-lg px-2 py-1 text-center text-xs"
                      placeholder="8-10"
                      title="Target reps"
                    />
                    <button
                      type="button"
                      onClick={() => setTplExercises((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </Modal>

      <ExercisePickerModal
        open={tplPickerOpen}
        onClose={() => setTplPickerOpen(false)}
        onSelect={(ex) =>
          setTplExercises((prev) => [
            ...prev,
            {
              exerciseId: ex.id,
              targetSets: 3,
              targetReps: '8-12',
              restTimerSec: ex.defaultRestSec || 90,
            },
          ])
        }
        alreadySelectedIds={tplExercises.map((e) => e.exerciseId)}
      />

      <WorkoutSummaryModal
        workout={selectedHistory}
        onClose={() => setSelectedHistory(null)}
      />
    </div>
  );
}
