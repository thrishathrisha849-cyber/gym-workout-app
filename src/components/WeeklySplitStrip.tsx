import { CalendarCheck2, CheckCircle2, Moon, Play } from 'lucide-react';
import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { getActiveWorkouts } from '../lib/analytics';
import { toIsoDate } from '../lib/units';
import { ExerciseAnimation } from './ExerciseAnimation';

const SPLIT_DAYS: { dayNum: number; short: string; label: string; focus: string; color: string }[] = [
  { dayNum: 1, short: 'MON', label: 'Monday', focus: 'Shoulder', color: '#a3e635' },
  { dayNum: 2, short: 'TUE', label: 'Tuesday', focus: 'Back', color: '#38bdf8' },
  { dayNum: 3, short: 'WED', label: 'Wednesday', focus: 'Chest', color: '#fb7185' },
  { dayNum: 4, short: 'THU', label: 'Thursday', focus: 'Biceps', color: '#c084fc' },
  { dayNum: 5, short: 'FRI', label: 'Friday', focus: 'Triceps', color: '#2dd4bf' },
  { dayNum: 6, short: 'SAT', label: 'Saturday', focus: 'Legs', color: '#f59e0b' },
  { dayNum: 0, short: 'SUN', label: 'Sunday', focus: 'Rest', color: '#71717a' },
];

export function WeeklySplitStrip() {
  const { templates, workouts, exercises, startWorkoutFromTemplate } = useApp();
  const todayNum = new Date().getDay(); // 0=Sun..6=Sat

  const templateByDay = useMemo(() => {
    const map = new Map<number, (typeof templates)[number]>();
    for (const t of templates) {
      if (t.scheduledDay != null) {
        map.set(t.scheduledDay, t);
      }
    }
    return map;
  }, [templates]);

  const completedDaysThisWeek = useMemo(() => {
    const now = new Date();
    const diffToMon = (now.getDay() + 6) % 7;
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(now.getDate() - diffToMon);
    const done = new Set<string>();
    for (const w of getActiveWorkouts(workouts)) {
      const d = new Date(w.startedAt);
      if (d >= monday) {
        done.add(`${d.getDay()}`);
        if (w.templateId) done.add(w.templateId);
      }
    }
    return done;
  }, [workouts]);

  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const todayInfo = SPLIT_DAYS.find((d) => d.dayNum === todayNum) || SPLIT_DAYS[0];
  const todayTpl = templateByDay.get(todayNum);
  const heroEx = todayTpl?.exercises[0] ? exMap.get(todayTpl.exercises[0].exerciseId) : undefined;

  return (
    <div className="card-surface overflow-hidden rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
            <CalendarCheck2 className="h-3.5 w-3.5" />
            <span>Home • 2 Dumbbells (No Bench) • {todayInfo.label}</span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {todayTpl ? todayTpl.name : 'Sunday — Rest & Recovery'}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {todayTpl
              ? `${todayTpl.exercises.length} exercises • ${todayTpl.description || 'Tap below to begin today’s animated split.'}`
              : 'Stretch, hydrate, walk 8k steps, and recharge for Monday Shoulder Day.'}
          </p>
          {todayTpl && (
            <button
              type="button"
              onClick={() => startWorkoutFromTemplate(todayTpl.id)}
              className="btn-primary mt-3 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Start {todayInfo.focus} Workout
            </button>
          )}
        </div>

        {heroEx && (
          <div className="w-full shrink-0 sm:w-44">
            <ExerciseAnimation exercise={heroEx} compact />
            <p className="mt-1 truncate text-center text-[10px] font-medium text-[var(--text-muted)]">
              First: {heroEx.name}
            </p>
          </div>
        )}
      </div>

      {/* Mon -> Sun Schedule Pills */}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {SPLIT_DAYS.map((day) => {
          const tpl = templateByDay.get(day.dayNum);
          const isToday = day.dayNum === todayNum;
          const isDone =
            completedDaysThisWeek.has(`${day.dayNum}`) ||
            (tpl && completedDaysThisWeek.has(tpl.id));

          return (
            <button
              key={day.dayNum}
              type="button"
              disabled={!tpl}
              onClick={() => tpl && startWorkoutFromTemplate(tpl.id)}
              className={`relative flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition ${
                isToday
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm'
                  : tpl
                  ? 'border-[var(--border-default)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]'
                  : 'cursor-default border-dashed border-[var(--border-default)] bg-transparent opacity-70'
              }`}
              title={tpl ? `Start ${tpl.name} (${toIsoDate()})` : 'Rest day'}
            >
              {isDone && (
                <CheckCircle2 className="absolute top-1.5 right-1.5 h-3 w-3 text-[var(--success)]" />
              )}
              <span
                className={`text-[10px] font-bold tracking-wider ${
                  isToday ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {day.short}
              </span>
              <span className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
                {day.focus}
              </span>
              {day.dayNum === 0 ? (
                <Moon className="mt-1 h-3 w-3 text-[var(--text-muted)]" />
              ) : (
                <span
                  className="mt-1.5 h-1 w-6 rounded-full"
                  style={{ backgroundColor: day.color }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
