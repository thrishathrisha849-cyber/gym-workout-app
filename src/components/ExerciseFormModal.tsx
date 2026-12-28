import { useEffect, useState } from 'react';
import type { Equipment, Exercise, ExerciseCategory, MuscleGroup } from '../types';
import { Modal } from './ui/Modal';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Full Body',
];

export const EQUIPMENT_LIST: Equipment[] = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'Kettlebell',
  'Other',
];

export const CATEGORY_LIST: ExerciseCategory[] = [
  'Compound',
  'Isolation',
  'Cardio',
  'Mobility',
];

interface ExerciseFormModalProps {
  open: boolean;
  onClose: () => void;
  editing?: Exercise | null;
  onSave: (data: Omit<Exercise, 'updatedAt' | 'syncStatus' | 'version'> & Partial<Exercise>) => Promise<Exercise>;
}

export function ExerciseFormModal({ open, onClose, editing, onSave }: ExerciseFormModalProps) {
  const [name, setName] = useState('');
  const [primaryMuscle, setPrimaryMuscle] = useState<MuscleGroup>('Chest');
  const [secondaryMuscles, setSecondaryMuscles] = useState<MuscleGroup[]>([]);
  const [equipment, setEquipment] = useState<Equipment>('Barbell');
  const [category, setCategory] = useState<ExerciseCategory>('Compound');
  const [defaultRestSec, setDefaultRestSec] = useState(90);
  const [instructions, setInstructions] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (editing) {
        setName(editing.name);
        setPrimaryMuscle(editing.primaryMuscle);
        setSecondaryMuscles(editing.secondaryMuscles || []);
        setEquipment(editing.equipment);
        setCategory(editing.category);
        setDefaultRestSec(editing.defaultRestSec || 90);
        setInstructions(editing.instructions || '');
        setNotes(editing.notes || '');
      } else {
        setName('');
        setPrimaryMuscle('Chest');
        setSecondaryMuscles([]);
        setEquipment('Barbell');
        setCategory('Compound');
        setDefaultRestSec(90);
        setInstructions('');
        setNotes('');
      }
      setError('');
    }
  }, [editing, open]);

  const toggleSecondary = (m: MuscleGroup) => {
    if (m === primaryMuscle) return;
    setSecondaryMuscles((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Exercise name is required.');
      return;
    }
    await onSave({
      id: editing?.id || '',
      name: name.trim(),
      primaryMuscle,
      secondaryMuscles: secondaryMuscles.filter((m) => m !== primaryMuscle),
      equipment,
      category,
      defaultRestSec: Math.max(15, Number(defaultRestSec) || 90),
      instructions: instructions.trim(),
      notes: notes.trim() || undefined,
      isCustom: editing ? editing.isCustom : true,
      isDefault: editing?.isDefault,
      version: editing?.version,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={editing ? 'Edit Exercise' : 'Create Custom Exercise'}
      subtitle="Saved offline in IndexedDB and queued for cloud sync."
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary rounded-xl px-4 py-2 text-sm">
            Cancel
          </button>
          <button type="submit" form="exercise-form" className="btn-primary rounded-xl px-4 py-2 text-sm">
            {editing ? 'Save Changes' : 'Create Exercise'}
          </button>
        </>
      }
    >
      <form id="exercise-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Exercise Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Landmine Press, Seal Row, Hack Squat"
            className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
            autoFocus
          />
          {error && <p className="mt-1 text-xs text-[var(--danger)]">{error}</p>}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Primary Muscle
            </label>
            <select
              value={primaryMuscle}
              onChange={(e) => {
                const next = e.target.value as MuscleGroup;
                setPrimaryMuscle(next);
                setSecondaryMuscles((prev) => prev.filter((m) => m !== next));
              }}
              className="input-field w-full rounded-xl px-3 py-2.5 text-sm"
            >
              {MUSCLE_GROUPS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Equipment
            </label>
            <select
              value={equipment}
              onChange={(e) => setEquipment(e.target.value as Equipment)}
              className="input-field w-full rounded-xl px-3 py-2.5 text-sm"
            >
              {EQUIPMENT_LIST.map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExerciseCategory)}
              className="input-field w-full rounded-xl px-3 py-2.5 text-sm"
            >
              {CATEGORY_LIST.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Secondary Muscles (Optional)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.filter((m) => m !== primaryMuscle).map((m) => {
              const active = secondaryMuscles.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleSecondary(m)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Default Rest Timer (seconds)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={15}
              max={600}
              step={15}
              value={defaultRestSec}
              onChange={(e) => setDefaultRestSec(Number(e.target.value))}
              className="input-field font-mono-num w-28 rounded-xl px-3 py-2 text-sm"
            />
            {[60, 90, 120, 180].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setDefaultRestSec(sec)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  defaultRestSec === sec
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Form Cues / Instructions
          </label>
          <textarea
            rows={3}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Setup, tempo, breathing, or range of motion cues..."
            className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Personal Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Seat pin #4, use lifting straps on top set"
            className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}
