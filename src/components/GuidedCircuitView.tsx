import {
  CheckCircle2,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SkipForward,
  Timer,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { playRestCompleteChime } from '../lib/audio';
import { formatTimer, generateId } from '../lib/units';
import type { Exercise } from '../types';
import { ExerciseAnimation } from './ExerciseAnimation';
import { Modal } from './ui/Modal';

interface CircuitPreset {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  workSec: number;
  restSec: number;
  rounds: number;
  calPerMin: number;
  exerciseIds: string[];
  color: string;
}

const CARDIO_PRESETS: CircuitPreset[] = [
  {
    id: 'cardio_fatburn',
    title: 'Home Fat Burn HIIT',
    subtitle: 'High-energy bodyweight sweat session — zero equipment or bench needed.',
    badge: 'BODYWEIGHT',
    workSec: 35,
    restSec: 20,
    rounds: 2,
    calPerMin: 11,
    color: '#fb7185',
    exerciseIds: [
      'ex_cardio_jumping_jacks',
      'ex_cardio_high_knees',
      'ex_cardio_mountain_climber',
      'ex_cardio_squat_jump',
      'ex_cardio_butt_kicks',
      'ex_cardio_shadow_box',
    ],
  },
  {
    id: 'cardio_db_shred',
    title: '2-Dumbbell Cardio Shred',
    subtitle: 'Fast conditioning combining light dumbbells & bodyweight bursts.',
    badge: '2 DUMBBELLS',
    workSec: 40,
    restSec: 20,
    rounds: 2,
    calPerMin: 12.5,
    color: '#a3e635',
    exerciseIds: [
      'ex_cardio_db_thruster',
      'ex_cardio_db_punch',
      'ex_cardio_jumping_jacks',
      'ex_cardio_mountain_climber',
      'ex_cardio_burpee',
    ],
  },
  {
    id: 'cardio_low_impact',
    title: 'Quick Conditioning Flow',
    subtitle: 'Balanced indoor stamina builder with plank & lateral footwork.',
    badge: 'HOME FRIENDLY',
    workSec: 40,
    restSec: 20,
    rounds: 2,
    calPerMin: 9.5,
    color: '#38bdf8',
    exerciseIds: [
      'ex_cardio_shadow_box',
      'ex_cardio_butt_kicks',
      'ex_cardio_skater',
      'ex_cardio_plank_jack',
      'ex_cardio_jumping_jacks',
    ],
  },
];

const ABS_PRESETS: CircuitPreset[] = [
  {
    id: 'abs_sixpack',
    title: 'Floor Six-Pack Sculpt',
    subtitle: 'Upper abs, lower abs & obliques right on a floor mat — zero bench/bar.',
    badge: 'FLOOR MAT',
    workSec: 40,
    restSec: 15,
    rounds: 2,
    calPerMin: 7,
    color: '#a3e635',
    exerciseIds: [
      'ex_abs_crunch',
      'ex_abs_heel_touch',
      'ex_abs_bicycle',
      'ex_abs_leg_raise',
      'ex_abs_side_plank',
      'ex_abs_plank',
    ],
  },
  {
    id: 'abs_lower_core',
    title: 'Lower Abs & Flat Core',
    subtitle: 'Deep core stability & lower-ab burn with controlled floor reps.',
    badge: 'NO EQUIPMENT',
    workSec: 35,
    restSec: 15,
    rounds: 2,
    calPerMin: 6.5,
    color: '#c084fc',
    exerciseIds: [
      'ex_abs_leg_raise',
      'ex_abs_flutter',
      'ex_abs_dead_bug',
      'ex_abs_bicycle',
      'ex_abs_hollow_hold',
    ],
  },
  {
    id: 'abs_weighted_db',
    title: 'Dumbbell Core Finisher',
    subtitle: 'Add 1 dumbbell on the floor for thicker, stronger abs & obliques.',
    badge: '1 DUMBBELL',
    workSec: 40,
    restSec: 20,
    rounds: 2,
    calPerMin: 8,
    color: '#f59e0b',
    exerciseIds: [
      'ex_abs_weighted_crunch',
      'ex_abs_russian_twist',
      'ex_abs_db_side_bend',
      'ex_abs_leg_raise',
      'ex_abs_plank',
    ],
  },
];

export function GuidedCircuitView({ mode }: { mode: 'cardio' | 'abs' }) {
  const { exercises, settings, saveHistoricalWorkout, notify } = useApp();
  const isCardio = mode === 'cardio';
  const presets = isCardio ? CARDIO_PRESETS : ABS_PRESETS;
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const libraryList = useMemo(() => {
    return exercises
      .filter((e) => {
        if (isCardio) return e.category === 'Cardio' || e.id.startsWith('ex_cardio_');
        return e.primaryMuscle === 'Core' || e.id.startsWith('ex_abs_');
      })
      .filter((e) => !e.id.includes('hanging_leg_raise') && !e.id.includes('cable_crunch'))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [exercises, isCardio]);

  // Active guided circuit state
  const [activePreset, setActivePreset] = useState<CircuitPreset | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [phase, setPhase] = useState<'work' | 'rest' | 'done'>('work');
  const [timeLeft, setTimeLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [detailEx, setDetailEx] = useState<Exercise | null>(null);
  const [saving, setSaving] = useState(false);
  const tickRef = useRef<number | null>(null);

  const startCircuit = (preset: CircuitPreset) => {
    setActivePreset(preset);
    setRoundIdx(0);
    setStepIdx(0);
    setPhase('work');
    setTimeLeft(preset.workSec);
    setElapsedSec(0);
    setRunning(true);
  };

  const advancePhase = () => {
    if (!activePreset) return;
    if (settings.restTimerSound) playRestCompleteChime();

    if (phase === 'work') {
      const isVeryLast =
        roundIdx === activePreset.rounds - 1 &&
        stepIdx === activePreset.exerciseIds.length - 1;
      if (isVeryLast) {
        setPhase('done');
        setRunning(false);
        setTimeLeft(0);
      } else {
        setPhase('rest');
        setTimeLeft(activePreset.restSec);
      }
    } else if (phase === 'rest') {
      if (stepIdx + 1 < activePreset.exerciseIds.length) {
        setStepIdx(stepIdx + 1);
      } else {
        setRoundIdx(roundIdx + 1);
        setStepIdx(0);
      }
      setPhase('work');
      setTimeLeft(activePreset.workSec);
    }
  };

  useEffect(() => {
    if (!activePreset || !running || phase === 'done') {
      if (tickRef.current) window.clearInterval(tickRef.current);
      return;
    }
    tickRef.current = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.setTimeout(advancePhase, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePreset, running, phase, roundIdx, stepIdx]);

  const handleSaveSession = async () => {
    if (!activePreset) return;
    setSaving(true);
    const now = new Date().toISOString();
    const durationSec = Math.max(60, elapsedSec);
    const estCal = Math.round((durationSec / 60) * activePreset.calPerMin);
    await saveHistoricalWorkout({
      id: generateId('wk'),
      name: `${isCardio ? 'Cardio' : 'Abs'} — ${activePreset.title}`,
      startedAt: new Date(Date.now() - durationSec * 1000).toISOString(),
      completedAt: now,
      durationSec,
      notes: `Home ${isCardio ? 'cardio' : 'abs'} circuit • ${activePreset.rounds} rounds • ~${estCal} kcal est.`,
      exercises: activePreset.exerciseIds.map((exId) => ({
        id: generateId('we'),
        exerciseId: exId,
        sets: Array.from({ length: activePreset.rounds }, (_, idx) => ({
          id: generateId('set'),
          setNumber: idx + 1,
          type: 'normal' as const,
          weightKg: 0,
          reps: activePreset.workSec,
          completed: true,
          completedAt: now,
        })),
      })),
      totalVolumeKg: 0,
      totalSets: activePreset.exerciseIds.length * activePreset.rounds,
      prCount: 0,
      updatedAt: now,
      deletedAt: null,
      syncStatus: 'pending',
      version: 1,
    });
    setSaving(false);
    setActivePreset(null);
    notify(`Saved "${activePreset.title}" (~${estCal} kcal) to workout history!`, 'success');
  };

  // ACTIVE CIRCUIT PLAYER
  if (activePreset) {
    const curExId = activePreset.exerciseIds[stepIdx];
    const curEx = exMap.get(curExId);
    const nextIdx = (stepIdx + 1) % activePreset.exerciseIds.length;
    const nextEx = exMap.get(activePreset.exerciseIds[nextIdx]);
    const totalSteps = activePreset.exerciseIds.length * activePreset.rounds;
    const doneSteps = roundIdx * activePreset.exerciseIds.length + stepIdx;
    const estCalories = Math.round((elapsedSec / 60) * activePreset.calPerMin);

    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
              {phase === 'done'
                ? 'Session Complete'
                : `Round ${roundIdx + 1}/${activePreset.rounds} • Move ${stepIdx + 1}/${activePreset.exerciseIds.length}`}
            </p>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">{activePreset.title}</h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setActivePreset(null);
            }}
            className="rounded-xl border bg-[var(--bg-elevated)] p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            aria-label="Exit circuit"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Overall progress bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all"
            style={{ width: `${Math.round(((phase === 'done' ? totalSteps : doneSteps) / totalSteps) * 100)}%` }}
          />
        </div>

        {phase === 'done' ? (
          <div className="card-surface space-y-5 rounded-3xl p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-[var(--text-primary)]">Workout Crushed!</h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {activePreset.rounds} rounds completed • {formatTimer(elapsedSec)} • ~{estCalories} kcal burned
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setActivePreset(null)}
                className="btn-secondary rounded-xl px-5 py-2.5 text-sm"
              >
                Close
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSession}
                className="btn-primary rounded-xl px-6 py-2.5 text-sm"
              >
                {saving ? 'Saving…' : 'Save to History'}
              </button>
            </div>
          </div>
        ) : (
          <div className="card-surface space-y-4 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${
                  phase === 'work'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--info-soft)] text-[var(--info)]'
                }`}
              >
                {phase === 'work' ? 'WORK' : 'REST'}
              </span>
              <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                {formatTimer(elapsedSec)} elapsed • ~{estCalories} kcal
              </span>
            </div>

            <div className="text-center">
              <div className="font-mono-num text-6xl font-extrabold tracking-tight text-[var(--text-primary)]">
                {formatTimer(timeLeft)}
              </div>
              <h2 className="mt-2 text-lg font-bold text-[var(--text-primary)]">
                {phase === 'work' ? curEx?.name : `Up Next: ${nextEx?.name ?? 'Finish'}`}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {phase === 'work' ? curEx?.instructions : 'Catch your breath, shake out muscles, get ready.'}
              </p>
            </div>

            <ExerciseAnimation exercise={phase === 'work' ? curEx : nextEx} />

            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => startCircuit(activePreset)}
                className="btn-secondary rounded-xl p-3"
                title="Restart circuit"
              >
                <RotateCcw className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="btn-primary inline-flex items-center gap-2 rounded-2xl px-8 py-3.5 text-sm"
              >
                {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                {running ? 'Pause' : 'Resume'}
              </button>
              <button
                type="button"
                onClick={advancePhase}
                className="btn-secondary inline-flex items-center gap-1 rounded-xl px-4 py-3 text-sm"
                title="Skip to next interval"
              >
                <SkipForward className="h-4 w-4" />
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
          {isCardio ? <Flame className="h-3.5 w-3.5" /> : <Shield className="h-3.5 w-3.5" />}
          100% Home • Zero Bench / Machines
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          {isCardio ? 'Cardio & HIIT Workouts' : 'Abs & Core Workouts'}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {isCardio
            ? 'Guided home fat-burn & stamina circuits using only bodyweight or your 2 dumbbells.'
            : 'Floor-mat abs routines & weighted dumbbell core finishers — no hanging bar or bench needed.'}
        </p>
      </div>

      {/* Circuit Presets */}
      <div className="grid gap-4 md:grid-cols-3">
        {presets.map((preset) => {
          const totalMin = Math.round(
            ((preset.workSec + preset.restSec) * preset.exerciseIds.length * preset.rounds) / 60
          );
          const estKcal = Math.round(totalMin * preset.calPerMin);
          return (
            <div key={preset.id} className="card-surface flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#09090b]"
                    style={{ backgroundColor: preset.color }}
                  >
                    {preset.badge}
                  </span>
                  <span className="font-mono-num inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <Timer className="h-3.5 w-3.5" /> ~{totalMin} min
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">{preset.title}</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{preset.subtitle}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-medium text-[var(--text-muted)]">
                  <span>{preset.workSec}s work / {preset.restSec}s rest</span>
                  <span>•</span>
                  <span>{preset.rounds} rounds</span>
                  <span>•</span>
                  <span>~{estKcal} kcal</span>
                </div>
                <div className="mt-3 space-y-1 border-t pt-3">
                  {preset.exerciseIds.map((id) => (
                    <p key={id} className="truncate text-xs text-[var(--text-secondary)]">
                      • {exMap.get(id)?.name ?? id}
                    </p>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => startCircuit(preset)}
                className="btn-primary mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Guided Timer
              </button>
            </div>
          );
        })}
      </div>

      {/* Individual Exercises with Animated Demos */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          {isCardio ? 'Home Cardio Exercises' : 'Floor & Dumbbell Abs Exercises'} ({libraryList.length})
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {libraryList.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => setDetailEx(ex)}
              className="card-surface group rounded-2xl p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent)]/50"
            >
              <ExerciseAnimation exercise={ex} compact autoPlay={false} />
              <div className="mt-3 flex items-start justify-between gap-2">
                <h3 className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                  {ex.name}
                </h3>
                <span className="shrink-0 rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                  {ex.equipment}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">{ex.instructions}</p>
            </button>
          ))}
        </div>
      </div>

      <Modal
        open={Boolean(detailEx)}
        onClose={() => setDetailEx(null)}
        size="md"
        title={detailEx?.name}
        subtitle={detailEx ? `${detailEx.equipment} • ${detailEx.category}` : ''}
      >
        {detailEx && (
          <div className="space-y-4">
            <ExerciseAnimation exercise={detailEx} />
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {detailEx.instructions}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
