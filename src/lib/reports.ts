import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AppSettings,
  BodyMeasurement,
  Exercise,
  ProgressPhoto,
  WeightUnit,
  Workout,
  WorkoutTemplate,
} from '../types';
import { getExerciseBests, getMuscleGroupDistribution } from './analytics';
import { blobToDataUrl, dataUrlToBlob } from './images';
import {
  calculateE1RM,
  formatDuration,
  formatFullDate,
  formatVolume,
  formatWeight,
  kgToDisplay,
  roundWeight,
  toIsoDate,
} from './units';

export interface ReportOptions {
  title: string;
  startDate: string;
  endDate: string;
  includeSummary: boolean;
  includeStrengthGains: boolean;
  includePRs: boolean;
  includeMuscles: boolean;
  includeMeasurements: boolean;
  includeWorkouts: boolean;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(val: string | number | undefined | null): string {
  if (val === undefined || val === null) return '';
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function computeStrengthGainRows(
  workouts: Workout[],
  exercises: Exercise[]
): {
  exerciseId: string;
  name: string;
  muscle: string;
  sessions: number;
  startE1rmKg: number;
  endE1rmKg: number;
  deltaKg: number;
  deltaPct: number;
  bestWeightKg: number;
}[] {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const chronological = [...workouts]
    .filter((w) => !w.deletedAt && w.completedAt)
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());

  const perEx = new Map<string, { e1rms: number[]; maxW: number }>();

  for (const w of chronological) {
    for (const we of w.exercises) {
      const working = we.sets.filter((s) => s.completed && s.type !== 'warmup' && s.weightKg > 0 && s.reps > 0);
      if (!working.length) continue;
      let sessionBest = 0;
      let sessionMaxW = 0;
      for (const s of working) {
        const e = calculateE1RM(s.weightKg, s.reps);
        if (e > sessionBest) sessionBest = e;
        if (s.weightKg > sessionMaxW) sessionMaxW = s.weightKg;
      }
      const entry = perEx.get(we.exerciseId) ?? { e1rms: [], maxW: 0 };
      entry.e1rms.push(sessionBest);
      if (sessionMaxW > entry.maxW) entry.maxW = sessionMaxW;
      perEx.set(we.exerciseId, entry);
    }
  }

  return Array.from(perEx.entries())
    .map(([exerciseId, stats]) => {
      const start = stats.e1rms[0] || 0;
      const end = stats.e1rms[stats.e1rms.length - 1] || 0;
      const deltaKg = end - start;
      const deltaPct = start > 0 ? (deltaKg / start) * 100 : 0;
      const ex = exMap.get(exerciseId);
      return {
        exerciseId,
        name: ex?.name ?? exerciseId,
        muscle: ex?.primaryMuscle ?? 'Other',
        sessions: stats.e1rms.length,
        startE1rmKg: roundWeight(start, 1),
        endE1rmKg: roundWeight(end, 1),
        deltaKg: roundWeight(deltaKg, 1),
        deltaPct: roundWeight(deltaPct, 1),
        bestWeightKg: roundWeight(stats.maxW, 1),
      };
    })
    .sort((a, b) => b.sessions - a.sessions || b.deltaPct - a.deltaPct);
}

export function exportWorkoutsCSV(
  workouts: Workout[],
  exercises: Exercise[],
  unit: WeightUnit,
  filename = `ironlog-workouts-${toIsoDate()}.csv`
) {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const headers = [
    'Date',
    'Workout Name',
    'Duration (min)',
    'Exercise',
    'Primary Muscle',
    'Equipment',
    'Set #',
    'Set Type',
    `Weight (${unit})`,
    'Reps',
    'RPE',
    `Volume (${unit})`,
    `Est 1RM (${unit})`,
    'PR',
    'Notes',
  ];

  const rows: string[] = [headers.join(',')];

  const sorted = [...workouts]
    .filter((w) => !w.deletedAt && w.completedAt)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  for (const w of sorted) {
    const dateStr = toIsoDate(new Date(w.startedAt));
    const durMin = Math.round(w.durationSec / 60);
    for (const we of w.exercises) {
      const ex = exMap.get(we.exerciseId);
      for (const s of we.sets) {
        if (!s.completed) continue;
        const wDisp = roundWeight(kgToDisplay(s.weightKg, unit), 1);
        const volDisp = roundWeight(kgToDisplay(s.weightKg * s.reps, unit), 1);
        const e1rmDisp = roundWeight(kgToDisplay(calculateE1RM(s.weightKg, s.reps), unit), 1);
        rows.push(
          [
            dateStr,
            w.name,
            durMin,
            ex?.name ?? we.exerciseId,
            ex?.primaryMuscle ?? '',
            ex?.equipment ?? '',
            s.setNumber,
            s.type,
            wDisp,
            s.reps,
            s.rpe ?? '',
            volDisp,
            e1rmDisp,
            s.isPR ? 'YES' : '',
            we.notes || w.notes || '',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    }
  }

  downloadBlob(new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }), filename);
}

export function exportMeasurementsCSV(
  measurements: BodyMeasurement[],
  unit: WeightUnit,
  filename = `ironlog-measurements-${toIsoDate()}.csv`
) {
  const headers = [
    'Date',
    `Bodyweight (${unit})`,
    'Body Fat (%)',
    'Shoulders (cm)',
    'Chest (cm)',
    'Waist (cm)',
    'Hips (cm)',
    'Arms (cm)',
    'Thighs (cm)',
    'Calves (cm)',
    'Neck (cm)',
    'Notes',
  ];
  const rows = [headers.join(',')];
  const sorted = [...measurements]
    .filter((m) => !m.deletedAt)
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const m of sorted) {
    rows.push(
      [
        m.date,
        m.bodyweightKg != null ? roundWeight(kgToDisplay(m.bodyweightKg, unit), 1) : '',
        m.bodyFatPct ?? '',
        m.shouldersCm ?? '',
        m.chestCm ?? '',
        m.waistCm ?? '',
        m.hipsCm ?? '',
        m.armsCm ?? '',
        m.thighsCm ?? '',
        m.calvesCm ?? '',
        m.neckCm ?? '',
        m.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  downloadBlob(new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }), filename);
}

export async function exportFullBackupJSON(payload: {
  exercises: Exercise[];
  workouts: Workout[];
  templates: WorkoutTemplate[];
  measurements: BodyMeasurement[];
  photos: ProgressPhoto[];
  settings: AppSettings;
  includePhotos: boolean;
}) {
  const serializedPhotos = payload.includePhotos
    ? await Promise.all(
        payload.photos
          .filter((p) => !p.deletedAt)
          .map(async (p) => ({
            ...p,
            blob: undefined,
            thumbnailBlob: undefined,
            dataUrl: p.blob ? await blobToDataUrl(p.blob) : undefined,
          }))
      )
    : [];

  const backup = {
    app: 'IronLog',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
      exercises: payload.exercises.filter((e) => !e.deletedAt),
      workouts: payload.workouts.filter((w) => !w.deletedAt),
      templates: payload.templates.filter((t) => !t.deletedAt),
      measurements: payload.measurements.filter((m) => !m.deletedAt),
      photos: serializedPhotos,
      settings: {
        ...payload.settings,
        // Never export remote API keys unnecessarily inside plain backups
        supabaseKey: '',
      },
    },
  };

  downloadBlob(
    new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }),
    `ironlog-backup-${toIsoDate()}.json`
  );
}

export interface ParsedBackup {
  exercises: Exercise[];
  workouts: Workout[];
  templates: WorkoutTemplate[];
  measurements: BodyMeasurement[];
  photos: ProgressPhoto[];
}

export async function parseBackupJSON(file: File): Promise<ParsedBackup> {
  const text = await file.text();
  const json = JSON.parse(text);
  const data = json?.data ?? json;
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid backup format.');
  }

  const photos: ProgressPhoto[] = [];
  if (Array.isArray(data.photos)) {
    for (const p of data.photos) {
      let blob: Blob | undefined;
      if (p.dataUrl && typeof p.dataUrl === 'string') {
        blob = await dataUrlToBlob(p.dataUrl);
      }
      photos.push({
        ...p,
        blob,
        thumbnailBlob: blob,
        syncStatus: 'pending',
      });
    }
  }

  return {
    exercises: Array.isArray(data.exercises) ? data.exercises : [],
    workouts: Array.isArray(data.workouts) ? data.workouts : [],
    templates: Array.isArray(data.templates) ? data.templates : [],
    measurements: Array.isArray(data.measurements) ? data.measurements : [],
    photos,
  };
}

export function generateWorkoutReportPDF(args: {
  options: ReportOptions;
  workouts: Workout[];
  exercises: Exercise[];
  measurements: BodyMeasurement[];
  athleteName: string;
  unit: WeightUnit;
}) {
  const { options, workouts, exercises, measurements, athleteName, unit } = args;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 44;

  // Branded dark athletic header bar
  doc.setFillColor(9, 9, 11);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(163, 230, 53);
  doc.rect(0, 84, pageWidth, 4, 'F');

  doc.setTextColor(163, 230, 53);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('IRONLOG • STRENGTH PERFORMANCE REPORT', margin, 32);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text(options.title || 'Workout & Strength Report', margin, 58);

  doc.setTextColor(180, 180, 190);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Athlete: ${athleteName}   |   Period: ${formatFullDate(options.startDate)} – ${formatFullDate(options.endDate)}   |   Units: ${unit.toUpperCase()}`,
    margin,
    75
  );

  y = 112;

  const totalVolumeKg = workouts.reduce((a, w) => a + w.totalVolumeKg, 0);
  const totalSets = workouts.reduce((a, w) => a + w.totalSets, 0);
  const totalPRs = workouts.reduce((a, w) => a + w.prCount, 0);
  const totalDuration = workouts.reduce((a, w) => a + w.durationSec, 0);

  if (options.includeSummary) {
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Executive Summary', margin, y);
    y += 12;

    const kpis = [
      ['TOTAL WORKOUTS', String(workouts.length)],
      ['TOTAL VOLUME', formatVolume(totalVolumeKg, unit)],
      ['WORKING SETS', String(totalSets)],
      ['PERSONAL RECORDS', String(totalPRs)],
      ['TRAINING TIME', formatDuration(totalDuration)],
    ];

    const boxW = (pageWidth - margin * 2 - 24) / 5;
    kpis.forEach(([label, value], i) => {
      const bx = margin + i * (boxW + 6);
      doc.setFillColor(244, 245, 247);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(bx, y, boxW, 48, 5, 5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(label, bx + 8, y + 17);
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text(value, bx + 8, y + 36);
    });
    y += 72;
  }

  const ensureSpace = (needed = 120) => {
    if (y > doc.internal.pageSize.getHeight() - needed) {
      doc.addPage();
      y = 44;
    }
  };

  if (options.includeStrengthGains) {
    const gains = computeStrengthGainRows(workouts, exercises);
    if (gains.length > 0) {
      ensureSpace(140);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('Strength Progression (Estimated 1RM)', margin, y);
      y += 8;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Exercise', 'Muscle', 'Sessions', `Start e1RM`, `Current e1RM`, 'Gain', `Best Weight`]],
        body: gains.slice(0, 18).map((g) => [
          g.name,
          g.muscle,
          String(g.sessions),
          formatWeight(g.startE1rmKg, unit),
          formatWeight(g.endE1rmKg, unit),
          `${g.deltaPct >= 0 ? '+' : ''}${g.deltaPct.toFixed(1)}%`,
          formatWeight(g.bestWeightKg, unit),
        ]),
        headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
    }
  }

  if (options.includePRs) {
    const bests = Array.from(getExerciseBests(workouts).values()).sort((a, b) => b.e1rm - a.e1rm);
    const exMap = new Map(exercises.map((e) => [e.id, e]));
    if (bests.length > 0) {
      ensureSpace(140);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('Personal Records Leaderboard', margin, y);
      y += 8;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Exercise', 'Best Est. 1RM', 'Max Weight', 'Best Set Volume', 'Sessions']],
        body: bests.slice(0, 15).map((b) => [
          exMap.get(b.exerciseId)?.name ?? b.exerciseId,
          formatWeight(b.e1rm, unit),
          `${formatWeight(b.maxWeight, unit)} × ${b.maxWeightReps}`,
          `${formatWeight(b.maxSetWeight, unit)} × ${b.maxSetReps}`,
          String(b.totalSessions),
        ]),
        headStyles: { fillColor: [77, 124, 15], textColor: [255, 255, 255], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
    }
  }

  if (options.includeMuscles) {
    const dist = getMuscleGroupDistribution(workouts, exercises);
    if (dist.length > 0) {
      ensureSpace(140);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('Muscle Group Volume Distribution', margin, y);
      y += 8;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Muscle Group', 'Effective Sets', 'Volume', 'Share']],
        body: dist.map((d) => [
          d.muscle,
          String(d.sets),
          formatVolume(d.volumeKg, unit),
          `${d.percentage}%`,
        ]),
        headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
    }
  }

  if (options.includeMeasurements && measurements.length > 0) {
    ensureSpace(140);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Body Metrics Log', margin, y);
    y += 8;

    const sortedM = [...measurements].sort((a, b) => a.date.localeCompare(b.date));
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Date', `Weight (${unit})`, 'BF %', 'Chest (cm)', 'Waist (cm)', 'Arms (cm)', 'Thighs (cm)']],
      body: sortedM.map((m) => [
        m.date,
        m.bodyweightKg != null ? formatWeight(m.bodyweightKg, unit, false) : '—',
        m.bodyFatPct != null ? `${m.bodyFatPct}%` : '—',
        m.chestCm != null ? String(m.chestCm) : '—',
        m.waistCm != null ? String(m.waistCm) : '—',
        m.armsCm != null ? String(m.armsCm) : '—',
        m.thighsCm != null ? String(m.thighsCm) : '—',
      ]),
      headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255], fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  }

  if (options.includeWorkouts && workouts.length > 0) {
    ensureSpace(140);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Session Log Summary', margin, y);
    y += 8;

    const sortedW = [...workouts].sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Date', 'Workout', 'Duration', 'Exercises', 'Sets', 'Volume', 'PRs']],
      body: sortedW.map((w) => [
        toIsoDate(new Date(w.startedAt)),
        w.name,
        formatDuration(w.durationSec),
        String(w.exercises.length),
        String(w.totalSets),
        formatVolume(w.totalVolumeKg, unit),
        String(w.prCount),
      ]),
      headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255], fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });
  }

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Generated by IronLog • ${new Date().toLocaleDateString()}`,
      margin,
      doc.internal.pageSize.getHeight() - 20
    );
    doc.text(
      `Page ${p} of ${pageCount}`,
      pageWidth - margin,
      doc.internal.pageSize.getHeight() - 20,
      { align: 'right' }
    );
  }

  doc.save(`ironlog-report-${options.startDate}-to-${options.endDate}.pdf`);
}
