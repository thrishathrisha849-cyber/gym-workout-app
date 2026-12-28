import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  ActiveWorkoutState,
  AppSettings,
  AppView,
  BodyMeasurement,
  Exercise,
  ProgressPhoto,
  SyncLogEntry,
  SyncQueueItem,
  Workout,
  WorkoutTemplate,
} from '../types';
import {
  appendSyncLog,
  clearAllStores,
  DEFAULT_SETTINGS,
  loadAllData,
  putEntity,
  saveActiveSession,
  saveSettings,
} from '../lib/db';
import {
  createSamplePhotos,
  createSeedMeasurements,
  createSeedWorkouts,
  DEFAULT_EXERCISES,
  createDefaultTemplates,
} from '../lib/seedData';
import { getExerciseBests } from '../lib/analytics';
import { playRestCompleteChime } from '../lib/audio';
import {
  getCurrentUser,
  getSupabaseClient,
  isSupabaseConfigured,
  runCloudSync,
  type SyncRunResult,
} from '../lib/supabaseSync';
import {
  calculateWorkoutTotals,
  generateId,
  getSetPRStatus,
  roundWeight,
} from '../lib/units';
import type { ParsedBackup } from '../lib/reports';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'pr';
}

interface AppContextValue {
  ready: boolean;
  view: AppView;
  setView: (v: AppView) => void;
  exercises: Exercise[];
  workouts: Workout[];
  templates: WorkoutTemplate[];
  measurements: BodyMeasurement[];
  photos: ProgressPhoto[];
  syncQueue: SyncQueueItem[];
  syncLogs: SyncLogEntry[];
  settings: AppSettings;
  activeSession: ActiveWorkoutState | null;
  lastFinishedWorkout: Workout | null;
  clearLastFinishedWorkout: () => void;

  // Network & cloud sync
  isOnline: boolean;
  browserOnline: boolean;
  isSyncing: boolean;
  isCloudConfigured: boolean;
  cloudUser: User | null;
  pendingCount: number;
  lastSyncError: string | null;
  triggerSync: () => Promise<SyncRunResult | null>;
  signInCloud: (email: string, password: string) => Promise<{ error?: string }>;
  signUpCloud: (email: string, password: string) => Promise<{ error?: string; message?: string }>;
  signOutCloud: () => Promise<void>;

  // Toasts
  toasts: ToastMessage[];
  notify: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Settings
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;

  // Exercises
  saveExercise: (exercise: Omit<Exercise, 'updatedAt' | 'syncStatus' | 'version'> & Partial<Exercise>) => Promise<Exercise>;
  deleteExercise: (id: string) => Promise<void>;

  // Templates
  saveTemplate: (tpl: Omit<WorkoutTemplate, 'updatedAt' | 'syncStatus' | 'version'> & Partial<WorkoutTemplate>) => Promise<WorkoutTemplate>;
  deleteTemplate: (id: string) => Promise<void>;
  duplicateTemplate: (id: string) => Promise<void>;

  // Workouts & Active Session
  startEmptyWorkout: (name?: string) => void;
  startWorkoutFromTemplate: (templateId: string) => void;
  repeatWorkout: (workoutId: string) => void;
  updateActiveWorkout: (updater: (w: Workout) => Workout) => void;
  finishActiveWorkout: () => Promise<Workout | null>;
  discardActiveWorkout: () => Promise<void>;
  saveHistoricalWorkout: (workout: Workout) => Promise<void>;
  deleteWorkout: (id: string) => Promise<void>;

  // Rest timer
  startRestTimer: (seconds: number, exerciseName: string) => void;
  adjustRestTimer: (deltaSec: number) => void;
  skipRestTimer: () => void;

  // Measurements & Photos
  saveMeasurement: (m: Omit<BodyMeasurement, 'updatedAt' | 'syncStatus' | 'version'> & Partial<BodyMeasurement>) => Promise<void>;
  deleteMeasurement: (id: string) => Promise<void>;
  savePhoto: (p: Omit<ProgressPhoto, 'updatedAt' | 'syncStatus' | 'version'> & Partial<ProgressPhoto>) => Promise<void>;
  deletePhoto: (id: string) => Promise<void>;
  loadSamplePhotos: () => Promise<void>;

  // Data management
  importBackup: (parsed: ParsedBackup, mode: 'merge' | 'replace') => Promise<void>;
  resetDemoData: () => Promise<void>;
  clearAllUserData: () => Promise<void>;
  refreshFromDB: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<AppView>('dashboard');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeSession, setActiveSession] = useState<ActiveWorkoutState | null>(null);
  const [lastFinishedWorkout, setLastFinishedWorkout] = useState<Workout | null>(null);

  const [browserOnline, setBrowserOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const chimeFiredForRef = useRef<number | null>(null);

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === 'pr' ? 4500 : 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshFromDB = useCallback(async () => {
    const data = await loadAllData();
    setExercises(data.exercises.filter((e) => !e.deletedAt));
    setWorkouts(
      data.workouts
        .filter((w) => !w.deletedAt)
        .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
    );
    setTemplates(data.templates.filter((t) => !t.deletedAt));
    setMeasurements(
      data.measurements
        .filter((m) => !m.deletedAt)
        .sort((a, b) => b.date.localeCompare(a.date))
    );
    setPhotos(
      data.photos
        .filter((p) => !p.deletedAt)
        .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
    );
    setSyncQueue(data.syncQueue);
    setSyncLogs(data.syncLogs);
    setSettings(data.settings);
    setActiveSession(data.activeSession);
  }, []);

  const seedInitialData = useCallback(async () => {
    for (const ex of DEFAULT_EXERCISES) {
      await putEntity('exercises', ex, false);
    }
    const seedTemplates = createDefaultTemplates();
    for (const t of seedTemplates) {
      await putEntity('templates', t, true);
    }
    const seedWorkouts = createSeedWorkouts();
    for (const w of seedWorkouts) {
      await putEntity('workouts', w, true);
    }
    const seedMeasurements = createSeedMeasurements();
    for (const m of seedMeasurements) {
      await putEntity('measurements', m, true);
    }
    const samplePhotos = await createSamplePhotos();
    for (const p of samplePhotos) {
      await putEntity('photos', p, true);
    }
    await appendSyncLog(
      'info',
      'Initialized local IndexedDB with 6 weeks of sample training data.',
      'Connect Supabase in Sync & Settings anytime to enable multi-device cloud sync.'
    );
  }, []);

  // Hydrate database on boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await loadAllData();
        if (!data.settings.seededDemoData && data.exercises.length === 0) {
          await seedInitialData();
          await saveSettings({ ...data.settings, seededDemoData: true, dumbbellSplitV1: true, homeNoBenchV1: true, noMachinesOnlyDbV1: true });
        } else {
          // Non-destructive upgrade: remove default machine/cable/barbell/bench exercises only
          const allowedIds = new Set(DEFAULT_EXERCISES.map((e) => e.id));
          if (!data.settings.noMachinesOnlyDbV1) {
            const ts = new Date().toISOString();
            for (const cur of data.exercises) {
              if (!cur.isCustom && !allowedIds.has(cur.id) && !cur.deletedAt) {
                await putEntity('exercises', { ...cur, deletedAt: ts, updatedAt: ts, syncStatus: 'pending', version: cur.version + 1 }, false);
              }
            }
          }
          const existingExMap = new Map(data.exercises.map((e) => [e.id, e]));
          for (const ex of DEFAULT_EXERCISES) {
            const cur = existingExMap.get(ex.id);
            if (!cur || (!data.settings.homeNoBenchV1 && cur.isDefault)) {
              await putEntity('exercises', ex, false);
            }
          }
          if (!data.settings.homeNoBenchV1) {
            for (const tpl of createDefaultTemplates()) {
              await putEntity('templates', tpl, true);
            }
          }
          if (!data.settings.homeNoBenchV1 || !data.settings.noMachinesOnlyDbV1) {
            await saveSettings({ ...data.settings, dumbbellSplitV1: true, homeNoBenchV1: true, noMachinesOnlyDbV1: true });
          }
        }
        if (mounted) {
          await refreshFromDB();
          setReady(true);
        }
      } catch (err) {
        console.error('Failed to hydrate IronLog DB:', err);
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshFromDB, seedInitialData]);

  // Apply theme
  useEffect(() => {
    const apply = () => {
      const mode = settings.theme || 'dark';
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', isDark ? '#09090b' : '#f6f7f9');
      try {
        localStorage.setItem('ironlog-theme', mode);
      } catch {
        // ignore
      }
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  // Track browser online/offline state
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Track Supabase auth session if configured
  useEffect(() => {
    if (!isSupabaseConfigured(settings)) {
      setCloudUser(null);
      return;
    }
    const client = getSupabaseClient(settings);
    if (!client) return;
    getCurrentUser(settings).then(setCloudUser);
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      setCloudUser(session?.user ?? null);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [settings.supabaseUrl, settings.supabaseKey]);

  // Rest timer completion monitor
  useEffect(() => {
    const endAt = activeSession?.restTimerEndAt;
    if (!endAt) return;
    const id = window.setInterval(() => {
      if (Date.now() >= endAt && chimeFiredForRef.current !== endAt) {
        chimeFiredForRef.current = endAt;
        if (settings.restTimerSound) {
          playRestCompleteChime();
        }
        notify(`Rest finished — ready for ${activeSession.restTimerExerciseName || 'your next set'}!`, 'success');
        setActiveSession((prev) => {
          if (!prev || prev.restTimerEndAt !== endAt) return prev;
          const next = { ...prev, restTimerEndAt: null };
          saveActiveSession(next);
          return next;
        });
      }
    }, 300);
    return () => window.clearInterval(id);
  }, [activeSession?.restTimerEndAt, activeSession?.restTimerExerciseName, notify, settings.restTimerSound]);

  const isOnline = browserOnline && !settings.simulatedOffline;
  const isCloudConfigured = isSupabaseConfigured(settings);
  const pendingCount = syncQueue.length;

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch, id: 'default' as const, updatedAt: new Date().toISOString() };
      saveSettings(next);
      return next;
    });
  }, []);

  const triggerSync = useCallback(async (): Promise<SyncRunResult | null> => {
    if (!isOnline) {
      notify('You are offline. Changes are safely queued locally.', 'warning');
      return null;
    }
    if (!isCloudConfigured) {
      notify('Connect Supabase in Sync & Settings to enable cloud sync.', 'info');
      return null;
    }
    if (!cloudUser) {
      notify('Please sign in to your Supabase account to sync.', 'warning');
      return null;
    }
    if (isSyncing) return null;

    setIsSyncing(true);
    setLastSyncError(null);
    try {
      const res = await runCloudSync(settings);
      if (res.success) {
        await updateSettings({ lastSyncedAt: res.lastSyncedAt });
        notify(`Synced! ↑${res.pushed} pushed, ↓${res.pulled} pulled`, 'success');
      } else {
        setLastSyncError(res.errors[0] || 'Sync failed');
        notify(res.errors[0] || 'Sync encountered errors', 'error');
      }
      await refreshFromDB();
      return res;
    } finally {
      setIsSyncing(false);
    }
  }, [cloudUser, isCloudConfigured, isOnline, isSyncing, notify, refreshFromDB, settings, updateSettings]);

  // Auto-sync when returning online with pending changes
  const prevOnlineRef = useRef(isOnline);
  useEffect(() => {
    if (!prevOnlineRef.current && isOnline && settings.autoSyncOnOnline && isCloudConfigured && cloudUser && pendingCount > 0) {
      triggerSync();
    }
    prevOnlineRef.current = isOnline;
  }, [cloudUser, isCloudConfigured, isOnline, pendingCount, settings.autoSyncOnOnline, triggerSync]);

  const signInCloud = useCallback(
    async (email: string, password: string) => {
      const client = getSupabaseClient(settings);
      if (!client) return { error: 'Configure Supabase URL and key first.' };
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      await appendSyncLog('success', `Signed in as ${email}`);
      notify(`Signed in as ${email}`, 'success');
      await refreshFromDB();
      return {};
    },
    [notify, refreshFromDB, settings]
  );

  const signUpCloud = useCallback(
    async (email: string, password: string) => {
      const client = getSupabaseClient(settings);
      if (!client) return { error: 'Configure Supabase URL and key first.' };
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) return { error: error.message };
      if (!data.session) {
        return { message: 'Account created! Check your email to confirm before signing in.' };
      }
      await appendSyncLog('success', `Created cloud account for ${email}`);
      notify('Cloud account created & signed in!', 'success');
      await refreshFromDB();
      return {};
    },
    [notify, refreshFromDB, settings]
  );

  const signOutCloud = useCallback(async () => {
    const client = getSupabaseClient(settings);
    if (client) {
      await client.auth.signOut();
    }
    setCloudUser(null);
    await appendSyncLog('info', 'Signed out of cloud sync (local data retained).');
    notify('Signed out. Your offline data remains safely on this device.', 'info');
    await refreshFromDB();
  }, [notify, refreshFromDB, settings]);

  // Exercises
  const saveExercise: AppContextValue['saveExercise'] = useCallback(
    async (input) => {
      const record: Exercise = {
        ...input,
        id: input.id || generateId('ex'),
        isCustom: input.isCustom ?? true,
        updatedAt: new Date().toISOString(),
        deletedAt: null,
        syncStatus: 'pending',
        version: (input.version ?? 0) + 1,
      };
      await putEntity('exercises', record, true);
      await refreshFromDB();
      notify(`${input.id ? 'Updated' : 'Created'} "${record.name}"`, 'success');
      return record;
    },
    [notify, refreshFromDB]
  );

  const deleteExercise = useCallback(
    async (id: string) => {
      const ex = exercises.find((e) => e.id === id);
      if (!ex) return;
      await putEntity(
        'exercises',
        { ...ex, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), syncStatus: 'pending', version: ex.version + 1 },
        true
      );
      await refreshFromDB();
      notify(`Deleted "${ex.name}"`, 'info');
    },
    [exercises, notify, refreshFromDB]
  );

  // Templates
  const saveTemplate: AppContextValue['saveTemplate'] = useCallback(
    async (input) => {
      const record: WorkoutTemplate = {
        ...input,
        id: input.id || generateId('tpl'),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
        syncStatus: 'pending',
        version: (input.version ?? 0) + 1,
      };
      await putEntity('templates', record, true);
      await refreshFromDB();
      notify(`Saved routine "${record.name}"`, 'success');
      return record;
    },
    [notify, refreshFromDB]
  );

  const deleteTemplate = useCallback(
    async (id: string) => {
      const tpl = templates.find((t) => t.id === id);
      if (!tpl) return;
      await putEntity(
        'templates',
        { ...tpl, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), syncStatus: 'pending', version: tpl.version + 1 },
        true
      );
      await refreshFromDB();
      notify(`Deleted routine "${tpl.name}"`, 'info');
    },
    [notify, refreshFromDB, templates]
  );

  const duplicateTemplate = useCallback(
    async (id: string) => {
      const tpl = templates.find((t) => t.id === id);
      if (!tpl) return;
      const copy: WorkoutTemplate = {
        ...tpl,
        id: generateId('tpl'),
        name: `${tpl.name} (Copy)`,
        updatedAt: new Date().toISOString(),
        deletedAt: null,
        syncStatus: 'pending',
        version: 1,
      };
      await putEntity('templates', copy, true);
      await refreshFromDB();
      notify(`Duplicated "${tpl.name}"`, 'success');
    },
    [notify, refreshFromDB, templates]
  );

  // Active workout & rest timer
  const persistSession = useCallback((next: ActiveWorkoutState | null) => {
    setActiveSession(next);
    saveActiveSession(next);
  }, []);

  const startEmptyWorkout = useCallback(
    (name?: string) => {
      if (activeSession) {
        setView('workout');
        notify('Resumed your active workout session.', 'info');
        return;
      }
      const now = new Date().toISOString();
      const wk: Workout = {
        id: generateId('wk'),
        name: name || `${new Date().toLocaleDateString(undefined, { weekday: 'long' })} Workout`,
        startedAt: now,
        durationSec: 0,
        exercises: [],
        totalVolumeKg: 0,
        totalSets: 0,
        prCount: 0,
        updatedAt: now,
        deletedAt: null,
        syncStatus: 'pending',
        version: 1,
      };
      persistSession({
        workout: wk,
        restTimerEndAt: null,
        restTimerTotalSec: settings.defaultRestSec,
        restTimerExerciseName: '',
      });
      setView('workout');
    },
    [activeSession, notify, persistSession, settings.defaultRestSec]
  );

  const startWorkoutFromTemplate = useCallback(
    (templateId: string) => {
      const tpl = templates.find((t) => t.id === templateId);
      if (!tpl) return;
      const now = new Date().toISOString();
      const wk: Workout = {
        id: generateId('wk'),
        name: tpl.name,
        templateId: tpl.id,
        startedAt: now,
        durationSec: 0,
        exercises: tpl.exercises.map((te) => {
          // Pre-fill weight from last completed workout with this exercise
          let prevSets: { weightKg: number; reps: number }[] = [];
          for (const w of workouts) {
            if (!w.completedAt) continue;
            const found = w.exercises.find((e) => e.exerciseId === te.exerciseId);
            if (found) {
              prevSets = found.sets.filter((s) => s.completed && s.type !== 'warmup');
              break;
            }
          }
          const sets = Array.from({ length: Math.max(1, te.targetSets) }, (_, idx) => ({
            id: generateId('set'),
            setNumber: idx + 1,
            type: 'normal' as const,
            weightKg: prevSets[idx]?.weightKg ?? prevSets[0]?.weightKg ?? 0,
            reps: prevSets[idx]?.reps ?? (parseInt(te.targetReps, 10) || 10),
            completed: false,
            isPR: false,
          }));
          return {
            id: generateId('we'),
            exerciseId: te.exerciseId,
            restTimerSec: te.restTimerSec,
            notes: te.notes,
            sets,
          };
        }),
        totalVolumeKg: 0,
        totalSets: 0,
        prCount: 0,
        updatedAt: now,
        deletedAt: null,
        syncStatus: 'pending',
        version: 1,
      };
      persistSession({
        workout: wk,
        restTimerEndAt: null,
        restTimerTotalSec: settings.defaultRestSec,
        restTimerExerciseName: '',
      });
      putEntity('templates', { ...tpl, lastUsedAt: now, updatedAt: now, syncStatus: 'pending' }, true).then(refreshFromDB);
      setView('workout');
      notify(`Started "${tpl.name}"`, 'success');
    },
    [notify, persistSession, refreshFromDB, settings.defaultRestSec, templates, workouts]
  );

  const repeatWorkout = useCallback(
    (workoutId: string) => {
      const source = workouts.find((w) => w.id === workoutId);
      if (!source) return;
      const now = new Date().toISOString();
      const wk: Workout = {
        id: generateId('wk'),
        name: source.name,
        templateId: source.templateId,
        startedAt: now,
        durationSec: 0,
        exercises: source.exercises.map((we) => ({
          id: generateId('we'),
          exerciseId: we.exerciseId,
          restTimerSec: we.restTimerSec,
          notes: we.notes,
          sets: we.sets.map((s, idx) => ({
            id: generateId('set'),
            setNumber: idx + 1,
            type: s.type,
            weightKg: s.weightKg,
            reps: s.reps,
            completed: false,
            isPR: false,
          })),
        })),
        totalVolumeKg: 0,
        totalSets: 0,
        prCount: 0,
        updatedAt: now,
        deletedAt: null,
        syncStatus: 'pending',
        version: 1,
      };
      persistSession({
        workout: wk,
        restTimerEndAt: null,
        restTimerTotalSec: settings.defaultRestSec,
        restTimerExerciseName: '',
      });
      setView('workout');
      notify(`Repeating "${source.name}"`, 'success');
    },
    [notify, persistSession, settings.defaultRestSec, workouts]
  );

  const updateActiveWorkout = useCallback(
    (updater: (w: Workout) => Workout) => {
      setActiveSession((prev) => {
        if (!prev) return prev;
        const updated = updater(prev.workout);
        const totals = calculateWorkoutTotals(updated);
        const next: ActiveWorkoutState = {
          ...prev,
          workout: {
            ...updated,
            ...totals,
            updatedAt: new Date().toISOString(),
          },
        };
        saveActiveSession(next);
        return next;
      });
    },
    []
  );

  const startRestTimer = useCallback((seconds: number, exerciseName: string) => {
    const dur = Math.max(10, Math.round(seconds));
    setActiveSession((prev) => {
      if (!prev) return prev;
      const next: ActiveWorkoutState = {
        ...prev,
        restTimerEndAt: Date.now() + dur * 1000,
        restTimerTotalSec: dur,
        restTimerExerciseName: exerciseName,
      };
      saveActiveSession(next);
      return next;
    });
  }, []);

  const adjustRestTimer = useCallback((deltaSec: number) => {
    setActiveSession((prev) => {
      if (!prev || !prev.restTimerEndAt) return prev;
      const nextEnd = Math.max(Date.now() + 1000, prev.restTimerEndAt + deltaSec * 1000);
      const next: ActiveWorkoutState = {
        ...prev,
        restTimerEndAt: nextEnd,
        restTimerTotalSec: Math.max(prev.restTimerTotalSec, Math.ceil((nextEnd - Date.now()) / 1000)),
      };
      saveActiveSession(next);
      return next;
    });
  }, []);

  const skipRestTimer = useCallback(() => {
    setActiveSession((prev) => {
      if (!prev) return prev;
      const next: ActiveWorkoutState = { ...prev, restTimerEndAt: null };
      saveActiveSession(next);
      return next;
    });
  }, []);

  const finishActiveWorkout = useCallback(async (): Promise<Workout | null> => {
    if (!activeSession) return null;
    const raw = activeSession.workout;
    const completedAt = new Date().toISOString();
    const durationSec = Math.max(
      60,
      Math.round((new Date(completedAt).getTime() - new Date(raw.startedAt).getTime()) / 1000)
    );

    // Recompute PRs against all prior workouts cleanly
    const priorBests = getExerciseBests(workouts, raw.id);
    const cleanedExercises = raw.exercises
      .map((we) => {
        const best = priorBests.get(we.exerciseId) ?? { e1rm: 0, maxWeight: 0, maxSetVolume: 0 };
        const runningBest = { e1rm: best.e1rm, weight: best.maxWeight, volume: best.maxSetVolume };
        const sets = we.sets
          .filter((s) => s.completed)
          .map((s, idx) => {
            const pr = getSetPRStatus(s, runningBest);
            const e1rm = s.weightKg * (1 + Math.min(s.reps, 20) / 30);
            if (s.type !== 'warmup') {
              if (e1rm > runningBest.e1rm) runningBest.e1rm = e1rm;
              if (s.weightKg > runningBest.weight) runningBest.weight = s.weightKg;
              if (s.weightKg * s.reps > runningBest.volume) runningBest.volume = s.weightKg * s.reps;
            }
            return {
              ...s,
              setNumber: idx + 1,
              weightKg: roundWeight(s.weightKg, 2),
              isPR: pr.isPR,
              prTypes: pr.prTypes,
            };
          });
        return { ...we, sets };
      })
      .filter((we) => we.sets.length > 0);

    const totals = calculateWorkoutTotals({ exercises: cleanedExercises });
    const finalized: Workout = {
      ...raw,
      exercises: cleanedExercises,
      completedAt,
      durationSec,
      ...totals,
      updatedAt: completedAt,
      deletedAt: null,
      syncStatus: 'pending',
      version: (raw.version ?? 0) + 1,
    };

    await putEntity('workouts', finalized, true);
    persistSession(null);
    setLastFinishedWorkout(finalized);
    await refreshFromDB();

    if (finalized.prCount > 0) {
      notify(`Workout saved with ${finalized.prCount} new Personal Record${finalized.prCount > 1 ? 's' : ''}!`, 'pr');
    } else {
      notify(`Saved "${finalized.name}"${!isOnline ? ' (queued for cloud sync)' : ''}`, 'success');
    }
    return finalized;
  }, [activeSession, isOnline, notify, persistSession, refreshFromDB, workouts]);

  const discardActiveWorkout = useCallback(async () => {
    persistSession(null);
    notify('Discarded active workout.', 'info');
  }, [notify, persistSession]);

  const saveHistoricalWorkout = useCallback(
    async (workout: Workout) => {
      const totals = calculateWorkoutTotals(workout);
      const updated: Workout = {
        ...workout,
        ...totals,
        updatedAt: new Date().toISOString(),
        syncStatus: 'pending',
        version: workout.version + 1,
      };
      await putEntity('workouts', updated, true);
      await refreshFromDB();
      notify(`Updated "${updated.name}"`, 'success');
    },
    [notify, refreshFromDB]
  );

  const deleteWorkout = useCallback(
    async (id: string) => {
      const w = workouts.find((x) => x.id === id);
      if (!w) return;
      await putEntity(
        'workouts',
        { ...w, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), syncStatus: 'pending', version: w.version + 1 },
        true
      );
      await refreshFromDB();
      notify(`Deleted "${w.name}"`, 'info');
    },
    [notify, refreshFromDB, workouts]
  );

  // Measurements & Photos
  const saveMeasurement: AppContextValue['saveMeasurement'] = useCallback(
    async (input) => {
      const record: BodyMeasurement = {
        ...input,
        id: input.id || generateId('bm'),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
        syncStatus: 'pending',
        version: (input.version ?? 0) + 1,
      };
      await putEntity('measurements', record, true);
      await refreshFromDB();
      notify('Logged body measurements.', 'success');
    },
    [notify, refreshFromDB]
  );

  const deleteMeasurement = useCallback(
    async (id: string) => {
      const m = measurements.find((x) => x.id === id);
      if (!m) return;
      await putEntity(
        'measurements',
        { ...m, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), syncStatus: 'pending', version: m.version + 1 },
        true
      );
      await refreshFromDB();
      notify('Deleted measurement entry.', 'info');
    },
    [measurements, notify, refreshFromDB]
  );

  const savePhoto: AppContextValue['savePhoto'] = useCallback(
    async (input) => {
      const record: ProgressPhoto = {
        ...input,
        id: input.id || generateId('photo'),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
        syncStatus: 'pending',
        version: (input.version ?? 0) + 1,
      };
      await putEntity('photos', record, true);
      await refreshFromDB();
      notify(`${input.id ? 'Updated' : 'Saved'} progress photo offline.`, 'success');
    },
    [notify, refreshFromDB]
  );

  const deletePhoto = useCallback(
    async (id: string) => {
      const p = photos.find((x) => x.id === id);
      if (!p) return;
      await putEntity(
        'photos',
        { ...p, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), syncStatus: 'pending', version: p.version + 1 },
        true
      );
      await refreshFromDB();
      notify('Deleted progress photo.', 'info');
    },
    [notify, photos, refreshFromDB]
  );

  const loadSamplePhotos = useCallback(async () => {
    const sample = await createSamplePhotos();
    for (const p of sample) {
      await putEntity('photos', p, true);
    }
    await refreshFromDB();
    notify('Loaded sample comparison check-in photos.', 'success');
  }, [notify, refreshFromDB]);

  // Import / Reset
  const importBackup = useCallback(
    async (parsed: ParsedBackup, mode: 'merge' | 'replace') => {
      if (mode === 'replace') {
        await clearAllStores();
      }
      const ts = new Date().toISOString();
      for (const e of parsed.exercises) await putEntity('exercises', { ...e, syncStatus: 'pending', updatedAt: e.updatedAt || ts }, true);
      for (const t of parsed.templates) await putEntity('templates', { ...t, syncStatus: 'pending', updatedAt: t.updatedAt || ts }, true);
      for (const w of parsed.workouts) await putEntity('workouts', { ...w, syncStatus: 'pending', updatedAt: w.updatedAt || ts }, true);
      for (const m of parsed.measurements) await putEntity('measurements', { ...m, syncStatus: 'pending', updatedAt: m.updatedAt || ts }, true);
      for (const p of parsed.photos) await putEntity('photos', { ...p, syncStatus: 'pending', updatedAt: p.updatedAt || ts }, true);
      await appendSyncLog(
        'success',
        `Imported backup (${mode}): ${parsed.workouts.length} workouts, ${parsed.exercises.length} exercises, ${parsed.photos.length} photos.`
      );
      await refreshFromDB();
      notify(`Imported ${parsed.workouts.length} workouts successfully!`, 'success');
    },
    [notify, refreshFromDB]
  );

  const resetDemoData = useCallback(async () => {
    await clearAllStores();
    await seedInitialData();
    await saveSettings({ ...settings, seededDemoData: true, lastSyncedAt: null });
    await refreshFromDB();
    notify('Restored fresh 6-week sample training dataset.', 'success');
  }, [notify, refreshFromDB, seedInitialData, settings]);

  const clearAllUserData = useCallback(async () => {
    await clearAllStores();
    for (const ex of DEFAULT_EXERCISES) {
      await putEntity('exercises', ex, false);
    }
    await saveSettings({ ...settings, seededDemoData: true, lastSyncedAt: null });
    await appendSyncLog('info', 'Cleared all user workouts, photos, and measurements.');
    await refreshFromDB();
    notify('Cleared workouts, templates, photos, and measurements.', 'info');
  }, [notify, refreshFromDB, settings]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      view,
      setView,
      exercises,
      workouts,
      templates,
      measurements,
      photos,
      syncQueue,
      syncLogs,
      settings,
      activeSession,
      lastFinishedWorkout,
      clearLastFinishedWorkout: () => setLastFinishedWorkout(null),
      isOnline,
      browserOnline,
      isSyncing,
      isCloudConfigured,
      cloudUser,
      pendingCount,
      lastSyncError,
      triggerSync,
      signInCloud,
      signUpCloud,
      signOutCloud,
      toasts,
      notify,
      dismissToast,
      updateSettings,
      saveExercise,
      deleteExercise,
      saveTemplate,
      deleteTemplate,
      duplicateTemplate,
      startEmptyWorkout,
      startWorkoutFromTemplate,
      repeatWorkout,
      updateActiveWorkout,
      finishActiveWorkout,
      discardActiveWorkout,
      saveHistoricalWorkout,
      deleteWorkout,
      startRestTimer,
      adjustRestTimer,
      skipRestTimer,
      saveMeasurement,
      deleteMeasurement,
      savePhoto,
      deletePhoto,
      loadSamplePhotos,
      importBackup,
      resetDemoData,
      clearAllUserData,
      refreshFromDB,
    }),
    [
      ready,
      view,
      exercises,
      workouts,
      templates,
      measurements,
      photos,
      syncQueue,
      syncLogs,
      settings,
      activeSession,
      lastFinishedWorkout,
      isOnline,
      browserOnline,
      isSyncing,
      isCloudConfigured,
      cloudUser,
      pendingCount,
      lastSyncError,
      triggerSync,
      signInCloud,
      signUpCloud,
      signOutCloud,
      toasts,
      notify,
      dismissToast,
      updateSettings,
      saveExercise,
      deleteExercise,
      saveTemplate,
      deleteTemplate,
      duplicateTemplate,
      startEmptyWorkout,
      startWorkoutFromTemplate,
      repeatWorkout,
      updateActiveWorkout,
      finishActiveWorkout,
      discardActiveWorkout,
      saveHistoricalWorkout,
      deleteWorkout,
      startRestTimer,
      adjustRestTimer,
      skipRestTimer,
      saveMeasurement,
      deleteMeasurement,
      savePhoto,
      deletePhoto,
      loadSamplePhotos,
      importBackup,
      resetDemoData,
      clearAllUserData,
      refreshFromDB,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
