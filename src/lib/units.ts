import type { WeightUnit, Workout, WorkoutSet } from '../types';

const KG_TO_LB = 2.2046226218;

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  if (!Number.isFinite(kg)) return 0;
  return unit === 'lb' ? kg * KG_TO_LB : kg;
}

export function displayToKg(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value)) return 0;
  return unit === 'lb' ? value / KG_TO_LB : value;
}

export function roundWeight(value: number, decimals = 1): number {
  const f = Math.pow(10, decimals);
  return Math.round(value * f) / f;
}

export function formatWeight(kg: number, unit: WeightUnit, includeUnit = true): string {
  const converted = roundWeight(kgToDisplay(kg, unit), unit === 'lb' ? 1 : 1);
  const str = converted % 1 === 0 ? converted.toFixed(0) : converted.toFixed(1);
  return includeUnit ? `${str} ${unit}` : str;
}

export function formatVolume(kg: number, unit: WeightUnit): string {
  const val = kgToDisplay(kg, unit);
  if (val >= 100000) {
    return `${(val / 1000).toFixed(0)}k ${unit}`;
  }
  if (val >= 10000) {
    return `${(val / 1000).toFixed(1)}k ${unit}`;
  }
  return `${Math.round(val).toLocaleString()} ${unit}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${secs.toString().padStart(2, '0')}s`;
  }
  return `${secs}s`;
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Epley estimated 1-rep max formula (standard for sets of 1-12 reps).
 */
export function calculateE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + Math.min(reps, 20) / 30);
}

export function calculateWorkoutTotals(workout: Pick<Workout, 'exercises'>): {
  totalVolumeKg: number;
  totalSets: number;
  prCount: number;
} {
  let totalVolumeKg = 0;
  let totalSets = 0;
  let prCount = 0;

  for (const ex of workout.exercises) {
    for (const set of ex.sets) {
      if (!set.completed) continue;
      if (set.type !== 'warmup') {
        totalVolumeKg += (set.weightKg || 0) * (set.reps || 0);
        totalSets += 1;
      }
      if (set.isPR) prCount += 1;
    }
  }

  return {
    totalVolumeKg: roundWeight(totalVolumeKg, 1),
    totalSets,
    prCount,
  };
}

export function getSetPRStatus(
  set: WorkoutSet,
  previousBest: { e1rm: number; weight: number; volume: number }
): { isPR: boolean; prTypes: ('1rm' | 'weight' | 'volume')[] } {
  if (!set.completed || set.type === 'warmup' || set.weightKg <= 0 || set.reps <= 0) {
    return { isPR: false, prTypes: [] };
  }
  const e1rm = calculateE1RM(set.weightKg, set.reps);
  const volume = set.weightKg * set.reps;
  const prTypes: ('1rm' | 'weight' | 'volume')[] = [];

  if (previousBest.e1rm > 0 && e1rm > previousBest.e1rm + 0.05) {
    prTypes.push('1rm');
  }
  if (previousBest.weight > 0 && set.weightKg > previousBest.weight + 0.05) {
    prTypes.push('weight');
  }
  if (previousBest.volume > 0 && volume > previousBest.volume + 0.5) {
    prTypes.push('volume');
  }

  return { isPR: prTypes.length > 0, prTypes };
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function toIsoDate(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatFullDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatShortDate(iso);
}

export function daysBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso.length === 10 ? `${aIso}T12:00:00` : aIso).getTime();
  const b = new Date(bIso.length === 10 ? `${bIso}T12:00:00` : bIso).getTime();
  return Math.round(Math.abs(b - a) / 86400000);
}
