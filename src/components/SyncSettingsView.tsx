import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Database,
  HardDrive,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { estimateStorageUsage } from '../lib/db';
import { formatRelativeTime } from '../lib/units';
import schemaSql from '../../supabase/schema.sql?raw';
import { Modal } from './ui/Modal';

export function SyncSettingsView() {
  const {
    settings,
    updateSettings,
    isOnline,
    browserOnline,
    isSyncing,
    isCloudConfigured,
    cloudUser,
    syncQueue,
    syncLogs,
    pendingCount,
    triggerSync,
    signInCloud,
    signUpCloud,
    signOutCloud,
    resetDemoData,
    clearAllUserData,
    notify,
  } = useApp();

  const [storage, setStorage] = useState<{ usedMB: number; quotaMB: number | null }>({
    usedMB: 0,
    quotaMB: null,
  });
  const [sbUrl, setSbUrl] = useState(settings.supabaseUrl || '');
  const [sbKey, setSbKey] = useState(settings.supabaseKey || '');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [sqlOpen, setSqlOpen] = useState(false);

  useEffect(() => {
    estimateStorageUsage().then(setStorage);
  }, [syncQueue.length]);

  const handleSaveSupabaseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      supabaseUrl: sbUrl.trim(),
      supabaseKey: sbKey.trim(),
    });
    notify('Saved Supabase connection settings locally.', 'success');
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthFeedback(null);
    const res =
      authMode === 'signin'
        ? await signInCloud(email.trim(), password)
        : await signUpCloud(email.trim(), password);
    setAuthLoading(false);
    if (res.error) setAuthFeedback(res.error);
    else if ('message' in res && typeof res.message === 'string') setAuthFeedback(res.message);
    else {
      setEmail('');
      setPassword('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Cloud Sync & Settings
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Offline-first IndexedDB storage with optional Supabase cloud synchronization, dark mode, and preferences.
          </p>
        </div>
        <button
          type="button"
          onClick={() => triggerSync()}
          disabled={isSyncing || !isOnline || !isCloudConfigured || !cloudUser}
          className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
        >
          {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {isSyncing ? 'Syncing…' : 'Sync Now'}
        </button>
      </div>

      {/* Offline & Sync Status Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card-surface rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Network Status
            </span>
            {isOnline ? (
              <Wifi className="h-4 w-4 text-[var(--success)]" />
            ) : (
              <WifiOff className="h-4 w-4 text-[var(--warn)]" />
            )}
          </div>
          <p className="mt-2 text-lg font-bold text-[var(--text-primary)]">
            {isOnline ? 'Online' : settings.simulatedOffline ? 'Offline (Simulated)' : 'Offline'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Browser reports: {browserOnline ? 'Connected' : 'Disconnected'}
          </p>
          <label className="mt-3 flex cursor-pointer items-center justify-between rounded-xl border bg-[var(--bg-elevated)]/60 px-3 py-2 text-xs">
            <span className="font-medium text-[var(--text-primary)]">Simulate Offline Mode</span>
            <input
              type="checkbox"
              checked={settings.simulatedOffline}
              onChange={(e) => {
                updateSettings({ simulatedOffline: e.target.checked });
                notify(
                  e.target.checked
                    ? 'Offline mode active — edits will queue in IndexedDB.'
                    : 'Back online! Pending changes can now sync.',
                  e.target.checked ? 'warning' : 'success'
                );
              }}
              className="accent-[var(--warn)]"
            />
          </label>
        </div>

        <div className="card-surface rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Sync Queue (Outbox)
            </span>
            <Database className="h-4 w-4 text-[var(--info)]" />
          </div>
          <p className="font-mono-num mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {pendingCount} pending
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Last synced: {formatRelativeTime(settings.lastSyncedAt)}
          </p>
          <p className="mt-3 text-[11px] text-[var(--text-muted)]">
            Every mutation saves locally first, then pushes deltas in order with last-write-wins conflict handling.
          </p>
        </div>

        <div className="card-surface rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Offline Storage
            </span>
            <HardDrive className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="font-mono-num mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {storage.usedMB.toFixed(2)} MB
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {storage.quotaMB
              ? `IndexedDB quota: ${(storage.quotaMB / 1024).toFixed(1)} GB available`
              : 'IndexedDB active for offline workouts & photos'}
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-[var(--success)]">
            <ShieldCheck className="h-3.5 w-3.5" /> App shell cached via Service Worker
          </p>
        </div>
      </div>

      {/* Supabase Cloud Sync Setup */}
      <div className="card-surface space-y-5 rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                cloudUser
                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              {cloudUser ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Supabase Cloud Sync
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {cloudUser
                  ? `Signed in as ${cloudUser.email} • Multi-device Postgres + Storage sync active`
                  : 'Optional: Connect your own Supabase project for encrypted multi-device sync & photo backup.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSqlOpen(true)}
            className="btn-secondary rounded-xl px-3 py-1.5 text-xs"
          >
            View SQL Schema
          </button>
        </div>

        <form onSubmit={handleSaveSupabaseConfig} className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Supabase Project URL
            </label>
            <input
              type="url"
              value={sbUrl}
              onChange={(e) => setSbUrl(e.target.value)}
              placeholder="https://your-project.supabase.co"
              className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Publishable / Anon Key
            </label>
            <input
              type="password"
              value={sbKey}
              onChange={(e) => setSbKey(e.target.value)}
              placeholder="sb_publishable_... (never use service_role key)"
              className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-2">
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={settings.autoSyncOnOnline}
                onChange={(e) => updateSettings({ autoSyncOnOnline: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              Auto-sync queued changes when reconnecting online
            </label>
            <button type="submit" className="btn-secondary rounded-xl px-4 py-2 text-xs">
              Save Connection
            </button>
          </div>
        </form>

        {isCloudConfigured && (
          <div className="border-t pt-4">
            {cloudUser ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--success)]/30 bg-[var(--success-soft)]/50 px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                  <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                  Connected as <strong>{cloudUser.email}</strong>
                </div>
                <button
                  type="button"
                  onClick={signOutCloud}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>
            ) : (
              <form onSubmit={handleAuth} className="space-y-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      authMode === 'signin'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      authMode === 'signup'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input-field rounded-xl px-3 py-2 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (6+ chars)"
                    className="input-field rounded-xl px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="btn-primary rounded-xl px-4 py-2 text-sm"
                  >
                    {authLoading
                      ? 'Please wait…'
                      : authMode === 'signin'
                      ? 'Sign In & Sync'
                      : 'Sign Up'}
                  </button>
                </div>
                {authFeedback && (
                  <p className="text-xs font-medium text-[var(--warn)]">{authFeedback}</p>
                )}
              </form>
            )}
          </div>
        )}
      </div>

      {/* Sync Queue & Activity Log */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card-surface overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Pending Outbox Queue ({syncQueue.length})
            </h2>
            <span className="text-[11px] text-[var(--text-muted)]">IndexedDB</span>
          </div>
          <div className="max-h-64 divide-y overflow-y-auto">
            {syncQueue.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
                All local changes are clean (no pending mutations queued).
              </p>
            ) : (
              syncQueue.slice(0, 30).map((item) => (
                <div key={item.id} className="flex items-center justify-between px-5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold uppercase text-[var(--accent)]">
                      {item.operation}
                    </span>{' '}
                    <span className="font-medium text-[var(--text-primary)]">{item.entityType}</span>{' '}
                    <span className="font-mono-num text-[var(--text-muted)]">/{item.entityId}</span>
                    {item.lastError && (
                      <p className="mt-0.5 truncate text-[11px] text-[var(--danger)]">{item.lastError}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                    {formatRelativeTime(item.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card-surface overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Sync Activity Log</h2>
            <span className="text-[11px] text-[var(--text-muted)]">Latest {syncLogs.length}</span>
          </div>
          <div className="max-h-64 divide-y overflow-y-auto">
            {syncLogs.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
                No sync events recorded yet.
              </p>
            ) : (
              syncLogs.slice(0, 30).map((log) => (
                <div key={log.id} className="px-5 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-medium ${
                        log.level === 'error'
                          ? 'text-[var(--danger)]'
                          : log.level === 'warning'
                          ? 'text-[var(--warn)]'
                          : log.level === 'success'
                          ? 'text-[var(--success)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {log.message}
                    </span>
                    <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                      {formatRelativeTime(log.timestamp)}
                    </span>
                  </div>
                  {log.details && (
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{log.details}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* App Preferences */}
      <div className="card-surface space-y-5 rounded-2xl p-5">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Training & Appearance Preferences
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Athlete Name
            </label>
            <input
              type="text"
              value={settings.athleteName}
              onChange={(e) => updateSettings({ athleteName: e.target.value })}
              className="input-field w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Weight Unit
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-xl border bg-[var(--bg-elevated)] p-1">
              {(['kg', 'lb'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => updateSettings({ weightUnit: u })}
                  className={`rounded-lg py-1.5 text-xs font-semibold uppercase transition ${
                    settings.weightUnit === u
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {u === 'kg' ? 'Kilograms (kg)' : 'Pounds (lb)'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Theme
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-xl border bg-[var(--bg-elevated)] p-1">
              {[
                { id: 'dark' as const, label: 'Dark', icon: Moon },
                { id: 'light' as const, label: 'Light', icon: Sun },
                { id: 'system' as const, label: 'Auto', icon: Monitor },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateSettings({ theme: id })}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    settings.theme === id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Weekly Workout Goal
            </label>
            <input
              type="number"
              min={1}
              max={14}
              value={settings.weeklyGoalWorkouts}
              onChange={(e) =>
                updateSettings({ weeklyGoalWorkouts: Math.max(1, Number(e.target.value) || 4) })
              }
              className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Default Rest Timer (sec)
            </label>
            <input
              type="number"
              min={15}
              max={300}
              step={15}
              value={settings.defaultRestSec}
              onChange={(e) =>
                updateSettings({ defaultRestSec: Math.max(15, Number(e.target.value) || 90) })
              }
              className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-col justify-center gap-2 pt-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={settings.autoStartRestTimer}
                onChange={(e) => updateSettings({ autoStartRestTimer: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              Auto-start rest timer on set complete
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={settings.restTimerSound}
                onChange={(e) => updateSettings({ restTimerSound: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              Play chime when rest timer finishes
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t pt-4">
          <button
            type="button"
            onClick={() => {
              if (confirm('Reset database to the fresh 6-week sample training dataset?')) {
                resetDemoData();
              }
            }}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restore Sample Data
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm('Clear all local workouts, routines, photos, and measurements? The default exercise library will be kept.')) {
                clearAllUserData();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--danger)]/40 px-3.5 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear User Data
          </button>
        </div>
      </div>

      {/* SQL Schema Modal */}
      <Modal
        open={sqlOpen}
        onClose={() => setSqlOpen(false)}
        size="xl"
        title="Supabase Postgres & Storage Schema"
        subtitle="Run this SQL in your Supabase Dashboard SQL Editor to enable RLS-protected cloud sync."
        footer={
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(schemaSql);
              notify('Copied supabase/schema.sql to clipboard!', 'success');
            }}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
          >
            <Copy className="h-4 w-4" /> Copy SQL Schema
          </button>
        }
      >
        <pre className="font-mono-num max-h-[60vh] overflow-auto rounded-xl border bg-[#09090b] p-4 text-[11px] leading-relaxed text-zinc-200">
          {schemaSql}
        </pre>
      </Modal>
    </div>
  );
}
