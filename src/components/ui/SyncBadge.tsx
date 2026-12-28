import { Cloud, CloudOff, HardDrive, Loader2, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function SyncBadge({ compact = false, onClick }: { compact?: boolean; onClick?: () => void }) {
  const { isOnline, isSyncing, cloudUser, isCloudConfigured, pendingCount, lastSyncError } = useApp();

  let icon = <HardDrive className="h-3.5 w-3.5" />;
  let label = 'Local Only';
  let classes =
    'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]';

  if (isSyncing) {
    icon = <Loader2 className="h-3.5 w-3.5 animate-spin" />;
    label = 'Syncing…';
    classes = 'border-[var(--info)]/30 bg-[var(--info-soft)] text-[var(--info)]';
  } else if (!isOnline) {
    icon = <CloudOff className="h-3.5 w-3.5" />;
    label = pendingCount > 0 ? `Offline • ${pendingCount}` : 'Offline';
    classes = 'border-[var(--warn)]/35 bg-[var(--warn-soft)] text-[var(--warn)]';
  } else if (lastSyncError && isCloudConfigured && cloudUser) {
    icon = <AlertCircle className="h-3.5 w-3.5" />;
    label = 'Sync Error';
    classes = 'border-[var(--danger)]/35 bg-[var(--danger-soft)] text-[var(--danger)]';
  } else if (isCloudConfigured && cloudUser) {
    if (pendingCount > 0) {
      icon = <Cloud className="h-3.5 w-3.5" />;
      label = `${pendingCount} pending`;
      classes = 'border-[var(--info)]/35 bg-[var(--info-soft)] text-[var(--info)]';
    } else {
      icon = <Cloud className="h-3.5 w-3.5" />;
      label = 'Cloud Synced';
      classes = 'border-[var(--success)]/35 bg-[var(--success-soft)] text-[var(--success)]';
    }
  } else if (pendingCount > 0) {
    icon = <HardDrive className="h-3.5 w-3.5" />;
    label = compact ? `${pendingCount} local` : `Local • ${pendingCount} queued`;
    classes = 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]';
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition hover:opacity-90 ${classes}`}
      title="View sync status & offline queue"
    >
      {icon}
      <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
    </button>
  );
}
