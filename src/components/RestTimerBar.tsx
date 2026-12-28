import { Minus, Plus, SkipForward, Timer, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatTimer } from '../lib/units';

export function RestTimerBar() {
  const {
    activeSession,
    adjustRestTimer,
    skipRestTimer,
    settings,
    updateSettings,
  } = useApp();
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    const endAt = activeSession?.restTimerEndAt;
    if (!endAt) {
      setRemaining(0);
      return;
    }
    const tick = () => {
      setRemaining(Math.max(0, (endAt - Date.now()) / 1000));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [activeSession?.restTimerEndAt]);

  if (!activeSession?.restTimerEndAt || remaining <= 0) return null;

  const total = Math.max(1, activeSession.restTimerTotalSec || 60);
  const progress = Math.min(100, Math.max(0, (remaining / total) * 100));

  return (
    <div className="no-print fixed right-4 bottom-20 left-4 z-40 mx-auto max-w-md overflow-hidden rounded-2xl border border-[var(--accent)]/40 bg-[var(--bg-surface)]/95 shadow-2xl backdrop-blur-md lg:bottom-6 lg:left-auto lg:right-6 lg:w-96">
      <div className="h-1 w-full bg-[var(--bg-elevated)]">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-200 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Timer className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-mono-num text-2xl leading-none font-bold text-[var(--text-primary)]">
              {formatTimer(remaining)}
            </div>
            <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
              Rest • {activeSession.restTimerExerciseName || 'Next set'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateSettings({ restTimerSound: !settings.restTimerSound })}
            className="rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            title={settings.restTimerSound ? 'Mute timer chime' : 'Unmute timer chime'}
          >
            {settings.restTimerSound ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => adjustRestTimer(-15)}
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
            title="Subtract 15 seconds"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => adjustRestTimer(15)}
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
            title="Add 15 seconds"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={skipRestTimer}
            className="btn-primary ml-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs"
            title="Skip rest timer"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
