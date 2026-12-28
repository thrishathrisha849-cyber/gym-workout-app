import type { Exercise, MuscleGroup, Workout, WorkoutSet } from '../types';
import { calculateE1RM, roundWeight, toIsoDate } from './units';

export interface ExerciseBest {
  exerciseId: string;
  e1rm: number;
  maxWeight: number;
  maxWeightReps: number;
  maxSetVolume: number;
  maxSetWeight: number;
  maxSetReps: number;
  totalSessions: number;
  lastPerformedAt?: string;
  e1rmDate?: string;
  maxWeightDate?: string;
}

export interface ExerciseProgressionPoint {
  date: string;
  isoDate: string;
  workoutId: string;
  workoutName: string;
  e1rmKg: number;
  maxWeightKg: number;
  totalVolumeKg: number;
  bestSetReps: number;
  bestSetWeightKg: number;
}

export function getActiveWorkouts(workouts: Workout[]): Workout[] {
  return workouts
    .filter((w) => !w.deletedAt && w.completedAt)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}

export function getLastSetsForExercise(
  workouts: Workout[],
  exerciseId: string,
  excludeWorkoutId?: string
): WorkoutSet[] {
  const sorted = getActiveWorkouts(workouts);
  for (const w of sorted) {
    if (w.id === excludeWorkoutId) continue;
    const found = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (found && found.sets.length > 0) {
      return found.sets.filter((s) => s.completed || s.weightKg > 0 || s.reps > 0);
    }
  }
  return [];
}

export function getExerciseBests(
  workouts: Workout[],
  excludeWorkoutId?: string
): Map<string, ExerciseBest> {
  const map = new Map<string, ExerciseBest>();
  const sorted = getActiveWorkouts(workouts).reverse();

  for (const w of sorted) {
    if (w.id === excludeWorkoutId) continue;
    for (const we of w.exercises) {
      const completedWorking = we.sets.filter(
        (s) => s.completed && s.type !== 'warmup' && s.weightKg > 0 && s.reps > 0
      );
      if (completedWorking.length === 0) continue;

      const current: ExerciseBest = map.get(we.exerciseId) ?? {
        exerciseId: we.exerciseId,
        e1rm: 0,
        maxWeight: 0,
        maxWeightReps: 0,
        maxSetVolume: 0,
        maxSetWeight: 0,
        maxSetReps: 0,
        totalSessions: 0,
      };
      current.totalSessions += 1;
      current.lastPerformedAt = w.startedAt;

      for (const s of completedWorking) {
        const e1rm = calculateE1RM(s.weightKg, s.reps);
        const setVol = s.weightKg * s.reps;
        if (e1rm > current.e1rm) {
          current.e1rm = e1rm;
          current.e1rmDate = w.startedAt;
        }
        if (s.weightKg > current.maxWeight || (s.weightKg === current.maxWeight && s.reps > current.maxWeightReps)) {
          current.maxWeight = s.weightKg;
          current.maxWeightReps = s.reps;
          current.maxWeightDate = w.startedAt;
        }
        if (setVol > current.maxSetVolume) {
          current.maxSetVolume = setVol;
          current.maxSetWeight = s.weightKg;
          current.maxSetReps = s.reps;
        }
      }

      map.set(we.exerciseId, current);
    }
  }

  return map;
}

export function getExerciseProgression(
  workouts: Workout[],
  exerciseId: string
): ExerciseProgressionPoint[] {
  const sorted = getActiveWorkouts(workouts).reverse();
  const points: ExerciseProgressionPoint[] = [];

  for (const w of sorted) {
    const we = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!we) continue;
    const working = we.sets.filter(
      (s) => s.completed && s.type !== 'warmup' && s.weightKg > 0 && s.reps > 0
    );
    if (working.length === 0) continue;

    let bestE1rm = 0;
    let maxWeight = 0;
    let totalVolume = 0;
    let bestSetReps = 0;
    let bestSetWeight = 0;

    for (const s of working) {
      const e1rm = calculateE1RM(s.weightKg, s.reps);
      if (e1rm > bestE1rm) {
        bestE1rm = e1rm;
        bestSetReps = s.reps;
        bestSetWeight = s.weightKg;
      }
      if (s.weightKg > maxWeight) maxWeight = s.weightKg;
      totalVolume += s.weightKg * s.reps;
    }

    const d = new Date(w.startedAt);
    points.push({
      date: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      isoDate: toIsoDate(d),
      workoutId: w.id,
      workoutName: w.name,
      e1rmKg: roundWeight(bestE1rm, 1),
      maxWeightKg: roundWeight(maxWeight, 1),
      totalVolumeKg: roundWeight(totalVolume, 1),
      bestSetReps,
      bestSetWeightKg: bestSetWeight,
    });
  }

  return points;
}

export function getWeeklyVolume(
  workouts: Workout[],
  weeks = 8
): { label: string; weekStart: string; volumeKg: number; workouts: number; sets: number }[] {
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const diffToMon = (day + 6) % 7;
  const currentMonday = new Date(now);
  currentMonday.setHours(0, 0, 0, 0);
  currentMonday.setDate(now.getDate() - diffToMon);

  const buckets = new Map<string, { label: string; weekStart: string; volumeKg: number; workouts: number; sets: number }>();

  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(currentMonday);
    start.setDate(currentMonday.getDate() - i * 7);
    const key = toIsoDate(start);
    buckets.set(key, {
      label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      weekStart: key,
      volumeKg: 0,
      workouts: 0,
      sets: 0,
    });
  }

  for (const w of getActiveWorkouts(workouts)) {
    const d = new Date(w.startedAt);
    const wDay = d.getDay();
    const wDiff = (wDay + 6) % 7;
    const mon = new Date(d);
    mon.setHours(0, 0, 0, 0);
    mon.setDate(d.getDate() - wDiff);
    const key = toIsoDate(mon);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.volumeKg += w.totalVolumeKg;
      bucket.workouts += 1;
      bucket.sets += w.totalSets;
    }
  }

  return Array.from(buckets.values());
}

export function getMuscleGroupDistribution(
  workouts: Workout[],
  exercises: Exercise[]
): { muscle: MuscleGroup; sets: number; volumeKg: number; percentage: number }[] {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const totals = new Map<MuscleGroup, { sets: number; volumeKg: number }>();
  let totalSets = 0;

  for (const w of getActiveWorkouts(workouts)) {
    for (const we of w.exercises) {
      const ex = exMap.get(we.exerciseId);
      if (!ex) continue;
      const working = we.sets.filter((s) => s.completed && s.type !== 'warmup');
      if (working.length === 0) continue;

      const vol = working.reduce((acc, s) => acc + s.weightKg * s.reps, 0);
      const entry = totals.get(ex.primaryMuscle) ?? { sets: 0, volumeKg: 0 };
      entry.sets += working.length;
      entry.volumeKg += vol;
      totals.set(ex.primaryMuscle, entry);
      totalSets += working.length;

      // Secondary muscles count as 0.5 set stimulus credit for balanced analytics
      for (const sec of ex.secondaryMuscles) {
        const sEntry = totals.get(sec) ?? { sets: 0, volumeKg: 0 };
        sEntry.sets += working.length * 0.5;
        sEntry.volumeKg += vol * 0.35;
        totals.set(sec, sEntry);
      }
    }
  }

  const allSetsSum = Array.from(totals.values()).reduce((a, b) => a + b.sets, 0) || totalSets || 1;
  return Array.from(totals.entries())
    .map(([muscle, data]) => ({
      muscle,
      sets: Math.round(data.sets * 10) / 10,
      volumeKg: Math.round(data.volumeKg),
      percentage: Math.round((data.sets / allSetsSum) * 100),
    }))
    .sort((a, b) => b.sets - a.sets);
}

export function getStreaks(workouts: Workout[]): {
  currentWeeklyStreak: number;
  longestWeeklyStreak: number;
  workoutsThisWeek: number;
  workoutsThisMonth: number;
} {
  const active = getActiveWorkouts(workouts);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const day = now.getDay();
  const diffToMon = (day + 6) % 7;
  const thisMonday = new Date(now);
  thisMonday.setHours(0, 0, 0, 0);
  thisMonday.setDate(now.getDate() - diffToMon);

  let workoutsThisWeek = 0;
  let workoutsThisMonth = 0;
  const weekKeys = new Set<string>();

  for (const w of active) {
    const d = new Date(w.startedAt);
    if (d >= thisMonday) workoutsThisWeek += 1;
    if (d >= monthStart) workoutsThisMonth += 1;

    const wDay = d.getDay();
    const wDiff = (wDay + 6) % 7;
    const mon = new Date(d);
    mon.setHours(0, 0, 0, 0);
    mon.setDate(d.getDate() - wDiff);
    weekKeys.add(toIsoDate(mon));
  }

  // Current consecutive weeks with at least 1 workout
  let currentWeeklyStreak = 0;
  const probe = new Date(thisMonday);
  // Allow current week to be in progress without breaking streak
  if (!weekKeys.has(toIsoDate(probe))) {
    probe.setDate(probe.getDate() - 7);
  }
  while (weekKeys.has(toIsoDate(probe))) {
    currentWeeklyStreak += 1;
    probe.setDate(probe.getDate() - 7);
  }

  // Longest weekly streak
  const sortedWeeks = Array.from(weekKeys).sort();
  let longest = 0;
  let run = 0;
  let prevTime = 0;
  for (const wk of sortedWeeks) {
    const t = new Date(`${wk}T12:00:00`).getTime();
    if (prevTime && Math.round((t - prevTime) / 86400000) === 7) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prevTime = t;
  }

  return {
    currentWeeklyStreak,
    longestWeeklyStreak: longest,
    workoutsThisWeek,
    workoutsThisMonth,
  };
}

export function getActivityHeatmap(
  workouts: Workout[],
  weeks = 12
): { date: string; volumeKg: number; workouts: number; level: 0 | 1 | 2 | 3 | 4 }[] {
  const byDay = new Map<string, { volumeKg: number; workouts: number }>();
  for (const w of getActiveWorkouts(workouts)) {
    const key = toIsoDate(new Date(w.startedAt));
    const entry = byDay.get(key) ?? { volumeKg: 0, workouts: 0 };
    entry.volumeKg += w.totalVolumeKg;
    entry.workouts += 1;
    byDay.set(key, entry);
  }

  const maxVol = Math.max(1, ...Array.from(byDay.values()).map((v) => v.volumeKg));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const totalDays = weeks * 7;
  const cells: { date: string; volumeKg: number; workouts: number; level: 0 | 1 | 2 | 3 | 4 }[] = [];

  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = toIsoDate(d);
    const info = byDay.get(key);
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (info && info.workouts > 0) {
      const ratio = info.volumeKg / maxVol;
      if (ratio > 0.75) level = 4;
      else if (ratio > 0.5) level = 3;
      else if (ratio > 0.25) level = 2;
      else level = 1;
    }
    cells.push({
      date: key,
      volumeKg: info?.volumeKg ?? 0,
      workouts: info?.workouts ?? 0,
      level,
    });
  }

  return cells;
}

export function filterWorkoutsByRange(
  workouts: Workout[],
  range: '4w' | '3m' | '6m' | '1y' | 'all'
): Workout[] {
  const active = getActiveWorkouts(workouts);
  if (range === 'all') return active;
  const daysMap = { '4w': 28, '3m': 90, '6m': 180, '1y': 365 };
  const cutoff = Date.now() - daysMap[range] * 86400000;
  return active.filter((w) => new Date(w.startedAt).getTime() >= cutoff);
}
