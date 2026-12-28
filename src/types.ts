export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Full Body';

export type Equipment =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Bodyweight'
  | 'Kettlebell'
  | 'Other';

export type ExerciseCategory = 'Compound' | 'Isolation' | 'Cardio' | 'Mobility';

export type SetType = 'warmup' | 'normal' | 'dropset' | 'failure';

export type WeightUnit = 'kg' | 'lb';

export type ThemeMode = 'dark' | 'light' | 'system';

export type PhotoPose = 'front' | 'side' | 'back' | 'flexed' | 'other';

export type SyncStatus = 'synced' | 'pending' | 'conflict' | 'error';

export type AppView =
  | 'dashboard'
  | 'workout'
  | 'cardio'
  | 'abs'
  | 'exercises'
  | 'progress'
  | 'analytics'
  | 'reports'
  | 'sync';

export interface SyncMetadata {
  updatedAt: string;
  deletedAt?: string | null;
  syncStatus: SyncStatus;
  version: number;
}

export interface Exercise extends SyncMetadata {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  category: ExerciseCategory;
  defaultRestSec: number;
  instructions: string;
  notes?: string;
  isCustom: boolean;
  isDefault?: boolean;
}

export interface WorkoutSet {
  id: string;
  setNumber: number;
  type: SetType;
  weightKg: number; // Always stored canonically in kg; converted for display
  reps: number;
  rpe?: number;
  completed: boolean;
  isPR?: boolean;
  prTypes?: ('1rm' | 'weight' | 'volume')[];
  completedAt?: string;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  notes?: string;
  restTimerSec?: number;
  sets: WorkoutSet[];
}

export interface Workout extends SyncMetadata {
  id: string;
  name: string;
  startedAt: string;
  completedAt?: string;
  durationSec: number;
  notes?: string;
  templateId?: string;
  bodyweightKg?: number;
  exercises: WorkoutExercise[];
  totalVolumeKg: number;
  totalSets: number;
  prCount: number;
}

export interface TemplateExercise {
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  restTimerSec: number;
  notes?: string;
}

export interface WorkoutTemplate extends SyncMetadata {
  id: string;
  name: string;
  description?: string;
  color: string;
  scheduledDay?: number; // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  exercises: TemplateExercise[];
  lastUsedAt?: string;
}

export interface BodyMeasurement extends SyncMetadata {
  id: string;
  date: string; // ISO date string YYYY-MM-DD
  bodyweightKg?: number;
  bodyFatPct?: number;
  chestCm?: number;
  waistCm?: number;
  hipsCm?: number;
  armsCm?: number;
  thighsCm?: number;
  shouldersCm?: number;
  neckCm?: number;
  calvesCm?: number;
  notes?: string;
}

export interface ProgressPhoto extends SyncMetadata {
  id: string;
  date: string; // ISO date YYYY-MM-DD
  pose: PhotoPose;
  bodyweightKg?: number;
  notes?: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  storagePath?: string; // Remote Supabase Storage path when synced
  blob?: Blob; // Local full-resolution compressed blob (IndexedDB)
  thumbnailBlob?: Blob; // Local thumbnail blob (IndexedDB)
  isSample?: boolean;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'exercises' | 'workouts' | 'templates' | 'measurements' | 'photos';
  entityId: string;
  operation: 'upsert' | 'delete';
  timestamp: string;
  retryCount: number;
  lastError?: string;
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
  details?: string;
}

export interface AppSettings {
  id: 'default';
  athleteName: string;
  weightUnit: WeightUnit;
  theme: ThemeMode;
  defaultRestSec: number;
  weeklyGoalWorkouts: number;
  autoStartRestTimer: boolean;
  restTimerSound: boolean;
  simulatedOffline: boolean;
  autoSyncOnOnline: boolean;
  supabaseUrl: string;
  supabaseKey: string; // Publishable or legacy anon key ONLY
  lastSyncedAt?: string | null;
  seededDemoData?: boolean;
  dumbbellSplitV1?: boolean;
  homeNoBenchV1?: boolean;
  noMachinesOnlyDbV1?: boolean;
  updatedAt: string;
}

export interface ActiveWorkoutState {
  workout: Workout;
  restTimerEndAt: number | null;
  restTimerTotalSec: number;
  restTimerExerciseName: string;
}
