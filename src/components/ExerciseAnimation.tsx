import { Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Exercise } from '../types';

export type AnimationKind =
  // Shoulders (6 unique)
  | 'standing_ohp'
  | 'arnold_press'
  | 'lateral_raise'
  | 'front_raise'
  | 'rear_delt_fly'
  | 'shrug'
  // Back (5 unique + shrug)
  | 'bent_row'
  | 'single_arm_row'
  | 'underhand_row'
  | 'pullover'
  | 'rdl'
  // Chest (5 unique)
  | 'floor_press'
  | 'chest_fly'
  | 'squeeze_press'
  | 'wide_pushup'
  | 'pushup'
  // Biceps (6 unique)
  | 'supinated_curl'
  | 'alt_curl'
  | 'hammer_curl'
  | 'concentration_curl'
  | 'zottman_curl'
  | 'cross_hammer'
  // Triceps (5 unique)
  | 'overhead_tricep'
  | 'skull_crusher'
  | 'close_grip_floor'
  | 'kickback'
  | 'diamond_pushup'
  // Legs (6 unique)
  | 'goblet_squat'
  | 'split_squat'
  | 'reverse_lunge'
  | 'sumo_squat'
  | 'calf_raise'
  // Abs / Core
  | 'core_raise'
  | 'core_crunch'
  | 'plank'
  | 'side_plank'
  | 'russian_twist'
  | 'bicycle_crunch'
  | 'flutter_kick'
  // Cardio
  | 'jumping_jack'
  | 'high_knees'
  | 'mountain_climber'
  | 'burpee'
  | 'shadow_box'
  | 'carry';

/** Each day / muscle group gets its own vivid signature spotlight color! */
function getThemeColor(ex?: Pick<Exercise, 'id' | 'name' | 'primaryMuscle' | 'category'>): {
  primary: string;
  secondary: string;
  dayLabel: string;
} {
  if (!ex) return { primary: '#a3e635', secondary: '#38bdf8', dayLabel: 'HOME WORKOUT' };
  const n = ex.name.toLowerCase();
  const id = ex.id.toLowerCase();

  if (ex.category === 'Cardio' || id.startsWith('ex_cardio_')) {
    return { primary: '#fb923c', secondary: '#fb7185', dayLabel: 'CARDIO HIIT' };
  }
  if (ex.primaryMuscle === 'Core' || id.startsWith('ex_abs_')) {
    return { primary: '#818cf8', secondary: '#38bdf8', dayLabel: 'ABS & CORE' };
  }
  if (
    id.includes('curl') ||
    n.includes('curl')
  ) {
    return { primary: '#c084fc', secondary: '#38bdf8', dayLabel: 'THU • BICEPS' };
  }
  if (
    id.includes('tricep') ||
    id.includes('skull_crusher') ||
    id.includes('close_press') ||
    id.includes('diamond') ||
    n.includes('tricep') ||
    n.includes('kickback') ||
    n.includes('skull crusher') ||
    n.includes('diamond')
  ) {
    return { primary: '#2dd4bf', secondary: '#a3e635', dayLabel: 'FRI • TRICEPS' };
  }
  switch (ex.primaryMuscle) {
    case 'Shoulders':
      return { primary: '#a3e635', secondary: '#38bdf8', dayLabel: 'MON • SHOULDERS' };
    case 'Back':
      return { primary: '#38bdf8', secondary: '#a3e635', dayLabel: 'TUE • BACK' };
    case 'Chest':
      return { primary: '#fb7185', secondary: '#f59e0b', dayLabel: 'WED • CHEST' };
    case 'Legs':
      return { primary: '#f59e0b', secondary: '#a3e635', dayLabel: 'SAT • LEGS' };
    default:
      return { primary: '#a3e635', secondary: '#38bdf8', dayLabel: 'HOME WORKOUT' };
  }
}

export function resolveAnimationKind(
  ex?: Pick<Exercise, 'id' | 'name' | 'primaryMuscle' | 'equipment'>
): AnimationKind {
  if (!ex) return 'goblet_squat';
  const n = ex.name.toLowerCase();
  const id = ex.id.toLowerCase();

  // Cardio
  if (n.includes('jumping jack') || n.includes('skater')) return 'jumping_jack';
  if (n.includes('high knee') || n.includes('butt kick')) return 'high_knees';
  if (n.includes('mountain climber') || n.includes('plank jack')) return 'mountain_climber';
  if (n.includes('burpee') || n.includes('jump squat')) return 'burpee';
  if (n.includes('shadow box') || n.includes('shadow punch')) return 'shadow_box';
  if (n.includes('thruster')) return 'standing_ohp';

  // Abs / Core
  if (n.includes('russian twist') || n.includes('side bend')) return 'russian_twist';
  if (n.includes('bicycle') || n.includes('dead bug')) return 'bicycle_crunch';
  if (n.includes('flutter') || n.includes('hollow')) return 'flutter_kick';
  if (n.includes('side plank')) return 'side_plank';
  if (n.includes('plank')) return 'plank';
  if (n.includes('leg raise')) return 'core_raise';
  if (n.includes('crunch') || n.includes('heel touch')) return 'core_crunch';

  // Biceps (6 unique)
  if (id.includes('cross_hammer') || n.includes('cross-body') || n.includes('cross body')) return 'cross_hammer';
  if (id.includes('zottman') || n.includes('zottman')) return 'zottman_curl';
  if (id.includes('concentration') || n.includes('concentration')) return 'concentration_curl';
  if (id.includes('hammer') || n.includes('hammer')) return 'hammer_curl';
  if (id.includes('alt_curl') || n.includes('alternating')) return 'alt_curl';
  if (id.includes('supinated') || n.includes('supinated') || n.includes('curl')) return 'supinated_curl';

  // Shoulders (6 unique)
  if (id.includes('arnold') || n.includes('arnold')) return 'arnold_press';
  if (id.includes('lateral_raise') || n.includes('lateral raise')) return 'lateral_raise';
  if (id.includes('front_raise') || n.includes('front raise')) return 'front_raise';
  if (id.includes('rear_delt') || n.includes('rear delt')) return 'rear_delt_fly';
  if (id.includes('shrug') || n.includes('shrug')) return 'shrug';
  if (id.includes('standing_ohp') || n.includes('standing dumbbell press') || ex.primaryMuscle === 'Shoulders') return 'standing_ohp';

  // Triceps (5 unique)
  if (id.includes('skull_crusher') || n.includes('skull crusher')) return 'skull_crusher';
  if (id.includes('close_press') || n.includes('close-grip') || n.includes('close grip')) return 'close_grip_floor';
  if (id.includes('diamond') || n.includes('diamond')) return 'diamond_pushup';
  if (id.includes('kickback') || n.includes('kickback')) return 'kickback';
  if (id.includes('db_tricep_ext') || (n.includes('overhead') && n.includes('ext'))) return 'overhead_tricep';

  // Back (5 unique)
  if (id.includes('single_arm_row') || n.includes('single-arm')) return 'single_arm_row';
  if (id.includes('rev_row') || n.includes('underhand')) return 'underhand_row';
  if (id.includes('pullover') || n.includes('pullover')) return 'pullover';
  if (id.includes('bent_row') || n.includes('bent-over row') || n.includes('row')) return 'bent_row';
  if (id.includes('rdl') || n.includes('romanian') || n.includes('deadlift')) return 'rdl';

  // Chest (5 unique)
  if (id.includes('squeeze_press') || n.includes('squeeze press')) return 'squeeze_press';
  if (id.includes('chest_fly') || n.includes('fly')) return 'chest_fly';
  if (id.includes('wide_pushup') || n.includes('wide-grip')) return 'wide_pushup';
  if (id.includes('push_up') || n.includes('push-up') || n.includes('pushup')) return 'pushup';
  if (id.includes('flat_press') || n.includes('floor press')) return 'floor_press';

  // Legs (6 unique)
  if (id.includes('sumo') || n.includes('sumo')) return 'sumo_squat';
  if (id.includes('split_squat') || n.includes('split squat')) return 'split_squat';
  if (id.includes('lunge') || n.includes('lunge')) return 'reverse_lunge';
  if (id.includes('calf') || n.includes('calf')) return 'calf_raise';
  if (id.includes('goblet') || n.includes('goblet') || n.includes('squat')) return 'goblet_squat';
  if (n.includes('carry')) return 'carry';

  return 'goblet_squat';
}

const ANIM_LABELS: Record<AnimationKind, { cue: string; concentric: string; eccentric: string; tag: string }> = {
  // Shoulders
  standing_ohp: { cue: 'Brace core • Press dumbbells vertically overhead', concentric: 'PRESS UP', eccentric: 'LOWER', tag: 'OVERHEAD' },
  arnold_press: { cue: 'Start palms in • Rotate out while pressing up', concentric: 'ROTATE UP', eccentric: 'ROTATE IN', tag: 'TWIST PRESS' },
  lateral_raise: { cue: 'Lead with elbows • Stop at shoulder height', concentric: 'FLY OUT', eccentric: 'CONTROL', tag: 'SIDE DELTS' },
  front_raise: { cue: 'Ribs down • Lift straight ahead to eye level', concentric: 'LIFT FRONT', eccentric: 'LOWER', tag: 'FRONT DELTS' },
  rear_delt_fly: { cue: 'Hinge flat 45° • Sweep wide & squeeze back', concentric: 'OPEN WIDE', eccentric: 'LOWER', tag: 'REAR DELTS' },
  shrug: { cue: 'Pull shoulders straight up • Hold 1s squeeze', concentric: 'SHRUG UP', eccentric: 'DROP', tag: 'TRAPS' },
  // Back
  bent_row: { cue: 'Both arms • Drive elbows back toward hips', concentric: 'ROW UP', eccentric: 'LOWER', tag: 'BOTH ARMS' },
  single_arm_row: { cue: 'Hand braced on knee • Pull one elbow high', concentric: '1-ARM PULL', eccentric: 'STRETCH', tag: 'SINGLE ARM' },
  underhand_row: { cue: 'Palms facing forward • Squeeze lower lats', concentric: 'PALMS UP', eccentric: 'EXTEND', tag: 'UNDERHAND' },
  pullover: { cue: 'Flat on floor • Deep arc stretch behind head', concentric: 'PULL OVER', eccentric: 'STRETCH', tag: 'FLOOR ARC' },
  rdl: { cue: 'Soft knees • Slide DBs down thighs, hinge hips', concentric: 'HIP DRIVE', eccentric: 'HINGE', tag: 'POSTERIOR' },
  // Chest
  floor_press: { cue: 'Wide 45° elbows • Touch triceps lightly on mat', concentric: 'PRESS UP', eccentric: 'TOUCH MAT', tag: 'FLOOR PRESS' },
  chest_fly: { cue: 'Arms wide • Hug dumbbells together over chest', concentric: 'HUG IN', eccentric: 'OPEN WIDE', tag: 'CHEST FLY' },
  squeeze_press: { cue: 'Clamp DBs tightly together • Inner chest burn', concentric: 'SQUEEZE', eccentric: 'LOWER', tag: 'PINCH PRESS' },
  wide_pushup: { cue: 'Hands wide on floor • Deep stretch pec rep', concentric: 'PUSH UP', eccentric: 'STRETCH', tag: 'WIDE HANDS' },
  pushup: { cue: 'Plank body line • Chest close to mat, lock out', concentric: 'PUSH UP', eccentric: 'LOWER', tag: 'CLASSIC' },
  // Biceps
  supinated_curl: { cue: 'Both arms together • Palms up & squeeze peak', concentric: 'CURL UP', eccentric: 'LOWER', tag: 'BOTH ARMS' },
  alt_curl: { cue: 'Left up, right down • Zero body swing', concentric: 'ALT CURL', eccentric: 'SWITCH', tag: 'ALTERNATING' },
  hammer_curl: { cue: 'Thumbs up vertical grip • Brachialis + forearm', concentric: 'HAMMER', eccentric: 'CONTROL', tag: 'NEUTRAL GRIP' },
  concentration_curl: { cue: 'Elbow pinned on inner thigh • Slow peak curl', concentric: 'ISOLATE', eccentric: 'SLOW DROP', tag: 'INNER THIGH' },
  zottman_curl: { cue: 'Curl palms-up • Flip at top • Lower palms-down', concentric: 'PALMS UP', eccentric: 'FLIP DOWN', tag: 'TWIST + REV' },
  cross_hammer: { cue: 'Curl diagonally across chest to opposite shoulder', concentric: 'CROSS UP', eccentric: 'RETURN', tag: 'DIAGONAL X' },
  // Triceps
  overhead_tricep: { cue: 'Standing tall • Elbows high, stretch behind head', concentric: 'EXTEND UP', eccentric: 'DEEP DROP', tag: 'OVERHEAD' },
  skull_crusher: { cue: 'Flat on floor • Bend elbows beside temples', concentric: 'LOCK OUT', eccentric: 'TEMPLES', tag: 'FLOOR SKULL' },
  close_grip_floor: { cue: 'DBs close & elbows tucked tight against ribs', concentric: 'PRESS UP', eccentric: 'ELBOWS IN', tag: 'TUCKED GRIP' },
  kickback: { cue: 'Hinge flat • Upper arm fixed, kick forearm back', concentric: 'KICK BACK', eccentric: 'BEND 90°', tag: 'LOCKOUT' },
  diamond_pushup: { cue: 'Thumbs & index form diamond under chest', concentric: 'TRICEP UP', eccentric: 'LOWER', tag: 'DIAMOND' },
  // Legs
  goblet_squat: { cue: 'Hold 1 DB at chest • Deep tall squat', concentric: 'DRIVE UP', eccentric: 'SIT DEEP', tag: 'GOBLET' },
  split_squat: { cue: 'Fixed split stance • Drop back knee vertically', concentric: 'PUSH UP', eccentric: 'DROP LOW', tag: 'STATIC SPLIT' },
  reverse_lunge: { cue: 'Dynamic step backward • Drive front heel up', concentric: 'STEP IN', eccentric: 'STEP BACK', tag: 'STEP BACK' },
  sumo_squat: { cue: 'Super-wide stance • Toes out, DB low center', concentric: 'STAND UP', eccentric: 'WIDE DEEP', tag: 'WIDE SUMO' },
  calf_raise: { cue: 'Rise high onto toes • Pause 1s peak squeeze', concentric: 'RISE HIGH', eccentric: 'STRETCH', tag: 'HEEL LIFT' },
  // Abs / Core
  core_raise: { cue: 'Lower back flat • Raise straight legs slowly', concentric: 'LIFT LEGS', eccentric: 'LOWER', tag: 'LOWER ABS' },
  core_crunch: { cue: 'Curl shoulders off mat • Exhale hard on peak', concentric: 'CRUNCH', eccentric: 'RETURN', tag: 'UPPER ABS' },
  plank: { cue: 'Brace abs & glutes • Steady breathing hold', concentric: 'HOLD', eccentric: 'BRACE', tag: 'ISOMETRIC' },
  side_plank: { cue: 'Drive hips high • Keep torso razor straight', concentric: 'HIP UP', eccentric: 'BRACE', tag: 'OBLIQUES' },
  russian_twist: { cue: 'Lean back slightly • Rotate DB side to side', concentric: 'TWIST', eccentric: 'CENTER', tag: 'ROTATION' },
  bicycle_crunch: { cue: 'Opposite elbow to knee • Extend other leg', concentric: 'CRUNCH', eccentric: 'SWITCH', tag: 'ALT CORE' },
  flutter_kick: { cue: 'Lower back glued • Fast controlled low kicks', concentric: 'KICK', eccentric: 'HOVER', tag: 'FLUTTER' },
  // Cardio
  jumping_jack: { cue: 'Light on toes • Sweep arms high overhead', concentric: 'JUMP OUT', eccentric: 'JUMP IN', tag: 'FULL BODY' },
  high_knees: { cue: 'Drive knees to hip height • Pump arms fast', concentric: 'DRIVE UP', eccentric: 'SWITCH', tag: 'FAST PACE' },
  mountain_climber: { cue: 'Strong plank • Drive knees fast to chest', concentric: 'KNEE IN', eccentric: 'SWITCH', tag: 'HIIT CORE' },
  burpee: { cue: 'Drop to floor plank • Explode into soft jump', concentric: 'EXPLODE', eccentric: 'DROP', tag: 'EXPLOSIVE' },
  shadow_box: { cue: 'Crisp jab-cross combos • Snap back to guard', concentric: 'PUNCH', eccentric: 'GUARD', tag: 'BOXING' },
  carry: { cue: 'Tall posture • Packed shoulders, brisk steps', concentric: 'WALK', eccentric: 'BRACE', tag: 'LOADED' },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function tempoWave(cycle: number): { t: number; phase: 'concentric' | 'squeeze' | 'eccentric' } {
  const c = ((cycle % 1) + 1) % 1;
  if (c < 0.36) {
    const u = c / 0.36;
    return { t: 0.5 - 0.5 * Math.cos(u * Math.PI), phase: 'concentric' };
  }
  if (c < 0.5) return { t: 1, phase: 'squeeze' };
  const u = (c - 0.5) / 0.5;
  return { t: 0.5 + 0.5 * Math.cos(u * Math.PI), phase: 'eccentric' };
}

interface Pt {
  x: number;
  y: number;
}

function limbEnd(origin: Pt, angleDeg: number, len: number): Pt {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: origin.x + Math.cos(rad) * len, y: origin.y + Math.sin(rad) * len };
}

const BODY_FILL = '#24242e';
const BODY_HI = '#f4f4f5';
const BODY_DIM = '#71717a';
const SHORTS_FILL = '#1e293b';

function DumbbellProp({ x, y, angle = 0, color = '#a3e635', scale = 1 }: { x: number; y: number; angle?: number; color?: string; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      <line x1={-10} y1={0} x2={10} y2={0} stroke="#cbd5e1" strokeWidth={3.6} strokeLinecap="round" />
      <rect x={-13.5} y={-6.5} width={5.8} height={13} rx={2} fill={color} stroke="#09090b" strokeWidth={1} />
      <rect x={7.7} y={-6.5} width={5.8} height={13} rx={2} fill={color} stroke="#09090b" strokeWidth={1} />
      <line x1={-11.5} y1={-4.5} x2={-11.5} y2={1} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round" />
      <line x1={9.7} y1={-4.5} x2={9.7} y2={1} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round" />
    </g>
  );
}

function MuscleGlow({ cx, cy, r, power, color }: { cx: number; cy: number; r: number; power: number; color: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + power * 5.5} fill={color} opacity={0.14 + power * 0.25} />
      <circle cx={cx} cy={cy} r={r * 0.62 + power * 2.2} fill={color} opacity={0.28 + power * 0.42} />
    </g>
  );
}

function FrontAthleteBase({ legSpread = 12, leanY = 0 }: { legSpread?: number; leanY?: number }) {
  return (
    <g>
      <ellipse cx={120} cy={156} rx={36 + legSpread * 0.4} ry={5} fill="#000" opacity={0.55} />
      <ellipse cx={120 - legSpread - 2} cy={154} rx={8.5} ry={3.5} fill="#3f3f46" />
      <ellipse cx={120 + legSpread + 2} cy={154} rx={8.5} ry={3.5} fill="#3f3f46" />
      <line x1={120 - legSpread + 2} y1={112 + leanY} x2={120 - legSpread - 1} y2={152} stroke="#52525b" strokeWidth={9.5} strokeLinecap="round" />
      <line x1={120 + legSpread - 2} y1={112 + leanY} x2={120 + legSpread + 1} y2={152} stroke="#52525b" strokeWidth={9.5} strokeLinecap="round" />
      <path d={`M104 ${102 + leanY} L136 ${102 + leanY} L138 ${122 + leanY} L122 ${122 + leanY} L120 ${112 + leanY} L118 ${122 + leanY} L102 ${122 + leanY} Z`} fill={SHORTS_FILL} stroke="#475569" strokeWidth={1.2} />
      <path d={`M96 ${64 + leanY} Q120 ${55 + leanY} 144 ${64 + leanY} L136 ${104 + leanY} L104 ${104 + leanY} Z`} fill={BODY_FILL} stroke={BODY_HI} strokeOpacity={0.62} strokeWidth={1.6} />
      <path d={`M106 ${75 + leanY} Q120 ${79 + leanY} 134 ${75 + leanY}`} fill="none" stroke="#52525b" strokeWidth={1.2} />
      <rect x={115} y={50 + leanY} width={10} height={11} rx={3} fill="#d4d4d8" />
      <circle cx={120} cy={41 + leanY} r={10.5} fill={BODY_HI} />
      <path d={`M111 ${37 + leanY} Q120 ${27 + leanY} 129 ${37 + leanY}`} fill="#18181b" />
    </g>
  );
}

function SideAthleteBase({ hipX = 112, shX = 114 }: { hipX?: number; shX?: number }) {
  return (
    <g>
      <ellipse cx={116} cy={156} rx={30} ry={4.5} fill="#000" opacity={0.55} />
      <ellipse cx={118} cy={154} rx={10} ry={3.5} fill="#3f3f46" />
      <line x1={hipX - 2} y1={110} x2={114} y2={152} stroke="#52525b" strokeWidth={9.5} strokeLinecap="round" />
      <line x1={hipX + 4} y1={110} x2={120} y2={152} stroke="#71717a" strokeWidth={9.5} strokeLinecap="round" />
      <rect x={hipX - 10} y={102} width={22} height={19} rx={6} fill={SHORTS_FILL} stroke="#475569" strokeWidth={1.2} />
      <line x1={hipX} y1={104} x2={shX} y2={62} stroke={BODY_FILL} strokeWidth={22} strokeLinecap="round" />
      <line x1={hipX} y1={104} x2={shX} y2={62} stroke={BODY_HI} strokeOpacity={0.32} strokeWidth={23} strokeLinecap="round" />
      <rect x={shX - 4} y={48} width={9} height={11} rx={3} fill="#d4d4d8" />
      <circle cx={shX + 1} cy={40} r={10.5} fill={BODY_HI} />
      <path d={`M${shX - 8} 36 Q${shX + 1} 26 ${shX + 10} 36`} fill="#18181b" />
    </g>
  );
}

export function ExerciseAnimation({
  exercise,
  compact = false,
  autoPlay = true,
}: {
  exercise?: Pick<Exercise, 'id' | 'name' | 'primaryMuscle' | 'equipment' | 'category'>;
  compact?: boolean;
  autoPlay?: boolean;
}) {
  const kind = useMemo(() => resolveAnimationKind(exercise), [exercise]);
  const theme = useMemo(() => getThemeColor(exercise), [exercise]);
  const meta = ANIM_LABELS[kind];
  const [playing, setPlaying] = useState(autoPlay);
  const [slowMo, setSlowMo] = useState(false);
  const [progress, setProgress] = useState(autoPlay ? 0 : 0.36);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTimeRef.current = 0;
      return;
    }
    const periodMs = slowMo ? 4600 : 2400;
    const loop = (now: number) => {
      if (lastTimeRef.current) {
        const dt = now - lastTimeRef.current;
        setProgress((p) => (p + dt / periodMs) % 1);
      }
      lastTimeRef.current = now;
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTimeRef.current = 0;
    };
  }, [playing, slowMo]);

  const { t, phase } = tempoWave(progress);
  const P = theme.primary;
  const S = theme.secondary;
  const strokeW = 7.2;
  const headR = 10.5;

  const renderRig = () => {
    switch (kind) {
      // ==================== MONDAY • SHOULDERS (6 UNIQUE) ====================
      case 'standing_ohp': {
        const lEl = limbEnd({ x: 96, y: 66 }, lerp(165, -105, t), 24);
        const rEl = limbEnd({ x: 144, y: 66 }, lerp(15, -75, t), 24);
        const lHand = { x: lerp(80, 96, t), y: lerp(62, 18, t) };
        const rHand = { x: lerp(160, 144, t), y: lerp(62, 18, t) };
        return (
          <>
            <FrontAthleteBase />
            <line x1={96} y1={62} x2={96} y2={16} stroke={P} strokeOpacity={0.35} strokeWidth={1.6} strokeDasharray="3 3" />
            <line x1={144} y1={62} x2={144} y2={16} stroke={P} strokeOpacity={0.35} strokeWidth={1.6} strokeDasharray="3 3" />
            <MuscleGlow cx={96} cy={65} r={10} power={t} color={P} />
            <MuscleGlow cx={144} cy={65} r={10} power={t} color={P} />
            <polyline points={`96,66 ${lEl.x},${lEl.y} ${lHand.x},${lHand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`144,66 ${rEl.x},${rEl.y} ${rHand.x},${rHand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={lHand.x} y={lHand.y} angle={0} color={P} scale={0.95} />
            <DumbbellProp x={rHand.x} y={rHand.y} angle={0} color={P} scale={0.95} />
          </>
        );
      }

      case 'arnold_press': {
        // Start with elbows IN FRONT of face, sweep OUTWARD then PRESS UP!
        const lHand = { x: lerp(108, 92, t), y: lerp(60, 19, t) };
        const rHand = { x: lerp(132, 148, t), y: lerp(60, 19, t) };
        const lEl = { x: lerp(104, 84, t), y: lerp(88, 52, t) };
        const rEl = { x: lerp(136, 156, t), y: lerp(88, 52, t) };
        const rot = lerp(90, 0, t);
        return (
          <>
            <FrontAthleteBase />
            <path d="M108 60 Q72 48 92 19" fill="none" stroke={S} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 3" />
            <path d="M132 60 Q168 48 148 19" fill="none" stroke={S} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 3" />
            <MuscleGlow cx={96} cy={65} r={10} power={t} color={P} />
            <MuscleGlow cx={144} cy={65} r={10} power={t} color={P} />
            <polyline points={`96,66 ${lEl.x},${lEl.y} ${lHand.x},${lHand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`144,66 ${rEl.x},${rEl.y} ${rHand.x},${rHand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={lHand.x} y={lHand.y} angle={rot} color={t > 0.5 ? P : S} scale={0.92} />
            <DumbbellProp x={rHand.x} y={rHand.y} angle={-rot} color={t > 0.5 ? P : S} scale={0.92} />
            <text x={188} y={40} fill={S} fontSize={7.8} fontWeight={800} textAnchor="middle">↻ ROTATE</text>
          </>
        );
      }

      case 'lateral_raise': {
        const lHand = limbEnd({ x: 96, y: 66 }, lerp(102, 182, t), 46);
        const rHand = limbEnd({ x: 144, y: 66 }, lerp(78, -2, t), 46);
        return (
          <>
            <FrontAthleteBase />
            <path d="M86 112 A46 46 0 0 1 50 64" fill="none" stroke={P} strokeOpacity={0.38} strokeWidth={1.8} strokeDasharray="3 4" />
            <path d="M154 112 A46 46 0 0 0 190 64" fill="none" stroke={P} strokeOpacity={0.38} strokeWidth={1.8} strokeDasharray="3 4" />
            <MuscleGlow cx={96} cy={65} r={10} power={t} color={P} />
            <MuscleGlow cx={144} cy={65} r={10} power={t} color={P} />
            <line x1={96} y1={66} x2={lHand.x} y2={lHand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1={144} y1={66} x2={rHand.x} y2={rHand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <DumbbellProp x={lHand.x} y={lHand.y} angle={90} color={P} scale={0.9} />
            <DumbbellProp x={rHand.x} y={rHand.y} angle={90} color={P} scale={0.9} />
          </>
        );
      }

      case 'front_raise': {
        const hand = limbEnd({ x: 116, y: 64 }, lerp(88, 0, t), 46);
        return (
          <>
            <SideAthleteBase hipX={112} shX={114} />
            <path d="M118 110 A46 46 0 0 0 162 64" fill="none" stroke={P} strokeOpacity={0.42} strokeWidth={1.8} strokeDasharray="3 4" />
            <MuscleGlow cx={116} cy={64} r={10} power={t} color={P} />
            <line x1={116} y1={64} x2={hand.x} y2={hand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={90} color={P} scale={0.92} />
          </>
        );
      }

      case 'rear_delt_fly': {
        const hand = limbEnd({ x: 136, y: 70 }, lerp(95, 16, t), 40);
        return (
          <>
            <ellipse cx={116} cy={156} rx={36} ry={4.5} fill="#000" opacity={0.55} />
            <polyline points="96,98 118,124 114,152" fill="none" stroke="#52525b" strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={96} y1={98} x2={136} y2={70} stroke={BODY_FILL} strokeWidth={21} strokeLinecap="round" />
            <line x1={96} y1={98} x2={136} y2={70} stroke={BODY_HI} strokeOpacity={0.35} strokeWidth={22} strokeLinecap="round" />
            <MuscleGlow cx={130} cy={69} r={10} power={t} color={P} />
            <path d="M132 110 A40 40 0 0 0 175 81" fill="none" stroke={P} strokeOpacity={0.42} strokeWidth={1.8} strokeDasharray="3 3" />
            <circle cx={150} cy={58} r={headR} fill={BODY_HI} />
            <line x1={136} y1={70} x2={hand.x} y2={hand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={0} color={P} scale={0.9} />
          </>
        );
      }

      case 'shrug': {
        const lift = -t * 11;
        return (
          <>
            <FrontAthleteBase />
            <path d="M108 58 L108 42" stroke={P} strokeWidth={2} strokeOpacity={0.55} strokeDasharray="2 2" />
            <path d="M132 58 L132 42" stroke={P} strokeWidth={2} strokeOpacity={0.55} strokeDasharray="2 2" />
            <MuscleGlow cx={108} cy={58 + lift * 0.6} r={9.5} power={t} color={P} />
            <MuscleGlow cx={132} cy={58 + lift * 0.6} r={9.5} power={t} color={P} />
            <line x1={96} y1={66 + lift} x2={88} y2={116 + lift} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1={144} y1={66 + lift} x2={152} y2={116 + lift} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <DumbbellProp x={88} y={116 + lift} angle={90} color={P} scale={0.95} />
            <DumbbellProp x={152} y={116 + lift} angle={90} color={P} scale={0.95} />
          </>
        );
      }

      // ==================== TUESDAY • BACK (5 UNIQUE + SHRUG) ====================
      case 'bent_row': {
        const hand = { x: lerp(142, 118, t), y: lerp(128, 86, t) };
        const elbow = { x: lerp(138, 100, t), y: lerp(98, 62, t) };
        return (
          <>
            <ellipse cx={116} cy={156} rx={36} ry={4.5} fill="#000" opacity={0.55} />
            <polyline points="94,98 118,124 114,152" fill="none" stroke="#52525b" strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={94} y1={98} x2={136} y2={70} stroke={BODY_FILL} strokeWidth={21} strokeLinecap="round" />
            <line x1={94} y1={98} x2={136} y2={70} stroke={BODY_HI} strokeOpacity={0.35} strokeWidth={22} strokeLinecap="round" />
            <MuscleGlow cx={114} cy={80} r={10} power={t} color={P} />
            <circle cx={150} cy={58} r={headR} fill={BODY_HI} />
            <polyline points={`136,70 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={0} color={P} scale={0.95} />
            <text x={184} y={108} fill={P} fontSize={7.8} fontWeight={800} textAnchor="middle">2 ARMS</text>
          </>
        );
      }

      case 'single_arm_row': {
        const hand = { x: lerp(134, 114, t), y: lerp(132, 82, t) };
        const elbow = { x: lerp(134, 96, t), y: lerp(102, 58, t) };
        return (
          <>
            <ellipse cx={118} cy={156} rx={42} ry={4.5} fill="#000" opacity={0.55} />
            {/* Wide staggered stance */}
            <polyline points="92,98 138,118 144,152" fill="none" stroke="#71717a" strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={92} y1={98} x2={78} y2={152} stroke="#52525b" strokeWidth={9} strokeLinecap="round" />
            {/* Free arm braced cleanly on front knee! */}
            <line x1={134} y1={72} x2={138} y2={116} stroke="#94a3b8" strokeWidth={6} strokeLinecap="round" />
            <circle cx={138} cy={116} r={4.5} fill={S} />
            <line x1={92} y1={98} x2={134} y2={72} stroke={BODY_HI} strokeOpacity={0.65} strokeWidth={13} strokeLinecap="round" />
            <MuscleGlow cx={112} cy={80} r={10} power={t} color={P} />
            <circle cx={150} cy={60} r={headR} fill={BODY_HI} />
            <polyline points={`132,74 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={90} color={P} scale={0.95} />
            <text x={182} y={118} fill={S} fontSize={7.2} fontWeight={700} textAnchor="middle">HAND ON</text>
            <text x={182} y={127} fill={S} fontSize={7.2} fontWeight={700} textAnchor="middle">KNEE</text>
          </>
        );
      }

      case 'underhand_row': {
        const hand = { x: lerp(140, 114, t), y: lerp(126, 92, t) };
        const elbow = { x: lerp(136, 96, t), y: lerp(96, 66, t) };
        return (
          <>
            <ellipse cx={116} cy={156} rx={36} ry={4.5} fill="#000" opacity={0.55} />
            <polyline points="94,98 118,124 114,152" fill="none" stroke="#52525b" strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={94} y1={98} x2={136} y2={70} stroke={BODY_HI} strokeOpacity={0.55} strokeWidth={15} strokeLinecap="round" />
            <MuscleGlow cx={106} cy={88} r={10.5} power={t} color={S} />
            <circle cx={150} cy={58} r={headR} fill={BODY_HI} />
            <polyline points={`136,70 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={S} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={180} color={S} scale={0.95} />
            <text x={182} y={102} fill={S} fontSize={7.5} fontWeight={800} textAnchor="middle">PALMS</text>
            <text x={182} y={112} fill={S} fontSize={7.5} fontWeight={800} textAnchor="middle">FORWARD</text>
          </>
        );
      }

      case 'pullover': {
        const ang = lerp(-152, -78, t);
        const hand = limbEnd({ x: 102, y: 120 }, ang, 46);
        return (
          <>
            <line x1={34} y1={136} x2={206} y2={136} stroke={P} strokeOpacity={0.42} strokeWidth={5} strokeLinecap="round" />
            <line x1={82} y1={126} x2={148} y2={126} stroke={BODY_HI} strokeOpacity={0.5} strokeWidth={15} strokeLinecap="round" />
            <polyline points="148,126 168,98 184,128" fill="none" stroke="#71717a" strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />
            <MuscleGlow cx={108} cy={120} r={11} power={t} color={P} />
            <path d="M61 98 A46 46 0 0 1 112 75" fill="none" stroke={P} strokeOpacity={0.48} strokeWidth={2} strokeDasharray="3 4" />
            <circle cx={68} cy={122} r={headR} fill={BODY_HI} />
            <line x1={102} y1={120} x2={hand.x} y2={hand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={0} color={P} scale={1.0} />
          </>
        );
      }

      case 'rdl': {
        const hip = { x: lerp(92, 114, t), y: lerp(92, 100, t) };
        const sh = { x: lerp(142, 116, t), y: lerp(68, 56, t) };
        const hand = { x: lerp(138, 126, t), y: lerp(128, 108, t) };
        return (
          <>
            <line x1={40} y1={154} x2={204} y2={154} stroke="#3f3f46" strokeWidth={3} strokeLinecap="round" />
            <polyline points={`${hip.x},${hip.y} ${lerp(118, 116, t)},126 118,150`} fill="none" stroke="#71717a" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={hip.x} y1={hip.y} x2={sh.x} y2={sh.y} stroke={BODY_HI} strokeWidth={14} strokeLinecap="round" />
            <MuscleGlow cx={(hip.x + sh.x) / 2} cy={(hip.y + sh.y) / 2} r={10} power={t} color={P} />
            <circle cx={sh.x + (1 - t) * 12} cy={sh.y - 16} r={headR} fill={BODY_HI} />
            <line x1={sh.x} y1={sh.y} x2={hand.x} y2={hand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={0} color={P} scale={1.0} />
          </>
        );
      }

      // ==================== WEDNESDAY • CHEST (5 UNIQUE) ====================
      case 'floor_press': {
        const dbY = lerp(110, 60, t);
        const elbow = { x: lerp(96, 110, t), y: lerp(124, 86, t) };
        return (
          <>
            <line x1={34} y1={136} x2={206} y2={136} stroke={P} strokeOpacity={0.45} strokeWidth={5} strokeLinecap="round" />
            <line x1={82} y1={126} x2={148} y2={126} stroke={BODY_HI} strokeOpacity={0.5} strokeWidth={15} strokeLinecap="round" />
            <polyline points="148,126 168,98 184,128" fill="none" stroke="#71717a" strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />
            <MuscleGlow cx={112} cy={120} r={10.5} power={t} color={P} />
            <circle cx={68} cy={122} r={headR} fill={BODY_HI} />
            <polyline points={`104,124 ${elbow.x},${elbow.y} 112,${dbY}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={112} y={dbY} angle={0} color={P} scale={1.05} />
          </>
        );
      }

      case 'chest_fly': {
        const lHand = limbEnd({ x: 96, y: 84 }, lerp(176, 112, t), 44);
        const rHand = limbEnd({ x: 144, y: 84 }, lerp(4, 68, t), 44);
        return (
          <>
            {/* Top-down mat outline */}
            <rect x={82} y={32} width={76} height={116} rx={12} fill="#18181f" stroke={P} strokeOpacity={0.3} strokeWidth={1.6} />
            <FrontAthleteBase />
            <path d="M52 87 Q76 122 104 126" fill="none" stroke={P} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 3" />
            <path d="M188 87 Q164 122 136 126" fill="none" stroke={P} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 3" />
            <MuscleGlow cx={120} cy={78} r={13} power={t} color={P} />
            <line x1={96} y1={72} x2={lHand.x} y2={lHand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1={144} y1={72} x2={rHand.x} y2={rHand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <DumbbellProp x={lHand.x} y={lHand.y} angle={90} color={P} scale={0.9} />
            <DumbbellProp x={rHand.x} y={rHand.y} angle={90} color={P} scale={0.9} />
          </>
        );
      }

      case 'squeeze_press': {
        const dbY = lerp(108, 60, t);
        return (
          <>
            <line x1={34} y1={136} x2={206} y2={136} stroke={P} strokeOpacity={0.45} strokeWidth={5} strokeLinecap="round" />
            <line x1={82} y1={126} x2={148} y2={126} stroke={BODY_HI} strokeOpacity={0.5} strokeWidth={15} strokeLinecap="round" />
            <polyline points="148,126 168,98 184,128" fill="none" stroke="#71717a" strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />
            <MuscleGlow cx={112} cy={120} r={12} power={t} color={S} />
            <circle cx={68} cy={122} r={headR} fill={BODY_HI} />
            <line x1={112} y1={122} x2={112} y2={dbY} stroke={BODY_HI} strokeWidth={strokeW + 1} strokeLinecap="round" />
            {/* TWO dumbbells clamped TIGHT together! */}
            <DumbbellProp x={105} y={dbY} angle={90} color={P} scale={0.92} />
            <DumbbellProp x={119} y={dbY} angle={90} color={S} scale={0.92} />
            <text x={112} y={dbY - 19} fill={S} fontSize={7.5} fontWeight={800} textAnchor="middle">CLAMPED!</text>
          </>
        );
      }

      case 'wide_pushup': {
        const drop = (1 - t) * 18;
        return (
          <>
            <line x1={30} y1={142} x2={210} y2={142} stroke={P} strokeOpacity={0.45} strokeWidth={4} strokeLinecap="round" />
            {/* Wide front-view pushup! */}
            <ellipse cx={120} cy={140} rx={24} ry={5} fill="#000" opacity={0.45} />
            <MuscleGlow cx={120} cy={88 + drop} r={14} power={t} color={P} />
            <rect x={92} y={76 + drop} width={56} height={24} rx={10} fill={BODY_FILL} stroke={BODY_HI} strokeWidth={1.6} />
            <circle cx={120} cy={62 + drop} r={headR} fill={BODY_HI} />
            {/* Hands SUPER WIDE */}
            <polyline points={`94,${86 + drop} ${66},${96 + drop * 0.5} 54,138`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`146,${86 + drop} ${174},${96 + drop * 0.5} 186,138`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <text x={120} y={158} fill={P} fontSize={7.8} fontWeight={800} textAnchor="middle">← WIDE HANDS →</text>
          </>
        );
      }

      case 'pushup': {
        const drop = (1 - t) * 22;
        return (
          <>
            <line x1={34} y1={138} x2={206} y2={138} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <line x1={62} y1={128} x2={150} y2={80 + drop} stroke={BODY_HI} strokeWidth={11.5} strokeLinecap="round" />
            <MuscleGlow cx={148} cy={80 + drop} r={10} power={t} color={P} />
            <circle cx={168} cy={72 + drop} r={headR} fill={BODY_HI} />
            <polyline points={`150,${80 + drop} ${140},${106 + drop * 0.5} 154,132`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      }

      // ==================== THURSDAY • BICEPS (6 UNIQUE) ====================
      case 'supinated_curl': {
        const lHand = { x: lerp(88, 97, t), y: lerp(124, 67, t) };
        const rHand = { x: lerp(152, 143, t), y: lerp(124, 67, t) };
        return (
          <>
            <FrontAthleteBase />
            <path d="M88 124 Q70 95 97 67" fill="none" stroke={P} strokeOpacity={0.42} strokeWidth={1.8} strokeDasharray="3 4" />
            <path d="M152 124 Q170 95 143 67" fill="none" stroke={P} strokeOpacity={0.42} strokeWidth={1.8} strokeDasharray="3 4" />
            <MuscleGlow cx={94} cy={80} r={9.5} power={t} color={P} />
            <MuscleGlow cx={146} cy={80} r={9.5} power={t} color={P} />
            <polyline points={`96,66 92,94 ${lHand.x},${lHand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`144,66 148,94 ${rHand.x},${rHand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={lHand.x} y={lHand.y} angle={lerp(75, 0, t)} color={P} scale={0.95} />
            <DumbbellProp x={rHand.x} y={rHand.y} angle={lerp(-75, 0, t)} color={P} scale={0.95} />
          </>
        );
      }

      case 'alt_curl': {
        const waveL = 0.5 - 0.5 * Math.cos(progress * Math.PI * 2);
        const waveR = 0.5 + 0.5 * Math.cos(progress * Math.PI * 2);
        const lHand = { x: lerp(88, 99, waveL), y: lerp(124, 66, waveL) };
        const rHand = { x: lerp(152, 141, waveR), y: lerp(124, 66, waveR) };
        return (
          <>
            <FrontAthleteBase />
            <text x={72} y={54} fill={waveL > 0.55 ? P : '#52525b'} fontSize={9} fontWeight={800} textAnchor="middle">L</text>
            <text x={168} y={54} fill={waveR > 0.55 ? P : '#52525b'} fontSize={9} fontWeight={800} textAnchor="middle">R</text>
            <MuscleGlow cx={94} cy={80} r={9.5} power={waveL} color={P} />
            <MuscleGlow cx={146} cy={80} r={9.5} power={waveR} color={P} />
            <polyline points={`96,66 92,94 ${lHand.x},${lHand.y}`} fill="none" stroke={waveL > 0.5 ? BODY_HI : '#a1a1aa'} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`144,66 148,94 ${rHand.x},${rHand.y}`} fill="none" stroke={waveR > 0.5 ? BODY_HI : '#a1a1aa'} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={lHand.x} y={lHand.y} angle={lerp(75, 0, waveL)} color={waveL > 0.55 ? P : S} scale={0.95} />
            <DumbbellProp x={rHand.x} y={rHand.y} angle={lerp(-75, 0, waveR)} color={waveR > 0.55 ? P : S} scale={0.95} />
          </>
        );
      }

      case 'hammer_curl': {
        const elbow = { x: 118, y: 92 };
        const hand = limbEnd(elbow, lerp(85, -45, t), 32);
        return (
          <>
            <SideAthleteBase hipX={112} shX={114} />
            <path d="M121 124 A32 32 0 0 0 141 69" fill="none" stroke={S} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 4" />
            <MuscleGlow cx={123} cy={80} r={9.5} power={t} color={P} />
            <circle cx={lerp(120, 130, t)} cy={lerp(106, 82, t)} r={5 + t * 2.5} fill={S} opacity={0.22 + t * 0.35} />
            <polyline points={`115,65 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={90} color={P} scale={1.0} />
            <text x={178} y={62} fill={S} fontSize={8} fontWeight={800} textAnchor="middle">THUMB UP</text>
          </>
        );
      }

      case 'concentration_curl': {
        const elbow = { x: 134, y: 112 };
        const hand = limbEnd(elbow, lerp(82, -108, t), 28);
        return (
          <>
            <ellipse cx={120} cy={156} rx={38} ry={4.5} fill="#000" opacity={0.55} />
            <line x1={76} y1={124} x2={108} y2={124} stroke="#3f3f46" strokeWidth={5} strokeLinecap="round" />
            <polyline points="98,120 138,118 144,152" fill="none" stroke="#52525b" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="92,120 86,152" fill="none" stroke="#3f3f46" strokeWidth={9} strokeLinecap="round" />
            <rect x={86} y={108} width={22} height={18} rx={6} fill={SHORTS_FILL} stroke="#475569" strokeWidth={1.2} />
            <line x1={96} y1={114} x2={116} y2={74} stroke={BODY_HI} strokeOpacity={0.62} strokeWidth={15} strokeLinecap="round" />
            <circle cx={124} cy={58} r={headR} fill={BODY_HI} />
            <circle cx={134} cy={114} r={5} fill="none" stroke={S} strokeWidth={1.6} strokeDasharray="2 2" />
            <MuscleGlow cx={127} cy={96} r={10.5} power={t} color={P} />
            <polyline points={`116,74 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={0} color={P} scale={0.95} />
            <text x={180} y={118} fill={S} fontSize={7.5} fontWeight={800} textAnchor="middle">ELBOW</text>
            <text x={180} y={128} fill={S} fontSize={7.5} fontWeight={800} textAnchor="middle">PINNED</text>
          </>
        );
      }

      case 'zottman_curl': {
        const isGoingDown = phase === 'eccentric';
        const isFlip = phase === 'squeeze';
        const elbow = { x: 118, y: 92 };
        const hand = limbEnd(elbow, lerp(82, -48, t), 31);
        const gripColor = isGoingDown ? S : P;
        const dbAngle = isFlip ? lerp(0, 180, (progress - 0.36) / 0.14) : isGoingDown ? 180 : 0;
        return (
          <>
            <SideAthleteBase hipX={112} shX={114} />
            <path d="M122 123 A31 31 0 0 0 139 69" fill="none" stroke={gripColor} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="3 4" />
            <MuscleGlow cx={121} cy={80} r={9.5} power={isGoingDown ? 0.2 : t} color={P} />
            {isGoingDown && <circle cx={lerp(130, 122, 1 - t)} cy={lerp(80, 106, 1 - t)} r={10} fill={S} opacity={0.45} />}
            <polyline points={`115,65 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={isGoingDown ? S : BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={dbAngle} color={gripColor} scale={1.0} />
            <rect x={148} y={32} width={68} height={22} rx={6} fill={isFlip ? P : '#18181b'} stroke={gripColor} strokeWidth={1.2} />
            <text x={182} y={46} fill={isFlip ? '#09090b' : gripColor} fontSize={7.8} fontWeight={800} textAnchor="middle">
              {isFlip ? '↻ FLIP!' : isGoingDown ? 'PALMS DOWN' : 'PALMS UP'}
            </text>
          </>
        );
      }

      case 'cross_hammer': {
        const waveL = 0.5 - 0.5 * Math.cos(progress * Math.PI * 2);
        const waveR = 0.5 + 0.5 * Math.cos(progress * Math.PI * 2);
        const lHand = { x: lerp(90, 134, waveL), y: lerp(124, 72, waveL) };
        const rHand = { x: lerp(150, 106, waveR), y: lerp(124, 72, waveR) };
        return (
          <>
            <FrontAthleteBase />
            <line x1={90} y1={124} x2={134} y2={72} stroke={P} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 4" />
            <line x1={150} y1={124} x2={106} y2={72} stroke={S} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 4" />
            <MuscleGlow cx={94} cy={80} r={9} power={waveL} color={P} />
            <MuscleGlow cx={146} cy={80} r={9} power={waveR} color={S} />
            <polyline points={`96,66 93,95 ${lHand.x},${lHand.y}`} fill="none" stroke={waveL > 0.5 ? BODY_HI : '#a1a1aa'} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`144,66 147,95 ${rHand.x},${rHand.y}`} fill="none" stroke={waveR > 0.5 ? BODY_HI : '#a1a1aa'} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={lHand.x} y={lHand.y} angle={lerp(80, 42, waveL)} color={waveL > 0.55 ? P : '#94a3b8'} scale={0.92} />
            <DumbbellProp x={rHand.x} y={rHand.y} angle={lerp(-80, -42, waveR)} color={waveR > 0.55 ? S : '#94a3b8'} scale={0.92} />
          </>
        );
      }

      // ==================== FRIDAY • TRICEPS (5 UNIQUE) ====================
      case 'overhead_tricep': {
        const elbow = { x: 114, y: 36 };
        const hand = limbEnd(elbow, lerp(155, -80, t), 26);
        return (
          <>
            <FrontAthleteBase />
            <MuscleGlow cx={106} cy={46} r={10} power={t} color={P} />
            <MuscleGlow cx={134} cy={46} r={10} power={t} color={P} />
            <polyline points={`100,64 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`140,64 ${elbow.x + 12},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={0} color={P} scale={1.0} />
          </>
        );
      }

      case 'skull_crusher': {
        const elbow = { x: 102, y: 84 };
        const hand = limbEnd(elbow, lerp(162, -90, t), 30);
        return (
          <>
            <line x1={34} y1={136} x2={206} y2={136} stroke={P} strokeOpacity={0.45} strokeWidth={5} strokeLinecap="round" />
            <line x1={82} y1={126} x2={148} y2={126} stroke={BODY_HI} strokeOpacity={0.5} strokeWidth={15} strokeLinecap="round" />
            <polyline points="148,126 168,98 184,128" fill="none" stroke="#71717a" strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={68} cy={122} r={headR} fill={BODY_HI} />
            <MuscleGlow cx={102} cy={104} r={10} power={t} color={P} />
            <path d="M74 94 A30 30 0 0 1 102 54" fill="none" stroke={P} strokeOpacity={0.48} strokeWidth={1.8} strokeDasharray="3 3" />
            <polyline points={`104,124 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={0} color={P} scale={0.95} />
          </>
        );
      }

      case 'close_grip_floor': {
        const dbY = lerp(108, 60, t);
        return (
          <>
            <line x1={34} y1={136} x2={206} y2={136} stroke={P} strokeOpacity={0.45} strokeWidth={5} strokeLinecap="round" />
            <line x1={82} y1={126} x2={148} y2={126} stroke={BODY_HI} strokeOpacity={0.5} strokeWidth={15} strokeLinecap="round" />
            <polyline points="148,126 168,98 184,128" fill="none" stroke="#71717a" strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />
            <MuscleGlow cx={106} cy={102} r={10.5} power={t} color={S} />
            <circle cx={68} cy={122} r={headR} fill={BODY_HI} />
            <line x1={110} y1={122} x2={110} y2={dbY} stroke={S} strokeWidth={strokeW + 1} strokeLinecap="round" />
            <DumbbellProp x={110} y={dbY} angle={90} color={P} scale={1.0} />
            <text x={110} y={dbY - 18} fill={S} fontSize={7.5} fontWeight={800} textAnchor="middle">ELBOWS IN</text>
          </>
        );
      }

      case 'kickback': {
        const elbow = { x: 108, y: 76 };
        const hand = limbEnd(elbow, lerp(92, 180, t), 30);
        return (
          <>
            <ellipse cx={116} cy={156} rx={34} ry={4.5} fill="#000" opacity={0.55} />
            <polyline points="100,98 118,124 116,152" fill="none" stroke="#52525b" strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={100} y1={98} x2={136} y2={72} stroke={BODY_HI} strokeOpacity={0.65} strokeWidth={13} strokeLinecap="round" />
            <MuscleGlow cx={114} cy={70} r={10} power={t} color={P} />
            <path d="M108 106 A30 30 0 0 1 78 76" fill="none" stroke={P} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 3" />
            <circle cx={150} cy={58} r={headR} fill={BODY_HI} />
            <polyline points={`134,74 ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <DumbbellProp x={hand.x} y={hand.y} angle={0} color={P} scale={0.92} />
          </>
        );
      }

      case 'diamond_pushup': {
        const drop = (1 - t) * 18;
        return (
          <>
            <line x1={30} y1={142} x2={210} y2={142} stroke={P} strokeOpacity={0.45} strokeWidth={4} strokeLinecap="round" />
            <MuscleGlow cx={120} cy={88 + drop} r={13} power={t} color={P} />
            <rect x={94} y={76 + drop} width={52} height={24} rx={10} fill={BODY_FILL} stroke={BODY_HI} strokeWidth={1.6} />
            <circle cx={120} cy={62 + drop} r={headR} fill={BODY_HI} />
            {/* Hands tucked tightly in DIAMOND right under center */}
            <polyline points={`96,${86 + drop} ${98},${106 + drop * 0.5} 116,138`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`144,${86 + drop} ${142},${106 + drop * 0.5} 124,138`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polygon points="120,130 128,138 120,146 112,138" fill={P} opacity={0.85} />
            <text x={120} y={160} fill={P} fontSize={7.8} fontWeight={800} textAnchor="middle">◆ DIAMOND</text>
          </>
        );
      }

      // ==================== SATURDAY • LEGS (6 UNIQUE) ====================
      case 'goblet_squat': {
        const drop = (1 - t) * 28;
        return (
          <>
            <FrontAthleteBase legSpread={15} leanY={drop * 0.72} />
            <MuscleGlow cx={106} cy={126 + drop * 0.5} r={10} power={1 - t} color={P} />
            <MuscleGlow cx={134} cy={126 + drop * 0.5} r={10} power={1 - t} color={P} />
            {/* Single DB held vertically right at chest! */}
            <line x1={96} y1={66 + drop * 0.72} x2={114} y2={78 + drop * 0.72} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1={144} y1={66 + drop * 0.72} x2={126} y2={78 + drop * 0.72} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <DumbbellProp x={120} y={78 + drop * 0.72} angle={90} color={P} scale={1.08} />
          </>
        );
      }

      case 'split_squat': {
        const d = 1 - t;
        const hip = { x: 114, y: lerp(94, 120, d) };
        const fKnee = { x: lerp(132, 144, d), y: lerp(122, 120, d) };
        const bKnee = { x: lerp(92, 88, d), y: lerp(122, 146, d) };
        return (
          <>
            <ellipse cx={114} cy={156} rx={44} ry={4.5} fill="#000" opacity={0.55} />
            <line x1={114} y1={72} x2={114} y2={132} stroke={P} strokeOpacity={0.35} strokeWidth={1.6} strokeDasharray="3 3" />
            <polyline points={`${hip.x},${hip.y} ${bKnee.x},${bKnee.y} 66,150`} fill="none" stroke="#71717a" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`${hip.x},${hip.y} ${fKnee.x},${fKnee.y} 142,152`} fill="none" stroke={BODY_HI} strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <MuscleGlow cx={fKnee.x - 10} cy={hip.y + 8} r={10} power={d} color={P} />
            <line x1={hip.x} y1={hip.y} x2={114} y2={hip.y - 36} stroke={BODY_HI} strokeWidth={13} strokeLinecap="round" />
            <circle cx={116} cy={hip.y - 52} r={headR} fill={BODY_HI} />
            <DumbbellProp x={114} y={hip.y + 10} angle={90} color={P} scale={0.92} />
            <text x={178} y={108} fill={P} fontSize={7.5} fontWeight={800} textAnchor="middle">STRAIGHT</text>
            <text x={178} y={118} fill={P} fontSize={7.5} fontWeight={800} textAnchor="middle">DOWN</text>
          </>
        );
      }

      case 'reverse_lunge': {
        const d = 1 - t;
        const backFootX = lerp(112, 62, d);
        const hip = { x: lerp(120, 114, d), y: lerp(94, 118, d) };
        return (
          <>
            <ellipse cx={112} cy={156} rx={48} ry={4.5} fill="#000" opacity={0.55} />
            <path d="M112 150 Q88 134 62 150" fill="none" stroke={S} strokeOpacity={0.45} strokeWidth={1.8} strokeDasharray="3 3" />
            <polyline points={`${hip.x},${hip.y} ${lerp(116, 86, d)},${lerp(122, 145, d)} ${backFootX},150`} fill="none" stroke={S} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`${hip.x},${hip.y} 134,122 134,152`} fill="none" stroke={BODY_HI} strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
            <MuscleGlow cx={128} cy={hip.y + 8} r={10} power={d} color={P} />
            <line x1={hip.x} y1={hip.y} x2={hip.x + 2} y2={hip.y - 36} stroke={BODY_HI} strokeWidth={13} strokeLinecap="round" />
            <circle cx={hip.x + 4} cy={hip.y - 52} r={headR} fill={BODY_HI} />
            <DumbbellProp x={hip.x} y={hip.y + 10} angle={90} color={P} scale={0.9} />
            <text x={58} y={132} fill={S} fontSize={7.5} fontWeight={800} textAnchor="middle">← STEP</text>
          </>
        );
      }

      case 'sumo_squat': {
        const drop = (1 - t) * 26;
        return (
          <>
            {/* SUPER WIDE stance sumo squat */}
            <FrontAthleteBase legSpread={29} leanY={drop * 0.7} />
            <MuscleGlow cx={102} cy={126 + drop * 0.5} r={10.5} power={1 - t} color={P} />
            <MuscleGlow cx={138} cy={126 + drop * 0.5} r={10.5} power={1 - t} color={P} />
            <line x1={96} y1={68 + drop * 0.7} x2={120} y2={112 + drop * 0.7} stroke={BODY_HI} strokeWidth={strokeW - 1} strokeLinecap="round" />
            <line x1={144} y1={68 + drop * 0.7} x2={120} y2={112 + drop * 0.7} stroke={BODY_HI} strokeWidth={strokeW - 1} strokeLinecap="round" />
            <DumbbellProp x={120} y={116 + drop * 0.7} angle={90} color={P} scale={1.1} />
            <text x={120} y={24} fill={P} fontSize={7.8} fontWeight={800} textAnchor="middle">← WIDE STANCE →</text>
          </>
        );
      }

      case 'calf_raise': {
        const lift = t * 14;
        return (
          <>
            <line x1={58} y1={154} x2={182} y2={154} stroke="#3f3f46" strokeWidth={3.5} strokeLinecap="round" />
            <SideAthleteBase hipX={114} shX={114} />
            <path d="M148 148 L148 118" stroke={P} strokeOpacity={0.55} strokeWidth={2} strokeDasharray="3 3" />
            <MuscleGlow cx={116} cy={134 - lift * 0.6} r={9.5} power={t} color={P} />
            <DumbbellProp x={114} y={108 - lift} angle={90} color={P} scale={0.95} />
          </>
        );
      }

      // ==================== ABS & CORE ====================
      case 'core_raise': {
        const foot = limbEnd({ x: 118, y: 124 }, lerp(-6, -84, t), 46);
        return (
          <>
            <line x1={38} y1={136} x2={202} y2={136} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <line x1={68} y1={126} x2={118} y2={124} stroke={BODY_HI} strokeWidth={11} strokeLinecap="round" />
            <MuscleGlow cx={114} cy={118} r={11} power={t} color={P} />
            <circle cx={56} cy={118} r={headR} fill={BODY_HI} />
            <line x1={118} y1={124} x2={foot.x} y2={foot.y} stroke={BODY_HI} strokeWidth={strokeW + 1} strokeLinecap="round" />
          </>
        );
      }

      case 'core_crunch': {
        const sh = limbEnd({ x: 112, y: 122 }, lerp(192, 134, t), 40);
        return (
          <>
            <line x1={40} y1={138} x2={200} y2={138} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <polyline points="112,122 144,98 164,134" fill="none" stroke="#71717a" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={112} y1={122} x2={sh.x} y2={sh.y} stroke={BODY_HI} strokeWidth={12} strokeLinecap="round" />
            <MuscleGlow cx={108} cy={112} r={10} power={t} color={P} />
            <circle cx={sh.x - 10} cy={sh.y - 8} r={headR} fill={BODY_HI} />
          </>
        );
      }

      case 'plank': {
        const pulse = Math.abs(Math.sin(progress * Math.PI * 2));
        return (
          <>
            <line x1={38} y1={136} x2={202} y2={136} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <line x1={62} y1={128} x2={156} y2={98} stroke={BODY_HI} strokeWidth={12} strokeLinecap="round" />
            <MuscleGlow cx={114} cy={112} r={11} power={pulse} color={P} />
            <polyline points="156,98 156,130 176,130" fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={174} cy={88} r={headR} fill={BODY_HI} />
          </>
        );
      }

      case 'side_plank': {
        const pulse = Math.abs(Math.sin(progress * Math.PI * 2));
        return (
          <>
            <line x1={38} y1={138} x2={202} y2={138} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <line x1={62} y1={130} x2={154} y2={82} stroke={BODY_HI} strokeWidth={12} strokeLinecap="round" />
            <MuscleGlow cx={114} cy={106} r={10} power={pulse} color={P} />
            <line x1={154} y1={82} x2={166} y2={134} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1={154} y1={82} x2={154} y2={42} stroke={BODY_DIM} strokeWidth={strokeW - 1} strokeLinecap="round" />
            <circle cx={166} cy={66} r={headR} fill={BODY_HI} />
          </>
        );
      }

      case 'russian_twist': {
        const sway = Math.sin(progress * Math.PI * 2) * 26;
        return (
          <>
            <line x1={40} y1={138} x2={200} y2={138} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <polyline points="116,126 146,102 164,128" fill="none" stroke="#71717a" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={116} y1={126} x2={98} y2={82} stroke={BODY_HI} strokeWidth={12} strokeLinecap="round" />
            <MuscleGlow cx={110} cy={106} r={11} power={Math.abs(sway) / 26} color={P} />
            <circle cx={92} cy={64} r={headR} fill={BODY_HI} />
            <line x1={98} y1={86} x2={116 + sway} y2={92} stroke={BODY_HI} strokeWidth={strokeW - 1} strokeLinecap="round" />
            <DumbbellProp x={116 + sway} y={92} angle={0} color={P} scale={0.9} />
          </>
        );
      }

      case 'bicycle_crunch': {
        const alt = Math.sin(progress * Math.PI * 2);
        const lKneeX = lerp(142, 166, (alt + 1) / 2);
        const rKneeX = lerp(166, 142, (alt + 1) / 2);
        return (
          <>
            <line x1={38} y1={138} x2={202} y2={138} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <line x1={116} y1={124} x2={78} y2={106} stroke={BODY_HI} strokeWidth={12} strokeLinecap="round" />
            <MuscleGlow cx={116} cy={112} r={10} power={Math.abs(alt)} color={P} />
            <circle cx={68} cy={94} r={headR} fill={BODY_HI} />
            <polyline points={`116,124 ${lKneeX},100 ${lKneeX + 26},108`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`116,124 ${rKneeX},116 ${rKneeX + 30},122`} fill="none" stroke={BODY_DIM} strokeWidth={strokeW - 1} strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      }

      case 'flutter_kick': {
        const f = Math.sin(progress * Math.PI * 4) * 14;
        return (
          <>
            <line x1={38} y1={138} x2={202} y2={138} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <line x1={68} y1={126} x2={122} y2={126} stroke={BODY_HI} strokeWidth={12} strokeLinecap="round" />
            <MuscleGlow cx={114} cy={116} r={10} power={Math.abs(f) / 14} color={P} />
            <circle cx={56} cy={118} r={headR} fill={BODY_HI} />
            <line x1={122} y1={126} x2={176} y2={108 + f} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1={122} y1={126} x2={176} y2={108 - f} stroke={BODY_DIM} strokeWidth={strokeW} strokeLinecap="round" />
          </>
        );
      }

      // ==================== CARDIO ====================
      case 'jumping_jack': {
        const spread = t * 22;
        const hop = -Math.sin(t * Math.PI) * 10;
        const lHand = limbEnd({ x: 96, y: 66 }, lerp(104, -134, t), 42);
        const rHand = limbEnd({ x: 144, y: 66 }, lerp(76, -46, t), 42);
        return (
          <>
            <ellipse cx={120} cy={156} rx={36 + spread * 0.4} ry={4.5} fill="#000" opacity={0.5} />
            <g transform={`translate(0 ${hop})`}>
              <line x1={110} y1={110} x2={110 - spread} y2={150} stroke={BODY_HI} strokeWidth={8.5} strokeLinecap="round" />
              <line x1={130} y1={110} x2={130 + spread} y2={150} stroke={BODY_HI} strokeWidth={8.5} strokeLinecap="round" />
              <path d="M97 64 Q120 56 143 64 L136 106 L104 106 Z" fill={BODY_FILL} stroke={BODY_HI} strokeOpacity={0.65} strokeWidth={1.6} />
              <MuscleGlow cx={120} cy={86} r={12} power={t} color={P} />
              <circle cx={120} cy={43} r={headR} fill={BODY_HI} />
              <line x1={96} y1={66} x2={lHand.x} y2={lHand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
              <line x1={144} y1={66} x2={rHand.x} y2={rHand.y} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            </g>
          </>
        );
      }

      case 'high_knees': {
        const k = Math.sin(progress * Math.PI * 4);
        const lKneeY = 114 - Math.max(0, k) * 28;
        const rKneeY = 114 - Math.max(0, -k) * 28;
        return (
          <>
            <ellipse cx={118} cy={156} rx={32} ry={4.5} fill="#000" opacity={0.55} />
            <polyline points={`116,104 134,${lKneeY} 130,${lKneeY + 28}`} fill="none" stroke={BODY_HI} strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={`116,104 104,${rKneeY} 108,${rKneeY + 28}`} fill="none" stroke={BODY_DIM} strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={116} y1={104} x2={120} y2={58} stroke={BODY_HI} strokeWidth={13} strokeLinecap="round" />
            <MuscleGlow cx={120} cy={82} r={11} power={Math.abs(k)} color={P} />
            <circle cx={122} cy={40} r={headR} fill={BODY_HI} />
            <line x1={120} y1={68} x2={138 + k * 14} y2={88} stroke={BODY_HI} strokeWidth={strokeW - 1} strokeLinecap="round" />
          </>
        );
      }

      case 'mountain_climber': {
        const k = Math.sin(progress * Math.PI * 4);
        const driveX = lerp(96, 134, (k + 1) / 2);
        return (
          <>
            <line x1={38} y1={138} x2={202} y2={138} stroke={P} strokeOpacity={0.42} strokeWidth={4} strokeLinecap="round" />
            <line x1={82} y1={96} x2={150} y2={86} stroke={BODY_HI} strokeWidth={12} strokeLinecap="round" />
            <MuscleGlow cx={116} cy={92} r={10} power={Math.abs(k)} color={P} />
            <line x1={150} y1={86} x2={156} y2={132} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <circle cx={168} cy={76} r={headR} fill={BODY_HI} />
            <polyline points={`82,96 ${driveX},112 ${driveX - 8},132`} fill="none" stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <line x1={82} y1={96} x2={60} y2={132} stroke={BODY_DIM} strokeWidth={strokeW} strokeLinecap="round" />
          </>
        );
      }

      case 'burpee': {
        const jumpOff = -Math.sin(t * Math.PI) * 18;
        return (
          <>
            <line x1={40} y1={154} x2={200} y2={154} stroke="#3f3f46" strokeWidth={3} strokeLinecap="round" />
            <g transform={`translate(0 ${jumpOff})`}>
              <line x1={lerp(72, 114, t)} y1={lerp(114, 92, t)} x2={116} y2={148} stroke={BODY_DIM} strokeWidth={8.5} strokeLinecap="round" />
              <line x1={lerp(72, 114, t)} y1={lerp(114, 92, t)} x2={lerp(144, 118, t)} y2={lerp(92, 48, t)} stroke={BODY_HI} strokeWidth={12} strokeLinecap="round" />
              <MuscleGlow cx={lerp(116, 118, t)} cy={lerp(100, 74, t)} r={11} power={t} color={P} />
              <circle cx={lerp(160, 120, t)} cy={lerp(92, 48, t) - 14} r={headR} fill={BODY_HI} />
              <line x1={lerp(144, 118, t)} y1={lerp(92, 48, t)} x2={lerp(148, 126, t)} y2={lerp(146, 16, t)} stroke={BODY_HI} strokeWidth={strokeW - 1} strokeLinecap="round" />
            </g>
          </>
        );
      }

      case 'shadow_box': {
        const p = Math.sin(progress * Math.PI * 4);
        const lPunch = 128 + Math.max(0, p) * 44;
        const rPunch = 128 + Math.max(0, -p) * 44;
        return (
          <>
            <SideAthleteBase hipX={110} shX={112} />
            <MuscleGlow cx={112} cy={66} r={10} power={Math.abs(p)} color={P} />
            <line x1={112} y1={66} x2={lPunch} y2={62} stroke={BODY_HI} strokeWidth={strokeW} strokeLinecap="round" />
            <line x1={112} y1={72} x2={rPunch} y2={76} stroke={BODY_DIM} strokeWidth={strokeW - 1} strokeLinecap="round" />
            <circle cx={lPunch} cy={62} r={7.5} fill={P} />
            <circle cx={rPunch} cy={76} r={6.5} fill={S} />
          </>
        );
      }

      default: {
        const stride = Math.sin(progress * Math.PI * 2) * 18;
        return (
          <>
            <ellipse cx={120} cy={156} rx={36} ry={4.5} fill="#000" opacity={0.55} />
            <line x1={120} y1={104} x2={120 + stride} y2={150} stroke={BODY_HI} strokeWidth={9} strokeLinecap="round" />
            <line x1={120} y1={104} x2={120 - stride} y2={150} stroke={BODY_DIM} strokeWidth={9} strokeLinecap="round" />
            <line x1={120} y1={104} x2={120} y2={58} stroke={BODY_HI} strokeWidth={14} strokeLinecap="round" />
            <circle cx={120} cy={40} r={headR} fill={BODY_HI} />
            <line x1={120} y1={62} x2={120} y2={112} stroke={BODY_HI} strokeWidth={strokeW - 1} strokeLinecap="round" />
            <DumbbellProp x={120} y={114} angle={90} color={P} scale={0.95} />
          </>
        );
      }
    }
  };

  if (compact) {
    return (
      <div
        className="relative overflow-hidden rounded-xl border bg-gradient-to-b from-[#13131b] to-[#09090b]"
        style={{ borderColor: `${P}33` }}
      >
        <svg viewBox="0 0 240 168" className="h-24 w-full">
          <defs>
            <radialGradient id={`g-${kind}-c`} cx="50%" cy="46%" r="58%">
              <stop offset="0%" stopColor={P} stopOpacity="0.22" />
              <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="240" height="168" fill={`url(#g-${kind}-c)`} />
          {renderRig()}
        </svg>
        <span
          className="font-mono-num absolute top-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold tracking-wide"
          style={{ color: P }}
        >
          {meta.tag}
        </span>
      </div>
    );
  }

  return (
    <div
      className="overflow-hidden rounded-2xl border bg-gradient-to-b from-[#14141e] to-[#09090b]"
      style={{ borderColor: `${P}40` }}
    >
      <div className="relative">
        <svg viewBox="0 0 240 168" className="h-56 w-full sm:h-64">
          <defs>
            <radialGradient id={`g-${kind}-f`} cx="50%" cy="44%" r="60%">
              <stop offset="0%" stopColor={P} stopOpacity="0.24" />
              <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="240" height="168" fill={`url(#g-${kind}-f)`} />
          {[48, 96, 144, 192].map((x) => (
            <line key={x} x1={x} y1={0} x2={x} y2={168} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />
          ))}
          {[42, 84, 126].map((y) => (
            <line key={y} x1={0} y1={y} x2={240} y2={y} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />
          ))}
          {renderRig()}
        </svg>

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span
            className="font-mono-num rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider"
            style={{
              backgroundColor: phase === 'squeeze' ? P : `${P}26`,
              color: phase === 'squeeze' ? '#09090b' : P,
            }}
          >
            {phase === 'squeeze' ? 'SQUEEZE' : phase === 'concentric' ? meta.concentric : meta.eccentric}
          </span>
          <span
            className="font-mono-num rounded-full border border-white/10 bg-black/60 px-2 py-0.5 text-[9px] font-bold"
            style={{ color: S }}
          >
            {meta.tag}
          </span>
        </div>

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSlowMo((s) => !s)}
            className="rounded-lg px-2 py-1 text-[10px] font-bold transition"
            style={{
              backgroundColor: slowMo ? P : 'rgba(0,0,0,0.65)',
              color: slowMo ? '#09090b' : '#d4d4d8',
            }}
            title="Toggle slow motion form check"
          >
            {slowMo ? '0.5×' : '1×'}
          </button>
          <button
            type="button"
            onClick={() => setProgress(0)}
            className="rounded-lg bg-black/65 p-1 text-zinc-300 hover:bg-black/85"
            title="Restart animation"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="rounded-lg bg-black/65 p-1 hover:bg-black/85"
            style={{ color: P }}
            title={playing ? 'Pause animation' : 'Play animation'}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          </button>
        </div>
      </div>

      {/* Color-coded tempo bar + cue */}
      <div className="border-t border-white/10 bg-[#101016] px-3.5 py-2.5">
        <div className="mb-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.round(t * 100)}%`,
              background: `linear-gradient(90deg, ${S}, ${P})`,
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="truncate text-zinc-200">{meta.cue}</span>
          <span className="shrink-0 font-mono-num text-[9.5px] font-bold" style={{ color: P }}>
            {theme.dayLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
