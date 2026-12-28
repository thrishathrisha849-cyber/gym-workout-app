import { Check, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import type { Equipment, Exercise, MuscleGroup } from '../types';
import { EQUIPMENT_LIST, ExerciseFormModal, MUSCLE_GROUPS } from './ExerciseFormModal';
import { Modal } from './ui/Modal';

export function ExercisePickerModal({
  open,
  onClose,
  onSelect,
  alreadySelectedIds = [],
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
  alreadySelectedIds?: string[];
}) {
  const { exercises, saveExercise } = useApp();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'All'>('All');
  const [equipment, setEquipment] = useState<Equipment | 'All'>('All');
  const [showCreate, setShowCreate] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises
      .filter((e) => {
        if (muscle !== 'All' && e.primaryMuscle !== muscle) return false;
        if (equipment !== 'All' && e.equipment !== equipment) return false;
        if (q && !e.name.toLowerCase().includes(q) && !e.primaryMuscle.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.isCustom) - Number(a.isCustom) || a.name.localeCompare(b.name));
  }, [equipment, exercises, muscle, query]);

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title="Add Exercise"
        subtitle="Pick from your library or create a new custom exercise."
        footer={
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="btn-primary mr-auto inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
          >
            <Plus className="h-4 w-4" />
            New Custom Exercise
          </button>
        }
      >
        <div className="space-y-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exercises..."
              className="input-field w-full rounded-xl py-2.5 pr-4 pl-10 text-sm"
              autoFocus
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['All', ...MUSCLE_GROUPS] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMuscle(m)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  muscle === m
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <select
              value={equipment}
              onChange={(e) => setEquipment(e.target.value as Equipment | 'All')}
              className="input-field rounded-lg px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Equipment</option>
              {EQUIPMENT_LIST.map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </select>
            <span className="text-xs text-[var(--text-muted)]">{filtered.length} exercises</span>
          </div>

          <div className="max-h-80 divide-y overflow-y-auto rounded-xl border">
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--text-muted)]">
                No matching exercises. Try creating a custom one!
              </div>
            ) : (
              filtered.map((ex) => {
                const inWorkout = alreadySelectedIds.includes(ex.id);
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      onSelect(ex);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--bg-elevated)]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {ex.name}
                        </span>
                        {ex.isCustom && (
                          <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                            CUSTOM
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {ex.primaryMuscle} • {ex.equipment} • {ex.category}
                      </p>
                    </div>
                    {inWorkout ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--success)]">
                        <Check className="h-4 w-4" /> Added
                      </span>
                    ) : (
                      <span className="rounded-lg bg-[var(--bg-elevated)] p-1.5 text-[var(--accent)]">
                        <Plus className="h-4 w-4" />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Modal>

      <ExerciseFormModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSave={async (data) => {
          const created = await saveExercise(data);
          onSelect(created);
          onClose();
          return created;
        }}
      />
    </>
  );
}
