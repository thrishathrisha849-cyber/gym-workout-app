import {
  Calendar,
  Camera,
  Columns2,
  Plus,
  Ruler,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { compressProgressPhoto } from '../lib/images';
import {
  daysBetween,
  displayToKg,
  formatFullDate,
  formatShortDate,
  formatWeight,
  kgToDisplay,
  roundWeight,
  toIsoDate,
} from '../lib/units';
import type { BodyMeasurement, PhotoPose, ProgressPhoto } from '../types';
import { Modal } from './ui/Modal';

const POSES: { value: PhotoPose; label: string }[] = [
  { value: 'front', label: 'Front' },
  { value: 'side', label: 'Side' },
  { value: 'back', label: 'Back' },
  { value: 'flexed', label: 'Flexed' },
  { value: 'other', label: 'Other' },
];

type MetricKey =
  | 'bodyweightKg'
  | 'bodyFatPct'
  | 'waistCm'
  | 'chestCm'
  | 'armsCm'
  | 'thighsCm'
  | 'shouldersCm';

const METRICS: { key: MetricKey; label: string; isWeight?: boolean; unit?: string }[] = [
  { key: 'bodyweightKg', label: 'Bodyweight', isWeight: true },
  { key: 'bodyFatPct', label: 'Body Fat %', unit: '%' },
  { key: 'waistCm', label: 'Waist', unit: 'cm' },
  { key: 'chestCm', label: 'Chest', unit: 'cm' },
  { key: 'shouldersCm', label: 'Shoulders', unit: 'cm' },
  { key: 'armsCm', label: 'Arms', unit: 'cm' },
  { key: 'thighsCm', label: 'Thighs', unit: 'cm' },
];

function useBlobUrl(blob?: Blob): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(blob);
    setUrl(objUrl);
    return () => {
      URL.revokeObjectURL(objUrl);
    };
  }, [blob]);
  return url;
}

function PhotoCard({
  photo,
  unit,
  selected,
  onClick,
}: {
  photo: ProgressPhoto;
  unit: 'kg' | 'lb';
  selected?: 'before' | 'after' | null;
  onClick: () => void;
}) {
  const url = useBlobUrl(photo.thumbnailBlob || photo.blob);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`card-surface group relative overflow-hidden rounded-2xl text-left transition hover:-translate-y-0.5 ${
        selected ? 'ring-2 ring-[var(--accent)]' : 'hover:border-[var(--accent)]/50'
      }`}
    >
      <div className="aspect-[3/4] w-full overflow-hidden bg-[var(--bg-elevated)]">
        {url ? (
          <img
            src={url}
            alt={`Progress photo ${photo.date} ${photo.pose}`}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
            No preview
          </div>
        )}
      </div>
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
        <span className="rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
          {photo.pose}
        </span>
        {photo.isSample && (
          <span className="rounded-full bg-[var(--accent)]/90 px-2 py-0.5 text-[10px] font-bold text-[#09090b]">
            SAMPLE
          </span>
        )}
      </div>
      {selected && (
        <span className="absolute top-2.5 right-2.5 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-fg)]">
          {selected}
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 pt-8">
        <p className="text-sm font-semibold text-white">{formatShortDate(photo.date)}</p>
        <div className="flex items-center justify-between text-xs text-zinc-300">
          <span className="font-mono-num">
            {photo.bodyweightKg != null ? formatWeight(photo.bodyweightKg, unit) : '—'}
          </span>
          <span className="capitalize">{photo.syncStatus}</span>
        </div>
      </div>
    </button>
  );
}

function CompareViewer({
  before,
  after,
  mode,
  unit,
}: {
  before: ProgressPhoto;
  after: ProgressPhoto;
  mode: 'slider' | 'side';
  unit: 'kg' | 'lb';
}) {
  const beforeUrl = useBlobUrl(before.blob || before.thumbnailBlob);
  const afterUrl = useBlobUrl(after.blob || after.thumbnailBlob);
  const [split, setSplit] = useState(50);

  const days = daysBetween(before.date, after.date);
  const bwDelta =
    before.bodyweightKg != null && after.bodyweightKg != null
      ? roundWeight(kgToDisplay(after.bodyweightKg - before.bodyweightKg, unit), 1)
      : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-[var(--bg-elevated)]/60 px-4 py-2.5 text-xs">
        <span className="text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)]">{formatShortDate(before.date)}</strong> →{' '}
          <strong className="text-[var(--text-primary)]">{formatShortDate(after.date)}</strong> ({days} days)
        </span>
        {bwDelta != null && (
          <span className="font-mono-num font-semibold text-[var(--accent)]">
            {bwDelta > 0 ? `+${bwDelta}` : bwDelta} {unit} bodyweight
          </span>
        )}
      </div>

      {mode === 'side' ? (
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Before', photo: before, url: beforeUrl },
            { label: 'After', photo: after, url: afterUrl },
          ].map(({ label, photo, url }) => (
            <div key={label} className="relative overflow-hidden rounded-2xl border bg-[var(--bg-elevated)]">
              <div className="aspect-[3/4]">
                {url && <img src={url} alt={label} className="h-full w-full object-cover" />}
              </div>
              <div className="absolute top-3 left-3 rounded-full bg-black/75 px-2.5 py-1 text-xs font-bold text-white">
                {label} • {formatShortDate(photo.date)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative mx-auto aspect-[3/4] max-h-[540px] w-full max-w-md select-none overflow-hidden rounded-2xl border bg-[var(--bg-elevated)]">
          {afterUrl && (
            <img
              src={afterUrl}
              alt="After"
              className="pointer-events-none h-full w-full object-cover"
            />
          )}
          {beforeUrl && (
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
            >
              <img src={beforeUrl} alt="Before" className="h-full w-full object-cover" />
            </div>
          )}
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--accent)] shadow-[0_0_12px_rgba(163,230,53,0.9)]"
            style={{ left: `${split}%` }}
          >
            <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-lg">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
          </div>
          <span className="absolute top-3 left-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white">
            BEFORE • {formatShortDate(before.date)}
          </span>
          <span className="absolute top-3 right-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-bold text-[var(--accent)]">
            AFTER • {formatShortDate(after.date)}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Drag to compare before and after photo"
            className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
          />
        </div>
      )}
    </div>
  );
}

export function ProgressView() {
  const {
    photos,
    measurements,
    settings,
    savePhoto,
    deletePhoto,
    loadSamplePhotos,
    saveMeasurement,
    deleteMeasurement,
    notify,
  } = useApp();

  const unit = settings.weightUnit;
  const [tab, setTab] = useState<'photos' | 'metrics'>('photos');
  const [poseFilter, setPoseFilter] = useState<PhotoPose | 'all'>('all');
  const [compareMode, setCompareMode] = useState(false);
  const [compareView, setCompareView] = useState<'slider' | 'side'>('slider');
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const [afterId, setAfterId] = useState<string | null>(null);
  const [viewingPhoto, setViewingPhoto] = useState<ProgressPhoto | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Upload form state
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [photoDate, setPhotoDate] = useState(toIsoDate());
  const [photoPose, setPhotoPose] = useState<PhotoPose>('front');
  const [photoWeight, setPhotoWeight] = useState('');
  const [photoNotes, setPhotoNotes] = useState('');

  // Measurements state
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('bodyweightKg');
  const [measModalOpen, setMeasModalOpen] = useState(false);
  const [editingMeas, setEditingMeas] = useState<BodyMeasurement | null>(null);
  const [measForm, setMeasForm] = useState({
    date: toIsoDate(),
    bodyweight: '',
    bodyFatPct: '',
    chestCm: '',
    waistCm: '',
    hipsCm: '',
    armsCm: '',
    thighsCm: '',
    shouldersCm: '',
    notes: '',
  });

  const filteredPhotos = useMemo(
    () => photos.filter((p) => poseFilter === 'all' || p.pose === poseFilter),
    [photos, poseFilter]
  );

  // Default compare selection: oldest front vs newest front (or oldest vs newest)
  useEffect(() => {
    if (compareMode && photos.length >= 2) {
      if (!beforeId || !photos.some((p) => p.id === beforeId)) {
        const sorted = [...photos].sort((a, b) => a.date.localeCompare(b.date));
        setBeforeId(sorted[0].id);
      }
      if (!afterId || !photos.some((p) => p.id === afterId)) {
        const sorted = [...photos].sort((a, b) => a.date.localeCompare(b.date));
        setAfterId(sorted[sorted.length - 1].id);
      }
    }
  }, [afterId, beforeId, compareMode, photos]);

  const beforePhoto = photos.find((p) => p.id === beforeId) || null;
  const afterPhoto = photos.find((p) => p.id === afterId) || null;

  const handleOpenUpload = (file?: File) => {
    setPendingFile(file || null);
    setPhotoDate(toIsoDate());
    setPhotoPose('front');
    setPhotoWeight(
      measurements[0]?.bodyweightKg != null
        ? String(roundWeight(kgToDisplay(measurements[0].bodyweightKg, unit), 1))
        : ''
    );
    setPhotoNotes('');
    setUploadOpen(true);
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFile) {
      notify('Please choose an image file or take a photo.', 'warning');
      return;
    }
    setUploading(true);
    try {
      const compressed = await compressProgressPhoto(pendingFile);
      const bwKg = photoWeight ? roundWeight(displayToKg(parseFloat(photoWeight), unit), 2) : undefined;
      await savePhoto({
        id: '',
        date: photoDate,
        pose: photoPose,
        bodyweightKg: Number.isFinite(bwKg) ? bwKg : undefined,
        notes: photoNotes.trim() || undefined,
        mimeType: compressed.mimeType,
        width: compressed.width,
        height: compressed.height,
        sizeBytes: compressed.sizeBytes,
        blob: compressed.blob,
        thumbnailBlob: compressed.thumbnailBlob,
        isSample: false,
      });
      setUploadOpen(false);
      setPendingFile(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to process photo', 'error');
    } finally {
      setUploading(false);
    }
  };

  const openMeasurementModal = (m?: BodyMeasurement) => {
    if (m) {
      setEditingMeas(m);
      setMeasForm({
        date: m.date,
        bodyweight: m.bodyweightKg != null ? String(roundWeight(kgToDisplay(m.bodyweightKg, unit), 1)) : '',
        bodyFatPct: m.bodyFatPct != null ? String(m.bodyFatPct) : '',
        chestCm: m.chestCm != null ? String(m.chestCm) : '',
        waistCm: m.waistCm != null ? String(m.waistCm) : '',
        hipsCm: m.hipsCm != null ? String(m.hipsCm) : '',
        armsCm: m.armsCm != null ? String(m.armsCm) : '',
        thighsCm: m.thighsCm != null ? String(m.thighsCm) : '',
        shouldersCm: m.shouldersCm != null ? String(m.shouldersCm) : '',
        notes: m.notes || '',
      });
    } else {
      setEditingMeas(null);
      setMeasForm({
        date: toIsoDate(),
        bodyweight: '',
        bodyFatPct: '',
        chestCm: '',
        waistCm: '',
        hipsCm: '',
        armsCm: '',
        thighsCm: '',
        shouldersCm: '',
        notes: '',
      });
    }
    setMeasModalOpen(true);
  };

  const handleSaveMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = (v: string) => {
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : undefined;
    };
    const bwRaw = num(measForm.bodyweight);
    await saveMeasurement({
      id: editingMeas?.id || '',
      date: measForm.date,
      bodyweightKg: bwRaw != null ? roundWeight(displayToKg(bwRaw, unit), 2) : undefined,
      bodyFatPct: num(measForm.bodyFatPct),
      chestCm: num(measForm.chestCm),
      waistCm: num(measForm.waistCm),
      hipsCm: num(measForm.hipsCm),
      armsCm: num(measForm.armsCm),
      thighsCm: num(measForm.thighsCm),
      shouldersCm: num(measForm.shouldersCm),
      notes: measForm.notes.trim() || undefined,
      version: editingMeas?.version,
    });
    setMeasModalOpen(false);
  };

  const activeMetricMeta = METRICS.find((m) => m.key === selectedMetric)!;
  const activeMetricUnit = activeMetricMeta.isWeight ? unit : activeMetricMeta.unit || '';

  const metricChartData = useMemo(() => {
    return [...measurements]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => {
        const raw = m[selectedMetric];
        if (raw == null) return null;
        return {
          date: formatShortDate(m.date),
          value: activeMetricMeta.isWeight ? roundWeight(kgToDisplay(raw, unit), 1) : raw,
        };
      })
      .filter((x): x is { date: string; value: number } => Boolean(x));
  }, [activeMetricMeta.isWeight, measurements, selectedMetric, unit]);

  const metricDelta =
    metricChartData.length >= 2
      ? roundWeight(
          metricChartData[metricChartData.length - 1].value - metricChartData[0].value,
          1
        )
      : null;

  const viewingUrl = useBlobUrl(viewingPhoto?.blob || viewingPhoto?.thumbnailBlob);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Progress & Body Log
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Offline photo timeline with before/after slider and body measurement trends.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border bg-[var(--bg-elevated)] p-1">
            <button
              type="button"
              onClick={() => setTab('photos')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'photos'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" /> Photos ({photos.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('metrics')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'metrics'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" /> Metrics ({measurements.length})
            </button>
          </div>
          {tab === 'photos' ? (
            <button
              type="button"
              onClick={() => handleOpenUpload()}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
            >
              <Upload className="h-4 w-4" /> Log Photo
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openMeasurementModal()}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
            >
              <Plus className="h-4 w-4" /> Log Metrics
            </button>
          )}
        </div>
      </div>

      {tab === 'photos' ? (
        <div className="space-y-5">
          {/* Controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[{ value: 'all' as const, label: 'All Poses' }, ...POSES].map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPoseFilter(p.value)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    poseFilter === p.value
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {photos.length >= 2 && (
              <div className="flex items-center gap-2">
                {compareMode && (
                  <div className="inline-flex rounded-lg border bg-[var(--bg-elevated)] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setCompareView('slider')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        compareView === 'slider' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Slider
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareView('side')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        compareView === 'side' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Side-by-Side
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setCompareMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    compareMode
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  {compareMode ? 'Hide Compare' : 'Compare Before / After'}
                </button>
              </div>
            )}
          </div>

          {compareMode && beforePhoto && afterPhoto && (
            <div className="card-surface rounded-2xl p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Before & After Comparison
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={beforeId || ''}
                    onChange={(e) => setBeforeId(e.target.value)}
                    className="input-field rounded-lg px-2 py-1 text-xs"
                  >
                    {photos.map((p) => (
                      <option key={p.id} value={p.id}>
                        Before: {p.date} ({p.pose})
                      </option>
                    ))}
                  </select>
                  <select
                    value={afterId || ''}
                    onChange={(e) => setAfterId(e.target.value)}
                    className="input-field rounded-lg px-2 py-1 text-xs"
                  >
                    {photos.map((p) => (
                      <option key={p.id} value={p.id}>
                        After: {p.date} ({p.pose})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <CompareViewer
                before={beforePhoto}
                after={afterPhoto}
                mode={compareView}
                unit={unit}
              />
            </div>
          )}

          {filteredPhotos.length === 0 ? (
            <div className="card-surface rounded-2xl py-16 text-center">
              <Camera className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
              <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                No progress photos yet
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--text-secondary)]">
                Photos are compressed on-device and saved securely in IndexedDB for instant offline viewing.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleOpenUpload()}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
                >
                  <Upload className="h-4 w-4" /> Upload First Photo
                </button>
                {photos.length === 0 && (
                  <button
                    type="button"
                    onClick={loadSamplePhotos}
                    className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
                  >
                    <Sparkles className="h-4 w-4" /> Load Sample Check-ins
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
              {filteredPhotos.map((p) => {
                const badge =
                  compareMode && p.id === beforeId
                    ? 'before'
                    : compareMode && p.id === afterId
                    ? 'after'
                    : null;
                return (
                  <PhotoCard
                    key={p.id}
                    photo={p}
                    unit={unit}
                    selected={badge}
                    onClick={() => {
                      if (compareMode) {
                        if (!beforeId || (beforeId && afterId)) {
                          setBeforeId(p.id);
                        } else {
                          setAfterId(p.id);
                        }
                      } else {
                        setViewingPhoto(p);
                      }
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Metric Trend Chart */}
          <div className="card-surface rounded-2xl p-5">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  {activeMetricMeta.label} Trend ({activeMetricUnit})
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {metricDelta != null
                    ? `Net change: ${metricDelta > 0 ? '+' : ''}${metricDelta} ${activeMetricUnit} across ${metricChartData.length} check-ins`
                    : 'Log at least 2 entries to view trend line.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {METRICS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setSelectedMetric(m.key)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      selectedMetric === m.key
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {metricChartData.length >= 2 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={metricChartData}>
                    <defs>
                      <linearGradient id="bwGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--info)" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="var(--info)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                    <XAxis dataKey="date" tick={{ fill: 'var(--chart-tick)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis
                      domain={['dataMin - 1', 'dataMax + 1']}
                      tick={{ fill: 'var(--chart-tick)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: 12,
                        color: 'var(--text-primary)',
                        fontSize: 12,
                      }}
                      formatter={(val: unknown) => [`${val} ${activeMetricUnit}`, activeMetricMeta.label]}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="var(--info)"
                      strokeWidth={2.5}
                      fill="url(#bwGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center rounded-xl border border-dashed text-sm text-[var(--text-muted)]">
                Log at least 2 {activeMetricMeta.label.toLowerCase()} readings to plot trend.
              </div>
            )}
          </div>

          {/* Measurements History Table */}
          <div className="card-surface overflow-hidden rounded-2xl">
            <div className="border-b px-5 py-3.5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Measurement Log
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b bg-[var(--bg-elevated)]/60 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Weight ({unit})</th>
                    <th className="px-4 py-3">BF %</th>
                    <th className="px-4 py-3">Chest (cm)</th>
                    <th className="px-4 py-3">Waist (cm)</th>
                    <th className="px-4 py-3">Arms (cm)</th>
                    <th className="px-4 py-3">Thighs (cm)</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {measurements.map((m) => (
                    <tr key={m.id} className="hover:bg-[var(--bg-elevated)]/30">
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        {formatFullDate(m.date)}
                      </td>
                      <td className="font-mono-num px-4 py-3">
                        {m.bodyweightKg != null ? formatWeight(m.bodyweightKg, unit, false) : '—'}
                      </td>
                      <td className="font-mono-num px-4 py-3">
                        {m.bodyFatPct != null ? `${m.bodyFatPct}%` : '—'}
                      </td>
                      <td className="font-mono-num px-4 py-3">{m.chestCm ?? '—'}</td>
                      <td className="font-mono-num px-4 py-3">{m.waistCm ?? '—'}</td>
                      <td className="font-mono-num px-4 py-3">{m.armsCm ?? '—'}</td>
                      <td className="font-mono-num px-4 py-3">{m.thighsCm ?? '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openMeasurementModal(m)}
                          className="mr-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('Delete this measurement entry?')) deleteMeasurement(m.id);
                          }}
                          className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {measurements.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-[var(--text-muted)]">
                        No body metrics logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Upload Photo Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        size="md"
        title="Log Progress Photo"
        subtitle="Automatically compressed & stored in offline IndexedDB."
        footer={
          <>
            <button type="button" onClick={() => setUploadOpen(false)} className="btn-secondary rounded-xl px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" form="photo-form" disabled={uploading} className="btn-primary rounded-xl px-4 py-2 text-sm">
              {uploading ? 'Compressing…' : 'Save Photo'}
            </button>
          </>
        }
      >
        <form id="photo-form" onSubmit={handleSavePhoto} className="space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/40 px-4 py-8 text-center transition hover:border-[var(--accent)]"
          >
            <Camera className="h-8 w-8 text-[var(--accent)]" />
            <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
              {pendingFile ? pendingFile.name : 'Tap to choose photo or open camera'}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {pendingFile
                ? `${(pendingFile.size / 1024).toFixed(0)} KB selected`
                : 'JPG, PNG, or WebP • Resized to max 1400px'}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => setPendingFile(e.target.files?.[0] || null)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Date
              </label>
              <input
                type="date"
                required
                value={photoDate}
                onChange={(e) => setPhotoDate(e.target.value)}
                className="input-field w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Pose / Angle
              </label>
              <select
                value={photoPose}
                onChange={(e) => setPhotoPose(e.target.value as PhotoPose)}
                className="input-field w-full rounded-xl px-3 py-2 text-sm"
              >
                {POSES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Weight ({unit})
              </label>
              <input
                type="number"
                step="0.1"
                value={photoWeight}
                onChange={(e) => setPhotoWeight(e.target.value)}
                placeholder="Optional"
                className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={photoNotes}
              onChange={(e) => setPhotoNotes(e.target.value)}
              placeholder="Lighting conditions, pump/fasted, milestone..."
              className="input-field w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
        </form>
      </Modal>

      {/* Lightbox Modal */}
      <Modal
        open={Boolean(viewingPhoto)}
        onClose={() => setViewingPhoto(null)}
        size="lg"
        title={viewingPhoto ? `${viewingPhoto.pose.toUpperCase()} Check-in • ${formatFullDate(viewingPhoto.date)}` : ''}
        footer={
          viewingPhoto && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (confirm('Delete this progress photo?')) {
                    deletePhoto(viewingPhoto.id);
                    setViewingPhoto(null);
                  }
                }}
                className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              >
                <Trash2 className="h-4 w-4" /> Delete Photo
              </button>
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                className="btn-secondary rounded-xl px-4 py-2 text-sm"
              >
                Close
              </button>
            </>
          )
        }
      >
        {viewingPhoto && (
          <div className="space-y-4">
            <div className="mx-auto max-h-[60vh] overflow-hidden rounded-2xl bg-[var(--bg-elevated)]">
              {viewingUrl && (
                <img
                  src={viewingUrl}
                  alt="Progress check-in"
                  className="mx-auto max-h-[60vh] w-auto object-contain"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> {formatFullDate(viewingPhoto.date)}
              </span>
              {viewingPhoto.bodyweightKg != null && (
                <span className="font-mono-num font-semibold text-[var(--accent)]">
                  {formatWeight(viewingPhoto.bodyweightKg, unit)}
                </span>
              )}
              <span>{(viewingPhoto.sizeBytes / 1024).toFixed(0)} KB stored offline</span>
              <span className="capitalize">Sync: {viewingPhoto.syncStatus}</span>
            </div>
            {viewingPhoto.notes && (
              <p className="rounded-xl border bg-[var(--bg-elevated)]/40 p-3 text-sm text-[var(--text-secondary)]">
                {viewingPhoto.notes}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Measurement Form Modal */}
      <Modal
        open={measModalOpen}
        onClose={() => setMeasModalOpen(false)}
        size="md"
        title={editingMeas ? 'Edit Body Metrics' : 'Log Body Metrics'}
        footer={
          <>
            <button type="button" onClick={() => setMeasModalOpen(false)} className="btn-secondary rounded-xl px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" form="meas-form" className="btn-primary rounded-xl px-4 py-2 text-sm">
              Save Metrics
            </button>
          </>
        }
      >
        <form id="meas-form" onSubmit={handleSaveMeasurement} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">Date</label>
              <input
                type="date"
                required
                value={measForm.date}
                onChange={(e) => setMeasForm({ ...measForm, date: e.target.value })}
                className="input-field w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Bodyweight ({unit})
              </label>
              <input
                type="number"
                step="0.1"
                value={measForm.bodyweight}
                onChange={(e) => setMeasForm({ ...measForm, bodyweight: e.target.value })}
                className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
                placeholder="e.g., 78.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">Body Fat %</label>
              <input
                type="number"
                step="0.1"
                value={measForm.bodyFatPct}
                onChange={(e) => setMeasForm({ ...measForm, bodyFatPct: e.target.value })}
                className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
                placeholder="e.g., 14.0"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">Waist (cm)</label>
              <input
                type="number"
                step="0.1"
                value={measForm.waistCm}
                onChange={(e) => setMeasForm({ ...measForm, waistCm: e.target.value })}
                className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">Chest (cm)</label>
              <input
                type="number"
                step="0.1"
                value={measForm.chestCm}
                onChange={(e) => setMeasForm({ ...measForm, chestCm: e.target.value })}
                className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">Shoulders (cm)</label>
              <input
                type="number"
                step="0.1"
                value={measForm.shouldersCm}
                onChange={(e) => setMeasForm({ ...measForm, shouldersCm: e.target.value })}
                className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">Arms (cm)</label>
              <input
                type="number"
                step="0.1"
                value={measForm.armsCm}
                onChange={(e) => setMeasForm({ ...measForm, armsCm: e.target.value })}
                className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">Thighs (cm)</label>
              <input
                type="number"
                step="0.1"
                value={measForm.thighsCm}
                onChange={(e) => setMeasForm({ ...measForm, thighsCm: e.target.value })}
                className="input-field font-mono-num w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[var(--text-secondary)]">Notes</label>
            <input
              type="text"
              value={measForm.notes}
              onChange={(e) => setMeasForm({ ...measForm, notes: e.target.value })}
              placeholder="Morning fasted weigh-in..."
              className="input-field w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
