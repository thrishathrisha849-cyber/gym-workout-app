import { AlertCircle, CheckCircle2, Info, Trophy, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="no-print pointer-events-none fixed top-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((t) => {
        let icon = <Info className="h-4 w-4 text-[var(--info)]" />;
        let border = 'border-[var(--border-strong)]';
        if (t.type === 'success') {
          icon = <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />;
          border = 'border-[var(--success)]/35';
        } else if (t.type === 'warning') {
          icon = <AlertCircle className="h-4 w-4 text-[var(--warn)]" />;
          border = 'border-[var(--warn)]/35';
        } else if (t.type === 'error') {
          icon = <AlertCircle className="h-4 w-4 text-[var(--danger)]" />;
          border = 'border-[var(--danger)]/35';
        } else if (t.type === 'pr') {
          icon = <Trophy className="h-4 w-4 text-[var(--accent)]" />;
          border = 'border-[var(--accent)]/50';
        }

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border bg-[var(--bg-surface)]/95 px-3.5 py-2.5 text-sm shadow-xl backdrop-blur-md ${border}`}
          >
            <span className="shrink-0">{icon}</span>
            <p className="flex-1 font-medium text-[var(--text-primary)]">{t.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
