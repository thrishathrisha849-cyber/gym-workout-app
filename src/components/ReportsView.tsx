import {
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Printer,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getActiveWorkouts, getExerciseBests, getMuscleGroupDistribution } from '../lib/analytics';
import {
  computeStrengthGainRows,
  exportFullBackupJSON,
  exportMeasurementsCSV,
  exportWorkoutsCSV,
  generateWorkoutReportPDF,
  parseBackupJSON,
  type ParsedBackup,
  type ReportOptions,
} from '../lib/reports';
import {
  formatDuration,
  formatFullDate,
  formatVolume,
  formatWeight,
  toIsoDate,
} from '../lib/units';
import { Modal } from './ui/Modal';

export function ReportsView() {
  const {
    exercises,
    workouts,
    templates,
    measurements,
    photos,
    settings,
    importBackup,
    notify,
  } = useApp();
  const unit = settings.weightUnit;

  const defaultStart = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 45);
    return toIsoDate(d);
  }, []);

  const [options, setOptions] = useState<ReportOptions>({
    title: 'Strength & Hypertrophy Block Report',
    startDate: defaultStart,
    endDate: toIsoDate(),
    includeSummary: true,
    includeStrengthGains: true,
    includePRs: true,
    includeMuscles: true,
    includeMeasurements: true,
    includeWorkouts: true,
  });
  const [includePhotosInBackup, setIncludePhotosInBackup] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<ParsedBackup | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const filteredWorkouts = useMemo(() => {
    const startMs = new Date(`${options.startDate}T00:00:00`).getTime();
    const endMs = new Date(`${options.endDate}T23:59:59`).getTime();
    return getActiveWorkouts(workouts).filter((w) => {
      const t = new Date(w.startedAt).getTime();
      return t >= startMs && t <= endMs;
    });
  }, [options.endDate, options.startDate, workouts]);

  const filteredMeasurements = useMemo(
    () =>
      measurements.filter(
        (m) => m.date >= options.startDate && m.date <= options.endDate
      ),
    [measurements, options.endDate, options.startDate]
  );

  const gainRows = useMemo(
    () => computeStrengthGainRows(filteredWorkouts, exercises),
    [exercises, filteredWorkouts]
  );
  const muscleDist = useMemo(
    () => getMuscleGroupDistribution(filteredWorkouts, exercises),
    [exercises, filteredWorkouts]
  );
  const bests = useMemo(
    () => Array.from(getExerciseBests(filteredWorkouts).values()).sort((a, b) => b.e1rm - a.e1rm),
    [filteredWorkouts]
  );
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const totalVolumeKg = filteredWorkouts.reduce((a, w) => a + w.totalVolumeKg, 0);
  const totalSets = filteredWorkouts.reduce((a, w) => a + w.totalSets, 0);
  const totalPRs = filteredWorkouts.reduce((a, w) => a + w.prCount, 0);
  const totalDuration = filteredWorkouts.reduce((a, w) => a + w.durationSec, 0);

  const setPresetRange = (days: number | 'all') => {
    const end = toIsoDate();
    if (days === 'all') {
      const all = getActiveWorkouts(workouts);
      const oldest = all.length ? toIsoDate(new Date(all[all.length - 1].startedAt)) : end;
      setOptions((o) => ({ ...o, startDate: oldest, endDate: end }));
    } else {
      const s = new Date();
      s.setDate(s.getDate() - days);
      setOptions((o) => ({ ...o, startDate: toIsoDate(s), endDate: end }));
    }
  };

  const handleDownloadPDF = () => {
    generateWorkoutReportPDF({
      options,
      workouts: filteredWorkouts,
      exercises,
      measurements: filteredMeasurements,
      athleteName: settings.athleteName,
      unit,
    });
    notify('PDF workout report downloaded!', 'success');
  };

  const handleExportJSON = async () => {
    setExporting(true);
    try {
      await exportFullBackupJSON({
        exercises,
        workouts,
        templates,
        measurements,
        photos,
        settings,
        includePhotos: includePhotosInBackup,
      });
      notify('Full JSON backup exported.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = await parseBackupJSON(file);
      setPendingImport(parsed);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid backup file', 'error');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Reports & Data Exports
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Generate print-ready PDF performance reports, spreadsheet CSVs, or full offline JSON backups.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
          >
            <Download className="h-4 w-4" /> Download PDF Report
          </button>
        </div>
      </div>

      {/* Quick Export Cards */}
      <div className="no-print grid gap-3.5 md:grid-cols-3">
        <div className="card-surface flex flex-col justify-between rounded-2xl p-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <FileSpreadsheet className="h-4 w-4 text-[var(--success)]" /> CSV Spreadsheets
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Open in Excel, Google Sheets, or Python for custom training analysis.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                exportWorkoutsCSV(filteredWorkouts, exercises, unit);
                notify('Exported workouts CSV.', 'success');
              }}
              className="btn-secondary flex-1 rounded-xl px-3 py-2 text-xs"
            >
              Workouts CSV
            </button>
            <button
              type="button"
              onClick={() => {
                exportMeasurementsCSV(filteredMeasurements, unit);
                notify('Exported body metrics CSV.', 'success');
              }}
              className="btn-secondary flex-1 rounded-xl px-3 py-2 text-xs"
            >
              Metrics CSV
            </button>
          </div>
        </div>

        <div className="card-surface flex flex-col justify-between rounded-2xl p-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <FileJson className="h-4 w-4 text-[var(--info)]" /> Full JSON Backup
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Portable offline backup of exercises, routines, workouts, and metrics.
            </p>
            <label className="mt-2.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={includePhotosInBackup}
                onChange={(e) => setIncludePhotosInBackup(e.target.checked)}
                className="rounded accent-[var(--accent)]"
              />
              Embed progress photos (base64)
            </label>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportJSON}
            className="btn-secondary mt-3 w-full rounded-xl px-3 py-2 text-xs"
          >
            {exporting ? 'Packaging backup…' : 'Export JSON Backup'}
          </button>
        </div>

        <div className="card-surface flex flex-col justify-between rounded-2xl p-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Upload className="h-4 w-4 text-[var(--accent)]" /> Restore Backup
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Merge or replace local IndexedDB data from a previous IronLog JSON file.
            </p>
          </div>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="btn-secondary mt-4 w-full rounded-xl px-3 py-2 text-xs"
          >
            Choose JSON File
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => handleImportFile(e.target.files?.[0])}
          />
        </div>
      </div>

      {/* Report Configuration */}
      <div className="no-print card-surface space-y-4 rounded-2xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <FileText className="h-4 w-4 text-[var(--accent)]" />
          Customize Report Scope & Sections
        </div>
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Report Title
            </label>
            <input
              type="text"
              value={options.title}
              onChange={(e) => setOptions({ ...options, title: e.target.value })}
              className="input-field w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              From
            </label>
            <input
              type="date"
              value={options.startDate}
              onChange={(e) => setOptions({ ...options, startDate: e.target.value })}
              className="input-field w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              To
            </label>
            <input
              type="date"
              value={options.endDate}
              onChange={(e) => setOptions({ ...options, endDate: e.target.value })}
              className="input-field w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Last 7d', days: 7 },
              { label: 'Last 30d', days: 30 },
              { label: 'Last 90d', days: 90 },
              { label: 'All Time', days: 'all' as const },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setPresetRange(p.days)}
                className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)]"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            {[
              ['includeSummary', 'Summary KPIs'],
              ['includeStrengthGains', 'Strength Gains'],
              ['includePRs', 'PR Table'],
              ['includeMuscles', 'Muscle Split'],
              ['includeMeasurements', 'Body Metrics'],
              ['includeWorkouts', 'Session Log'],
            ].map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={options[key as keyof ReportOptions] as boolean}
                  onChange={(e) =>
                    setOptions({ ...options, [key]: e.target.checked })
                  }
                  className="accent-[var(--accent)]"
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Live Print-Ready Preview Sheet */}
      <div className="print-report card-surface mx-auto max-w-4xl space-y-6 rounded-2xl p-6 sm:p-8">
        <div className="border-b-2 border-[var(--accent)] pb-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">
            IronLog • Strength Performance Report
          </p>
          <h2 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">{options.title}</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Athlete: <strong>{settings.athleteName}</strong> • Period:{' '}
            {formatFullDate(options.startDate)} – {formatFullDate(options.endDate)} • Units:{' '}
            {unit.toUpperCase()}
          </p>
        </div>

        {options.includeSummary && (
          <div className="print-break-inside-avoid grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ['Workouts', String(filteredWorkouts.length)],
              ['Total Volume', formatVolume(totalVolumeKg, unit)],
              ['Working Sets', String(totalSets)],
              ['PRs Hit', String(totalPRs)],
              ['Time', formatDuration(totalDuration)],
            ].map(([lbl, val]) => (
              <div key={lbl} className="rounded-xl border bg-[var(--bg-elevated)]/50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {lbl}
                </p>
                <p className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
                  {val}
                </p>
              </div>
            ))}
          </div>
        )}

        {options.includeStrengthGains && gainRows.length > 0 && (
          <div className="print-break-inside-avoid space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
              Strength Progression (Est. 1RM)
            </h3>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-[var(--bg-elevated)]/60 uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Exercise</th>
                    <th className="px-3 py-2">Sessions</th>
                    <th className="px-3 py-2">Start e1RM</th>
                    <th className="px-3 py-2">Latest e1RM</th>
                    <th className="px-3 py-2">Gain</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {gainRows.slice(0, 12).map((g) => (
                    <tr key={g.exerciseId}>
                      <td className="px-3 py-2 font-medium text-[var(--text-primary)]">{g.name}</td>
                      <td className="font-mono-num px-3 py-2">{g.sessions}</td>
                      <td className="font-mono-num px-3 py-2">{formatWeight(g.startE1rmKg, unit)}</td>
                      <td className="font-mono-num px-3 py-2 font-semibold">{formatWeight(g.endE1rmKg, unit)}</td>
                      <td className="font-mono-num px-3 py-2 font-semibold text-[var(--accent)]">
                        {g.deltaPct >= 0 ? '+' : ''}
                        {g.deltaPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {options.includePRs && bests.length > 0 && (
          <div className="print-break-inside-avoid space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
              Personal Records
            </h3>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-[var(--bg-elevated)]/60 uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Exercise</th>
                    <th className="px-3 py-2">Best e1RM</th>
                    <th className="px-3 py-2">Heaviest Set</th>
                    <th className="px-3 py-2">Best Set Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {bests.slice(0, 10).map((b) => (
                    <tr key={b.exerciseId}>
                      <td className="px-3 py-2 font-medium">{exMap.get(b.exerciseId)?.name ?? b.exerciseId}</td>
                      <td className="font-mono-num px-3 py-2 font-bold">{formatWeight(b.e1rm, unit)}</td>
                      <td className="font-mono-num px-3 py-2">
                        {formatWeight(b.maxWeight, unit)} × {b.maxWeightReps}
                      </td>
                      <td className="font-mono-num px-3 py-2">
                        {formatWeight(b.maxSetWeight, unit)} × {b.maxSetReps}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {options.includeMuscles && muscleDist.length > 0 && (
          <div className="print-break-inside-avoid space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
              Muscle Group Breakdown
            </h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {muscleDist.map((m) => (
                <div key={m.muscle} className="rounded-lg border px-3 py-2 text-xs">
                  <div className="flex items-center justify-between font-semibold">
                    <span>{m.muscle}</span>
                    <span className="font-mono-num text-[var(--accent)]">{m.percentage}%</span>
                  </div>
                  <p className="font-mono-num mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {m.sets} sets • {formatVolume(m.volumeKg, unit)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {options.includeMeasurements && filteredMeasurements.length > 0 && (
          <div className="print-break-inside-avoid space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
              Body Metrics
            </h3>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-[var(--bg-elevated)]/60 uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Weight ({unit})</th>
                    <th className="px-3 py-2">BF %</th>
                    <th className="px-3 py-2">Chest</th>
                    <th className="px-3 py-2">Waist</th>
                    <th className="px-3 py-2">Arms</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredMeasurements.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2 font-medium">{m.date}</td>
                      <td className="font-mono-num px-3 py-2">
                        {m.bodyweightKg != null ? formatWeight(m.bodyweightKg, unit, false) : '—'}
                      </td>
                      <td className="font-mono-num px-3 py-2">{m.bodyFatPct != null ? `${m.bodyFatPct}%` : '—'}</td>
                      <td className="font-mono-num px-3 py-2">{m.chestCm ?? '—'}</td>
                      <td className="font-mono-num px-3 py-2">{m.waistCm ?? '—'}</td>
                      <td className="font-mono-num px-3 py-2">{m.armsCm ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {options.includeWorkouts && filteredWorkouts.length > 0 && (
          <div className="print-break-inside-avoid space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
              Session Log ({filteredWorkouts.length})
            </h3>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-[var(--bg-elevated)]/60 uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Workout</th>
                    <th className="px-3 py-2">Duration</th>
                    <th className="px-3 py-2">Sets</th>
                    <th className="px-3 py-2">Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredWorkouts.map((w) => (
                    <tr key={w.id}>
                      <td className="px-3 py-2">{toIsoDate(new Date(w.startedAt))}</td>
                      <td className="px-3 py-2 font-medium">{w.name}</td>
                      <td className="font-mono-num px-3 py-2">{formatDuration(w.durationSec)}</td>
                      <td className="font-mono-num px-3 py-2">{w.totalSets}</td>
                      <td className="font-mono-num px-3 py-2">{formatVolume(w.totalVolumeKg, unit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Import Confirmation Modal */}
      <Modal
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        size="sm"
        title="Restore JSON Backup"
        subtitle="Preview what will be imported into IndexedDB."
        footer={
          pendingImport && (
            <>
              <button
                type="button"
                onClick={async () => {
                  await importBackup(pendingImport, 'replace');
                  setPendingImport(null);
                }}
                className="rounded-xl border border-[var(--danger)]/40 px-3 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              >
                Replace All
              </button>
              <button
                type="button"
                onClick={async () => {
                  await importBackup(pendingImport, 'merge');
                  setPendingImport(null);
                }}
                className="btn-primary rounded-xl px-4 py-2 text-xs"
              >
                Merge with Existing
              </button>
            </>
          )
        }
      >
        {pendingImport && (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-2">
              <span>Exercises</span>
              <strong className="font-mono-num">{pendingImport.exercises.length}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-2">
              <span>Workouts</span>
              <strong className="font-mono-num">{pendingImport.workouts.length}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-2">
              <span>Templates</span>
              <strong className="font-mono-num">{pendingImport.templates.length}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-2">
              <span>Body Measurements</span>
              <strong className="font-mono-num">{pendingImport.measurements.length}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-2">
              <span>Progress Photos</span>
              <strong className="font-mono-num">{pendingImport.photos.length}</strong>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
