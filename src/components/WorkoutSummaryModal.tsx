import { Calendar, Clock, Copy, Dumbbell, FileText, Trash2, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDuration, formatFullDate, formatVolume, formatWeight } from '../lib/units';
import type { Workout } from '../types';
import { Modal } from './ui/Modal';

export function WorkoutSummaryModal({
  workout,
  isJustFinished = false,
  onClose,
}: {
  workout: Workout | null;
  isJustFinished?: boolean;
  onClose: () => void;
}) {
  const { exercises, settings, repeatWorkout, deleteWorkout, setView } = useApp();
  if (!workout) return null;

  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const unit = settings.weightUnit;

  return (
    <Modal
      open={Boolean(workout)}
      onClose={onClose}
      size="lg"
      title={isJustFinished ? 'Workout Complete!' : workout.name}
      subtitle={`${formatFullDate(workout.startedAt)} • ${formatDuration(workout.durationSec)}`}
      footer={
        <>
          {!isJustFinished && (
            <button
              type="button"
              onClick={() => {
                if (confirm(`Delete "${workout.name}"?`)) {
                  deleteWorkout(workout.id);
                  onClose();
                }
              }}
              className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              setView('reports');
            }}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm"
          >
            <FileText className="h-4 w-4" />
            Export Report
          </button>
          <button
            type="button"
            onClick={() => {
              repeatWorkout(workout.id);
              onClose();
            }}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
          >
            <Copy className="h-4 w-4" />
            {isJustFinished ? 'Repeat Later / Again' : 'Repeat Workout'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {isJustFinished && workout.prCount > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                {workout.prCount} Personal Record{workout.prCount > 1 ? 's' : ''} Broken!
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                All strength charts and PR leaderboards have been updated.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border bg-[var(--bg-elevated)]/60 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
              Volume
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
              {formatVolume(workout.totalVolumeKg, unit)}
            </p>
          </div>
          <div className="rounded-xl border bg-[var(--bg-elevated)]/60 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
              Working Sets
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
              {workout.totalSets}
            </p>
          </div>
          <div className="rounded-xl border bg-[var(--bg-elevated)]/60 p-3">
            <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
              <Clock className="h-3 w-3" /> Duration
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
              {formatDuration(workout.durationSec)}
            </p>
          </div>
          <div className="rounded-xl border bg-[var(--bg-elevated)]/60 p-3">
            <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
              <Trophy className="h-3 w-3" /> PRs
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[var(--accent)]">
              {workout.prCount}
            </p>
          </div>
        </div>

        {workout.notes && (
          <div className="rounded-xl border bg-[var(--bg-elevated)]/40 p-3 text-sm text-[var(--text-secondary)]">
            {workout.notes}
          </div>
        )}

        <div className="space-y-3">
          {workout.exercises.map((we) => {
            const ex = exMap.get(we.exerciseId);
            return (
              <div key={we.id} className="rounded-xl border bg-[var(--bg-elevated)]/30 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Dumbbell className="h-4 w-4 text-[var(--accent)]" />
                    <span className="font-semibold text-[var(--text-primary)]">
                      {ex?.name ?? we.exerciseId}
                    </span>
                  </div>
                  {ex && (
                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                      {ex.primaryMuscle}
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  {we.sets.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-lg px-2 py-1 text-sm odd:bg-[var(--bg-surface)]/50"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-num w-6 text-xs text-[var(--text-muted)]">
                          {s.type === 'warmup' ? 'W' : s.type === 'dropset' ? 'D' : s.type === 'failure' ? 'F' : s.setNumber}
                        </span>
                        <span className="font-mono-num font-medium text-[var(--text-primary)]">
                          {formatWeight(s.weightKg, unit)} × {s.reps}
                        </span>
                        {s.rpe != null && (
                          <span className="font-mono-num text-xs text-[var(--text-muted)]">
                            @ RPE {s.rpe}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {s.isPR && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                            <Trophy className="h-3 w-3" /> PR
                          </span>
                        )}
                        <span className="font-mono-num text-xs text-[var(--text-muted)]">
                          {formatVolume(s.weightKg * s.reps, unit)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <Calendar className="h-3.5 w-3.5" />
          <span>
            Sync status:{' '}
            <strong className="capitalize text-[var(--text-secondary)]">{workout.syncStatus}</strong>
          </span>
        </div>
      </div>
    </Modal>
  );
}
