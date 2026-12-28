import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  ActiveWorkoutState,
  AppSettings,
  BodyMeasurement,
  Exercise,
  ProgressPhoto,
  SyncLogEntry,
  SyncQueueItem,
  Workout,
  WorkoutTemplate,
} from '../types';
import { generateId } from './units';

interface IronLogDBSchema extends DBSchema {
  exercises: {
    key: string;
    value: Exercise;
    indexes: { 'by-updated': string; 'by-muscle': string };
  };
  workouts: {
    key: string;
    value: Workout;
    indexes: { 'by-started': string; 'by-updated': string };
  };
  templates: {
    key: string;
    value: WorkoutTemplate;
    indexes: { 'by-updated': string };
  };
  measurements: {
    key: string;
    value: BodyMeasurement;
    indexes: { 'by-date': string; 'by-updated': string };
  };
  photos: {
    key: string;
    value: ProgressPhoto;
    indexes: { 'by-date': string; 'by-updated': string };
  };
  syncQueue: {
    key: string;
    value: SyncQueueItem;
    indexes: { 'by-timestamp': string; 'by-entity': [string, string] };
  };
  syncLogs: {
    key: string;
    value: SyncLogEntry;
    indexes: { 'by-timestamp': string };
  };
  settings: {
    key: string;
    value: AppSettings;
  };
  activeSession: {
    key: string;
    value: ActiveWorkoutState;
  };
}

const DB_NAME = 'ironlog-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<IronLogDBSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<IronLogDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<IronLogDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('exercises')) {
          const s = db.createObjectStore('exercises', { keyPath: 'id' });
          s.createIndex('by-updated', 'updatedAt');
          s.createIndex('by-muscle', 'primaryMuscle');
        }
        if (!db.objectStoreNames.contains('workouts')) {
          const s = db.createObjectStore('workouts', { keyPath: 'id' });
          s.createIndex('by-started', 'startedAt');
          s.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('templates')) {
          const s = db.createObjectStore('templates', { keyPath: 'id' });
          s.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('measurements')) {
          const s = db.createObjectStore('measurements', { keyPath: 'id' });
          s.createIndex('by-date', 'date');
          s.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('photos')) {
          const s = db.createObjectStore('photos', { keyPath: 'id' });
          s.createIndex('by-date', 'date');
          s.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('syncQueue')) {
          const s = db.createObjectStore('syncQueue', { keyPath: 'id' });
          s.createIndex('by-timestamp', 'timestamp');
          s.createIndex('by-entity', ['entityType', 'entityId']);
        }
        if (!db.objectStoreNames.contains('syncLogs')) {
          const s = db.createObjectStore('syncLogs', { keyPath: 'id' });
          s.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('activeSession')) {
          db.createObjectStore('activeSession');
        }
      },
    });
  }
  return dbPromise;
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  athleteName: 'Athlete',
  weightUnit: 'kg',
  theme: 'dark',
  defaultRestSec: 90,
  weeklyGoalWorkouts: 4,
  autoStartRestTimer: true,
  restTimerSound: true,
  simulatedOffline: false,
  autoSyncOnOnline: true,
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseKey:
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    '',
  lastSyncedAt: null,
  seededDemoData: false,
  updatedAt: new Date().toISOString(),
};

export type SyncEntityStore = 'exercises' | 'workouts' | 'templates' | 'measurements' | 'photos';

export async function enqueueSync(
  entityType: SyncEntityStore,
  entityId: string,
  operation: 'upsert' | 'delete'
): Promise<void> {
  const db = await getDB();
  // Deduplicate existing queue entry for same entity so offline edits collapse cleanly
  const existing = await db.getAllFromIndex('syncQueue', 'by-entity', [entityType, entityId]);
  const tx = db.transaction('syncQueue', 'readwrite');
  for (const item of existing) {
    await tx.store.delete(item.id);
  }
  const newItem: SyncQueueItem = {
    id: generateId('sq'),
    entityType,
    entityId,
    operation,
    timestamp: new Date().toISOString(),
    retryCount: 0,
  };
  await tx.store.put(newItem);
  await tx.done;
}

export async function appendSyncLog(
  level: SyncLogEntry['level'],
  message: string,
  details?: string
): Promise<SyncLogEntry> {
  const db = await getDB();
  const entry: SyncLogEntry = {
    id: generateId('log'),
    timestamp: new Date().toISOString(),
    level,
    message,
    details,
  };
  await db.put('syncLogs', entry);
  // Keep latest 100 entries
  const all = await db.getAllFromIndex('syncLogs', 'by-timestamp');
  if (all.length > 100) {
    const tx = db.transaction('syncLogs', 'readwrite');
    for (const old of all.slice(0, all.length - 100)) {
      await tx.store.delete(old.id);
    }
    await tx.done;
  }
  return entry;
}

export async function loadAllData() {
  const db = await getDB();
  const [exercises, workouts, templates, measurements, photos, syncQueue, syncLogs, settings, activeSession] =
    await Promise.all([
      db.getAll('exercises'),
      db.getAll('workouts'),
      db.getAll('templates'),
      db.getAll('measurements'),
      db.getAll('photos'),
      db.getAllFromIndex('syncQueue', 'by-timestamp'),
      db.getAllFromIndex('syncLogs', 'by-timestamp'),
      db.get('settings', 'default'),
      db.get('activeSession', 'current'),
    ]);

  return {
    exercises,
    workouts,
    templates,
    measurements,
    photos,
    syncQueue,
    syncLogs: syncLogs.reverse(),
    settings: settings ? { ...DEFAULT_SETTINGS, ...settings } : DEFAULT_SETTINGS,
    activeSession: activeSession ?? null,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', { ...settings, id: 'default', updatedAt: new Date().toISOString() });
}

export async function saveActiveSession(session: ActiveWorkoutState | null): Promise<void> {
  const db = await getDB();
  if (session) {
    await db.put('activeSession', session, 'current');
  } else {
    await db.delete('activeSession', 'current');
  }
}

export async function putEntity<
  T extends Exercise | Workout | WorkoutTemplate | BodyMeasurement | ProgressPhoto
>(store: SyncEntityStore, record: T, trackSync = true): Promise<void> {
  const db = await getDB();
  await db.put(store, record as never);
  if (trackSync) {
    await enqueueSync(store, record.id, record.deletedAt ? 'delete' : 'upsert');
  }
}

export async function removeQueueItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('syncQueue', id);
}

export async function clearAllStores(): Promise<void> {
  const db = await getDB();
  const stores: (keyof IronLogDBSchema)[] = [
    'exercises',
    'workouts',
    'templates',
    'measurements',
    'photos',
    'syncQueue',
    'activeSession',
  ];
  for (const s of stores) {
    await db.clear(s as 'exercises');
  }
}

export async function estimateStorageUsage(): Promise<{ usedMB: number; quotaMB: number | null }> {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usedMB: Math.round(((est.usage || 0) / (1024 * 1024)) * 100) / 100,
        quotaMB: est.quota ? Math.round(est.quota / (1024 * 1024)) : null,
      };
    }
  } catch {
    // ignore
  }
  return { usedMB: 0, quotaMB: null };
}
