import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type {
  AppSettings,
  BodyMeasurement,
  Exercise,
  ProgressPhoto,
  SyncQueueItem,
  Workout,
  WorkoutTemplate,
} from '../types';
import { appendSyncLog, getDB, putEntity, removeQueueItem } from './db';

const BUCKET = 'progress-photos';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function isSupabaseConfigured(settings: AppSettings): boolean {
  return Boolean(settings.supabaseUrl?.trim() && settings.supabaseKey?.trim());
}

export function getSupabaseClient(settings: AppSettings): SupabaseClient | null {
  if (!isSupabaseConfigured(settings)) return null;
  const url = settings.supabaseUrl.trim();
  const key = settings.supabaseKey.trim();
  const composite = `${url}::${key}`;
  if (cachedClient && cachedKey === composite) return cachedClient;
  cachedClient = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = composite;
  return cachedClient;
}

export async function getCurrentUser(settings: AppSettings): Promise<User | null> {
  const client = getSupabaseClient(settings);
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getUser();
    if (error) return null;
    return data.user ?? null;
  } catch {
    return null;
  }
}

export interface SyncRunResult {
  success: boolean;
  pushed: number;
  pulled: number;
  conflictsResolved: number;
  errors: string[];
  lastSyncedAt: string;
}

function toExerciseRow(ex: Exercise, userId: string) {
  return {
    id: ex.id,
    user_id: userId,
    name: ex.name,
    primary_muscle: ex.primaryMuscle,
    secondary_muscles: ex.secondaryMuscles,
    equipment: ex.equipment,
    category: ex.category,
    default_rest_sec: ex.defaultRestSec,
    instructions: ex.instructions,
    notes: ex.notes ?? null,
    is_custom: ex.isCustom,
    is_default: Boolean(ex.isDefault),
    version: ex.version,
    updated_at: ex.updatedAt,
    deleted_at: ex.deletedAt ?? null,
  };
}

function fromExerciseRow(row: Record<string, unknown>): Exercise {
  return {
    id: String(row.id),
    name: String(row.name),
    primaryMuscle: row.primary_muscle as Exercise['primaryMuscle'],
    secondaryMuscles: (row.secondary_muscles as Exercise['secondaryMuscles']) || [],
    equipment: row.equipment as Exercise['equipment'],
    category: row.category as Exercise['category'],
    defaultRestSec: Number(row.default_rest_sec ?? 90),
    instructions: String(row.instructions ?? ''),
    notes: row.notes ? String(row.notes) : undefined,
    isCustom: Boolean(row.is_custom),
    isDefault: Boolean(row.is_default),
    version: Number(row.version ?? 1),
    updatedAt: String(row.updated_at),
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    syncStatus: 'synced',
  };
}

function toWorkoutRow(w: Workout, userId: string) {
  return {
    id: w.id,
    user_id: userId,
    name: w.name,
    started_at: w.startedAt,
    completed_at: w.completedAt ?? null,
    duration_sec: w.durationSec,
    notes: w.notes ?? null,
    template_id: w.templateId ?? null,
    bodyweight_kg: w.bodyweightKg ?? null,
    exercises: w.exercises,
    total_volume_kg: w.totalVolumeKg,
    total_sets: w.totalSets,
    pr_count: w.prCount,
    version: w.version,
    updated_at: w.updatedAt,
    deleted_at: w.deletedAt ?? null,
  };
}

function fromWorkoutRow(row: Record<string, unknown>): Workout {
  return {
    id: String(row.id),
    name: String(row.name),
    startedAt: String(row.started_at),
    completedAt: row.completed_at ? String(row.completed_at) : undefined,
    durationSec: Number(row.duration_sec ?? 0),
    notes: row.notes ? String(row.notes) : undefined,
    templateId: row.template_id ? String(row.template_id) : undefined,
    bodyweightKg: row.bodyweight_kg != null ? Number(row.bodyweight_kg) : undefined,
    exercises: (row.exercises as Workout['exercises']) || [],
    totalVolumeKg: Number(row.total_volume_kg ?? 0),
    totalSets: Number(row.total_sets ?? 0),
    prCount: Number(row.pr_count ?? 0),
    version: Number(row.version ?? 1),
    updatedAt: String(row.updated_at),
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    syncStatus: 'synced',
  };
}

function toTemplateRow(t: WorkoutTemplate, userId: string) {
  return {
    id: t.id,
    user_id: userId,
    name: t.name,
    description: t.description ?? null,
    color: t.color,
    exercises: t.exercises,
    last_used_at: t.lastUsedAt ?? null,
    version: t.version,
    updated_at: t.updatedAt,
    deleted_at: t.deletedAt ?? null,
  };
}

function fromTemplateRow(row: Record<string, unknown>): WorkoutTemplate {
  return {
    id: String(row.id),
    name: String(row.name),
    description: row.description ? String(row.description) : undefined,
    color: String(row.color ?? '#a3e635'),
    exercises: (row.exercises as WorkoutTemplate['exercises']) || [],
    lastUsedAt: row.last_used_at ? String(row.last_used_at) : undefined,
    version: Number(row.version ?? 1),
    updatedAt: String(row.updated_at),
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    syncStatus: 'synced',
  };
}

function toMeasurementRow(m: BodyMeasurement, userId: string) {
  return {
    id: m.id,
    user_id: userId,
    date: m.date,
    bodyweight_kg: m.bodyweightKg ?? null,
    body_fat_pct: m.bodyFatPct ?? null,
    chest_cm: m.chestCm ?? null,
    waist_cm: m.waistCm ?? null,
    hips_cm: m.hipsCm ?? null,
    arms_cm: m.armsCm ?? null,
    thighs_cm: m.thighsCm ?? null,
    shoulders_cm: m.shouldersCm ?? null,
    neck_cm: m.neckCm ?? null,
    calves_cm: m.calvesCm ?? null,
    notes: m.notes ?? null,
    version: m.version,
    updated_at: m.updatedAt,
    deleted_at: m.deletedAt ?? null,
  };
}

function fromMeasurementRow(row: Record<string, unknown>): BodyMeasurement {
  return {
    id: String(row.id),
    date: String(row.date),
    bodyweightKg: row.bodyweight_kg != null ? Number(row.bodyweight_kg) : undefined,
    bodyFatPct: row.body_fat_pct != null ? Number(row.body_fat_pct) : undefined,
    chestCm: row.chest_cm != null ? Number(row.chest_cm) : undefined,
    waistCm: row.waist_cm != null ? Number(row.waist_cm) : undefined,
    hipsCm: row.hips_cm != null ? Number(row.hips_cm) : undefined,
    armsCm: row.arms_cm != null ? Number(row.arms_cm) : undefined,
    thighsCm: row.thighs_cm != null ? Number(row.thighs_cm) : undefined,
    shouldersCm: row.shoulders_cm != null ? Number(row.shoulders_cm) : undefined,
    neckCm: row.neck_cm != null ? Number(row.neck_cm) : undefined,
    calvesCm: row.calves_cm != null ? Number(row.calves_cm) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
    version: Number(row.version ?? 1),
    updatedAt: String(row.updated_at),
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    syncStatus: 'synced',
  };
}

/**
 * Bidirectional last-write-wins delta sync between local IndexedDB and Supabase Postgres + Storage.
 */
export async function runCloudSync(settings: AppSettings): Promise<SyncRunResult> {
  const now = new Date().toISOString();
  const client = getSupabaseClient(settings);
  if (!client) {
    return {
      success: false,
      pushed: 0,
      pulled: 0,
      conflictsResolved: 0,
      errors: ['Supabase URL and publishable/anon key are not configured.'],
      lastSyncedAt: settings.lastSyncedAt || '',
    };
  }

  const { data: userData, error: userErr } = await client.auth.getUser();
  if (userErr || !userData.user) {
    return {
      success: false,
      pushed: 0,
      pulled: 0,
      conflictsResolved: 0,
      errors: ['Sign in to your Supabase account to sync with the cloud.'],
      lastSyncedAt: settings.lastSyncedAt || '',
    };
  }

  const userId = userData.user.id;
  const db = await getDB();
  const queue: SyncQueueItem[] = await db.getAllFromIndex('syncQueue', 'by-timestamp');

  let pushed = 0;
  let pulled = 0;
  let conflictsResolved = 0;
  const errors: string[] = [];

  await appendSyncLog('info', `Starting cloud sync (${queue.length} queued local changes)...`);

  // 1. PUSH queued local mutations
  for (const item of queue) {
    try {
      if (item.entityType === 'exercises') {
        const record = await db.get('exercises', item.entityId);
        if (!record) {
          await removeQueueItem(item.id);
          continue;
        }
        const { error } = await client
          .from('exercises')
          .upsert(toExerciseRow(record, userId), { onConflict: 'user_id,id' });
        if (error) throw error;
        await putEntity('exercises', { ...record, syncStatus: 'synced' }, false);
      } else if (item.entityType === 'workouts') {
        const record = await db.get('workouts', item.entityId);
        if (!record) {
          await removeQueueItem(item.id);
          continue;
        }
        const { error } = await client
          .from('workouts')
          .upsert(toWorkoutRow(record, userId), { onConflict: 'user_id,id' });
        if (error) throw error;
        await putEntity('workouts', { ...record, syncStatus: 'synced' }, false);
      } else if (item.entityType === 'templates') {
        const record = await db.get('templates', item.entityId);
        if (!record) {
          await removeQueueItem(item.id);
          continue;
        }
        const { error } = await client
          .from('workout_templates')
          .upsert(toTemplateRow(record, userId), { onConflict: 'user_id,id' });
        if (error) throw error;
        await putEntity('templates', { ...record, syncStatus: 'synced' }, false);
      } else if (item.entityType === 'measurements') {
        const record = await db.get('measurements', item.entityId);
        if (!record) {
          await removeQueueItem(item.id);
          continue;
        }
        const { error } = await client
          .from('body_measurements')
          .upsert(toMeasurementRow(record, userId), { onConflict: 'user_id,id' });
        if (error) throw error;
        await putEntity('measurements', { ...record, syncStatus: 'synced' }, false);
      } else if (item.entityType === 'photos') {
        const record = await db.get('photos', item.entityId);
        if (!record) {
          await removeQueueItem(item.id);
          continue;
        }
        const storagePath = record.storagePath || `${userId}/${record.id}.jpg`;
        if (record.deletedAt) {
          await client.storage.from(BUCKET).remove([storagePath]);
        } else if (record.blob) {
          const { error: uploadErr } = await client.storage
            .from(BUCKET)
            .upload(storagePath, record.blob, {
              contentType: record.mimeType || 'image/jpeg',
              upsert: true,
            });
          if (uploadErr) throw uploadErr;
        }
        const { error } = await client.from('progress_photos').upsert(
          {
            id: record.id,
            user_id: userId,
            date: record.date,
            pose: record.pose,
            bodyweight_kg: record.bodyweightKg ?? null,
            notes: record.notes ?? null,
            mime_type: record.mimeType,
            width: record.width,
            height: record.height,
            size_bytes: record.sizeBytes,
            storage_path: storagePath,
            version: record.version,
            updated_at: record.updatedAt,
            deleted_at: record.deletedAt ?? null,
          },
          { onConflict: 'user_id,id' }
        );
        if (error) throw error;
        await putEntity('photos', { ...record, storagePath, syncStatus: 'synced' }, false);
      }

      await removeQueueItem(item.id);
      pushed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Push ${item.entityType}/${item.entityId}: ${msg}`);
      await db.put('syncQueue', {
        ...item,
        retryCount: item.retryCount + 1,
        lastError: msg,
      });
    }
  }

  // 2. PULL remote delta changes (last-write-wins reconciliation)
  const since = settings.lastSyncedAt || '1970-01-01T00:00:00.000Z';

  const pullTable = async <T extends Exercise | Workout | WorkoutTemplate | BodyMeasurement>(
    table: string,
    store: 'exercises' | 'workouts' | 'templates' | 'measurements',
    mapper: (row: Record<string, unknown>) => T
  ) => {
    const { data, error } = await client
      .from(table)
      .select('*')
      .eq('user_id', userId)
      .gt('updated_at', since);
    if (error) {
      errors.push(`Pull ${table}: ${error.message}`);
      return;
    }
    for (const row of data || []) {
      const remote = mapper(row as Record<string, unknown>);
      const local = (await db.get(store, remote.id)) as T | undefined;
      if (!local) {
        await putEntity(store, remote, false);
        pulled += 1;
      } else {
        const localTime = new Date(local.updatedAt).getTime();
        const remoteTime = new Date(remote.updatedAt).getTime();
        if (remoteTime > localTime) {
          if (local.syncStatus === 'pending') {
            conflictsResolved += 1;
            await appendSyncLog(
              'warning',
              `Conflict resolved on ${store}/${remote.id}`,
              'Remote version was newer and applied (last-write-wins).'
            );
          }
          await putEntity(store, remote, false);
          pulled += 1;
        }
      }
    }
  };

  await pullTable('exercises', 'exercises', fromExerciseRow);
  await pullTable('workouts', 'workouts', fromWorkoutRow);
  await pullTable('workout_templates', 'templates', fromTemplateRow);
  await pullTable('body_measurements', 'measurements', fromMeasurementRow);

  // Pull progress photo metadata & download missing blobs
  const { data: photoRows, error: photoErr } = await client
    .from('progress_photos')
    .select('*')
    .eq('user_id', userId)
    .gt('updated_at', since);

  if (photoErr) {
    errors.push(`Pull progress_photos: ${photoErr.message}`);
  } else {
    for (const row of photoRows || []) {
      const r = row as Record<string, unknown>;
      const id = String(r.id);
      const local = (await db.get('photos', id)) as ProgressPhoto | undefined;
      const remoteTime = new Date(String(r.updated_at)).getTime();
      const localTime = local ? new Date(local.updatedAt).getTime() : 0;

      if (!local || remoteTime > localTime) {
        let blob = local?.blob;
        let thumbnailBlob = local?.thumbnailBlob;
        const storagePath = String(r.storage_path);

        if (!r.deleted_at && !blob) {
          const { data: fileBlob, error: dlErr } = await client.storage
            .from(BUCKET)
            .download(storagePath);
          if (!dlErr && fileBlob) {
            blob = fileBlob;
            thumbnailBlob = fileBlob;
          }
        }

        const merged: ProgressPhoto = {
          id,
          date: String(r.date),
          pose: (r.pose as ProgressPhoto['pose']) || 'front',
          bodyweightKg: r.bodyweight_kg != null ? Number(r.bodyweight_kg) : undefined,
          notes: r.notes ? String(r.notes) : undefined,
          mimeType: String(r.mime_type || 'image/jpeg'),
          width: Number(r.width || 640),
          height: Number(r.height || 840),
          sizeBytes: Number(r.size_bytes || 0),
          storagePath,
          blob,
          thumbnailBlob,
          version: Number(r.version ?? 1),
          updatedAt: String(r.updated_at),
          deletedAt: r.deleted_at ? String(r.deleted_at) : null,
          syncStatus: 'synced',
        };
        await putEntity('photos', merged, false);
        pulled += 1;
      }
    }
  }

  const success = errors.length === 0;
  await appendSyncLog(
    success ? 'success' : 'error',
    success
      ? `Sync complete: ↑${pushed} pushed, ↓${pulled} pulled${conflictsResolved ? `, ${conflictsResolved} conflicts resolved` : ''}`
      : `Sync completed with ${errors.length} error(s)`,
    errors.length ? errors.join(' | ') : undefined
  );

  return {
    success,
    pushed,
    pulled,
    conflictsResolved,
    errors,
    lastSyncedAt: success ? now : settings.lastSyncedAt || '',
  };
}
