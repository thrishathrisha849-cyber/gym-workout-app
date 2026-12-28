import type {
  BodyMeasurement,
  Exercise,
  ProgressPhoto,
  Workout,
  WorkoutTemplate,
} from '../types';
import { calculateE1RM, calculateWorkoutTotals, generateId, roundWeight, toIsoDate } from './units';
import { generateSampleProgressBlob } from './images';

const nowIso = () => new Date().toISOString();

function makeDefaultExercise(
  id: string,
  name: string,
  primaryMuscle: Exercise['primaryMuscle'],
  secondaryMuscles: Exercise['secondaryMuscles'],
  equipment: Exercise['equipment'],
  category: Exercise['category'],
  defaultRestSec: number,
  instructions: string
): Exercise {
  return {
    id,
    name,
    primaryMuscle,
    secondaryMuscles,
    equipment,
    category,
    defaultRestSec,
    instructions,
    isCustom: false,
    isDefault: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
    syncStatus: 'synced',
    version: 1,
  };
}

export const DEFAULT_EXERCISES: Exercise[] = [
  // Shoulders (Dumbbells Only — No Bench/Machines)
  makeDefaultExercise('ex_db_standing_ohp', 'Standing Dumbbell Press', 'Shoulders', ['Arms', 'Core'], 'Dumbbell', 'Compound', 90, 'Stand tall with braced core and glutes (no bench needed), press both dumbbells overhead to lockout, and lower smoothly to shoulders.'),
  makeDefaultExercise('ex_db_arnold_press', 'Dumbbell Arnold Press', 'Shoulders', ['Arms'], 'Dumbbell', 'Compound', 90, 'Start palms facing you at chin height; rotate wrists outward as you press overhead for full deltoid activation.'),
  makeDefaultExercise('ex_lateral_raise', 'Dumbbell Lateral Raise', 'Shoulders', [], 'Dumbbell', 'Isolation', 60, 'Raise arms out to the sides to shoulder height with slight forward drift, control the lowering phase.'),
  makeDefaultExercise('ex_front_raise', 'Dumbbell Front Raise', 'Shoulders', [], 'Dumbbell', 'Isolation', 60, 'Keep core braced and raise dumbbells smoothly to eye level with palms down.'),
  makeDefaultExercise('ex_db_rear_delt_fly', 'Bent-Over Rear Delt Fly', 'Shoulders', ['Back'], 'Dumbbell', 'Isolation', 60, 'Hinge forward ~45° with soft knees, raise dumbbells wide to shoulder height, and squeeze rear delts.'),
  makeDefaultExercise('ex_db_shrug', 'Dumbbell Shrug', 'Shoulders', ['Back'], 'Dumbbell', 'Isolation', 60, 'Lift shoulders straight toward ears, pause 1 second at top, and lower under control.'),
  // Back (Dumbbells Only — No Bench/Machines)
  makeDefaultExercise('ex_db_bent_row', 'Dumbbell Bent-Over Row', 'Back', ['Arms', 'Core'], 'Dumbbell', 'Compound', 90, 'Hinge torso to ~45° with flat back, pull both dumbbells toward hips squeezing shoulder blades hard.'),
  makeDefaultExercise('ex_single_arm_row', 'Single-Arm Dumbbell Row', 'Back', ['Arms'], 'Dumbbell', 'Compound', 75, 'Stagger stance on floor, rest free hand firmly on your front knee/thigh (no bench needed), and drive elbow back toward hip.'),
  makeDefaultExercise('ex_db_rev_row', 'Underhand Dumbbell Row', 'Back', ['Arms'], 'Dumbbell', 'Compound', 90, 'Hold dumbbells with palms facing forward while hinged over; pull elbows tight to ribs targeting lower lats.'),
  makeDefaultExercise('ex_db_pullover', 'Dumbbell Floor Pullover', 'Back', ['Chest'], 'Dumbbell', 'Compound', 90, 'Lie flat on a floor mat, hold one dumbbell overhead with soft elbows, lower backward gently behind head for a lat stretch, and pull back over chest.'),
  // Chest (Dumbbells + Floor — No Bench/Machines)
  makeDefaultExercise('ex_db_flat_press', 'Dumbbell Floor Press', 'Chest', ['Shoulders', 'Arms'], 'Dumbbell', 'Compound', 90, 'Lie flat on floor/mat with knees bent, lower dumbbells until triceps lightly touch the floor (45° elbows), and press up powerfully.'),
  makeDefaultExercise('ex_db_chest_fly', 'Floor Dumbbell Chest Fly', 'Chest', ['Shoulders'], 'Dumbbell', 'Isolation', 60, 'Lie flat on floor mat with soft bend in elbows, open arms wide until upper arms gently touch floor, then hug dumbbells together over chest.'),
  makeDefaultExercise('ex_db_squeeze_press', 'Floor Squeeze Press', 'Chest', ['Arms', 'Shoulders'], 'Dumbbell', 'Compound', 75, 'Lie flat on floor pressing both dumbbells firmly together throughout every rep for intense inner-chest tension.'),
  makeDefaultExercise('ex_wide_pushup', 'Wide-Grip Push-Up', 'Chest', ['Shoulders', 'Arms'], 'Bodyweight', 'Compound', 60, 'Place hands wider than shoulders on the floor, lower chest smoothly for maximum pec stretch, and push back up.'),
  makeDefaultExercise('ex_push_up', 'Push-Up', 'Chest', ['Shoulders', 'Arms', 'Core'], 'Bodyweight', 'Compound', 60, 'Keep body in a straight plank line on the floor, lower chest close to mat, and press strongly to lockout.'),
  // Biceps (Dumbbells Only — No Bench/Machines)
  makeDefaultExercise('ex_db_supinated_curl', 'Standing Supinated Curl', 'Arms', [], 'Dumbbell', 'Isolation', 60, 'Stand upright with elbows locked beside ribs, curl both dumbbells palms-up squeezing biceps hard at top, lower over 2–3 seconds.'),
  makeDefaultExercise('ex_db_alt_curl', 'Alternating Dumbbell Curl', 'Arms', [], 'Dumbbell', 'Isolation', 60, 'Keep elbows pinned at sides, curl one dumbbell up rotating pinky inward at top, lower slowly over 2 seconds.'),
  makeDefaultExercise('ex_hammer_curl', 'Dumbbell Hammer Curl', 'Arms', [], 'Dumbbell', 'Isolation', 60, 'Neutral grip throughout to target brachialis and forearms; alternate or lift together.'),
  makeDefaultExercise('ex_concentration_curl', 'Dumbbell Concentration Curl', 'Arms', [], 'Dumbbell', 'Isolation', 60, 'Rest elbow firmly against inner thigh to isolate peak bicep contraction with zero momentum.'),
  makeDefaultExercise('ex_db_zottman_curl', 'Dumbbell Zottman Curl', 'Arms', [], 'Dumbbell', 'Isolation', 60, 'Curl up palms-up for biceps, rotate to palms-down at the top, and lower slowly to build forearms too.'),
  makeDefaultExercise('ex_db_cross_hammer', 'Cross-Body Hammer Curl', 'Arms', [], 'Dumbbell', 'Isolation', 60, 'Curl dumbbell diagonally across chest toward opposite shoulder keeping neutral grip.'),
  // Triceps (Dumbbells + Floor — No Bench/Machines)
  makeDefaultExercise('ex_db_tricep_ext', 'Overhead Dumbbell Extension', 'Arms', [], 'Dumbbell', 'Isolation', 75, 'Hold one dumbbell overhead with both hands, lower behind head for a deep stretch, and extend up.'),
  makeDefaultExercise('ex_db_skull_crusher', 'Floor Dumbbell Skull Crusher', 'Arms', [], 'Dumbbell', 'Isolation', 75, 'Lie flat on floor mat, hold dumbbells vertically above shoulders, bend elbows lowering beside temples, and extend cleanly.'),
  makeDefaultExercise('ex_db_close_press', 'Floor Close-Grip Press', 'Arms', ['Chest', 'Shoulders'], 'Dumbbell', 'Compound', 75, 'Lie flat on floor with dumbbells touching side-by-side, elbows tucked against ribs, and press upward through triceps.'),
  makeDefaultExercise('ex_tricep_kickback', 'Dumbbell Tricep Kickback', 'Arms', [], 'Dumbbell', 'Isolation', 60, 'Hinge torso parallel, lock upper arm beside ribs, and fully extend forearm backward.'),
  makeDefaultExercise('ex_diamond_pushup', 'Diamond Push-Up', 'Arms', ['Chest', 'Shoulders'], 'Bodyweight', 'Compound', 60, 'Form a diamond with thumbs and index fingers on the floor under chest, keep elbows tucked, and push through triceps.'),
  // Legs (Dumbbells Only — No Bench/Machines)
  makeDefaultExercise('ex_db_goblet_squat', 'Dumbbell Goblet Squat', 'Legs', ['Core'], 'Dumbbell', 'Compound', 90, 'Hold one dumbbell vertically at chest (or two at shoulders), squat deep keeping chest tall, and drive up.'),
  makeDefaultExercise('ex_db_rdl', 'Dumbbell Romanian Deadlift', 'Legs', ['Back', 'Core'], 'Dumbbell', 'Compound', 90, 'Slide dumbbells down front of thighs with soft knees, hinge hips far back until deep hamstring stretch, then drive hips forward.'),
  makeDefaultExercise('ex_db_static_split_squat', 'Dumbbell Split Squat', 'Legs', ['Core'], 'Dumbbell', 'Compound', 90, 'Take a wide split stance directly on the floor (no bench needed), hold dumbbells at sides, drop back knee softly toward floor, and drive up.'),
  makeDefaultExercise('ex_db_lunge', 'Dumbbell Reverse Lunge', 'Legs', ['Core'], 'Dumbbell', 'Compound', 90, 'Hold dumbbells at sides, step back until back knee taps near floor, then drive through front heel to stand.'),
  makeDefaultExercise('ex_db_sumo_squat', 'Dumbbell Sumo Squat', 'Legs', ['Core'], 'Dumbbell', 'Compound', 90, 'Wide stance with toes turned out, hold dumbbell(s) low between legs, squat deep targeting quads & inner thighs.'),
  makeDefaultExercise('ex_db_calf_raise', 'Dumbbell Calf Raise', 'Legs', [], 'Dumbbell', 'Isolation', 60, 'Hold dumbbells at sides, rise high onto balls of feet, pause 1 second squeeze, and lower slowly.'),
  // Full body (Dumbbells)
  makeDefaultExercise('ex_farmers_carry', 'Dumbbell Farmers Carry', 'Full Body', ['Core', 'Arms'], 'Dumbbell', 'Compound', 90, 'Tall posture, packed shoulders, brisk controlled steps for distance or time.'),
  // Home Cardio Exercises (Bodyweight & 2 Dumbbells — zero machines)
  makeDefaultExercise('ex_cardio_jumping_jacks', 'Jumping Jacks', 'Full Body', ['Legs', 'Shoulders'], 'Bodyweight', 'Cardio', 30, 'Jump feet wide while sweeping arms overhead, land softly on balls of feet, and keep a steady breathing rhythm.'),
  makeDefaultExercise('ex_cardio_high_knees', 'High Knees', 'Full Body', ['Legs', 'Core'], 'Bodyweight', 'Cardio', 30, 'Drive knees rapidly up to hip height while pumping arms fast and staying light on your toes.'),
  makeDefaultExercise('ex_cardio_mountain_climber', 'Mountain Climbers', 'Full Body', ['Core', 'Shoulders'], 'Bodyweight', 'Cardio', 30, 'Hold a strong floor plank, drive knees rapidly toward chest while keeping hips low and core tight.'),
  makeDefaultExercise('ex_cardio_burpee', 'Burpees', 'Full Body', ['Chest', 'Legs', 'Core'], 'Bodyweight', 'Cardio', 45, 'Drop hands to floor, jump back to plank, snap feet forward, and explode upward into a soft-landing jump.'),
  makeDefaultExercise('ex_cardio_squat_jump', 'Jump Squats', 'Legs', ['Full Body'], 'Bodyweight', 'Cardio', 30, 'Sit into a quarter-to-full squat, then explode upward landing softly back into the next rep.'),
  makeDefaultExercise('ex_cardio_shadow_box', 'Shadow Boxing (Fast Hands)', 'Full Body', ['Shoulders', 'Core'], 'Bodyweight', 'Cardio', 30, 'Stay bounced on feet throwing crisp jab-cross-hook combos while snapping punches back to guard.'),
  makeDefaultExercise('ex_cardio_db_thruster', 'Dumbbell Thrusters', 'Full Body', ['Legs', 'Shoulders'], 'Dumbbell', 'Cardio', 45, 'Hold both dumbbells at shoulders, squat deep, and use leg drive to smoothly press overhead every rep.'),
  makeDefaultExercise('ex_cardio_skater', 'Skater Jumps', 'Legs', ['Full Body', 'Core'], 'Bodyweight', 'Cardio', 30, 'Leap laterally side-to-side landing softly on one leg while sweeping the opposite leg behind.'),
  makeDefaultExercise('ex_cardio_plank_jack', 'Plank Jacks', 'Full Body', ['Core', 'Shoulders'], 'Bodyweight', 'Cardio', 30, 'In high plank on the floor, jump feet wide out and back together without letting hips bounce.'),
  makeDefaultExercise('ex_cardio_butt_kicks', 'Butt Kicks', 'Legs', ['Full Body'], 'Bodyweight', 'Cardio', 30, 'Jog in place snapping heels quickly up toward glutes with tall posture and fast arms.'),
  makeDefaultExercise('ex_cardio_db_punch', 'Dumbbell Shadow Punches', 'Full Body', ['Shoulders', 'Arms'], 'Dumbbell', 'Cardio', 30, 'Hold light dumbbells at chin and throw controlled straight punches alternating arms at brisk tempo.'),
  // Home Abs & Core Exercises (Floor Mat + Optional Dumbbell — zero bar/cable)
  makeDefaultExercise('ex_abs_crunch', 'Floor Crunches', 'Core', [], 'Bodyweight', 'Isolation', 30, 'Lie on floor with knees bent, exhale as you curl shoulders up off mat squeezing upper abs, lower slowly.'),
  makeDefaultExercise('ex_abs_leg_raise', 'Lying Floor Leg Raises', 'Core', [], 'Bodyweight', 'Isolation', 30, 'Lie flat pressing lower back into floor, raise straight legs to 90°, lower slowly without arching back.'),
  makeDefaultExercise('ex_abs_russian_twist', 'Dumbbell Russian Twist', 'Core', [], 'Dumbbell', 'Isolation', 30, 'Sit on floor leaning back slightly, hold 1 dumbbell at chest, and rotate torso cleanly side to side.'),
  makeDefaultExercise('ex_abs_bicycle', 'Bicycle Crunches', 'Core', [], 'Bodyweight', 'Isolation', 30, 'Alternate touching opposite elbow toward opposite knee while fully extending the other leg close to floor.'),
  makeDefaultExercise('ex_abs_plank', 'Floor Forearm Plank', 'Core', ['Shoulders'], 'Bodyweight', 'Isolation', 45, 'Keep elbows under shoulders, glutes squeezed, and straight line from head to heels — breathe steadily.'),
  makeDefaultExercise('ex_abs_side_plank', 'Side Plank Hold', 'Core', ['Shoulders'], 'Bodyweight', 'Isolation', 30, 'Support on one forearm, stack feet, drive hips high keeping torso straight. Switch sides halfway.'),
  makeDefaultExercise('ex_abs_flutter', 'Flutter Kicks', 'Core', [], 'Bodyweight', 'Isolation', 30, 'Lie flat with lower back glued to mat, hover straight legs 6 inches up and kick rapidly under control.'),
  makeDefaultExercise('ex_abs_heel_touch', 'Floor Heel Touches', 'Core', [], 'Bodyweight', 'Isolation', 30, 'Lie with knees bent, lift shoulders slightly and reach side-to-side touching ankles to blast obliques.'),
  makeDefaultExercise('ex_abs_dead_bug', 'Dead Bug', 'Core', [], 'Bodyweight', 'Isolation', 30, 'Press lower back flat into floor; slowly extend opposite arm and leg out, return, and switch sides.'),
  makeDefaultExercise('ex_abs_db_side_bend', 'Dumbbell Side Bend', 'Core', [], 'Dumbbell', 'Isolation', 30, 'Stand tall holding 1 dumbbell in one hand; crunch smoothly sideways down toward knee and pull back upright.'),
  makeDefaultExercise('ex_abs_weighted_crunch', 'Weighted Floor Crunch', 'Core', [], 'Dumbbell', 'Isolation', 45, 'Hold 1 dumbbell against chest on the floor, curl upper back off mat and pause 1 second at top.'),
  makeDefaultExercise('ex_abs_hollow_hold', 'Hollow Body Hold', 'Core', [], 'Bodyweight', 'Isolation', 30, 'Glue lower back into mat, lift shoulder blades and straight legs slightly off floor, and hold tension.'),
];

export function createDefaultTemplates(): WorkoutTemplate[] {
  const ts = nowIso();
  return [
    {
      id: 'tpl_mon_shoulder',
      name: 'Monday — Shoulder (Home • 2 DB)',
      description: 'Standing no-bench shoulder builder: overhead, Arnold, lateral, rear delts & traps.',
      color: '#a3e635',
      scheduledDay: 1,
      exercises: [
        { exerciseId: 'ex_db_standing_ohp', targetSets: 4, targetReps: '8-10', restTimerSec: 90 },
        { exerciseId: 'ex_db_arnold_press', targetSets: 3, targetReps: '10-12', restTimerSec: 90 },
        { exerciseId: 'ex_lateral_raise', targetSets: 4, targetReps: '12-15', restTimerSec: 60 },
        { exerciseId: 'ex_front_raise', targetSets: 3, targetReps: '12', restTimerSec: 60 },
        { exerciseId: 'ex_db_rear_delt_fly', targetSets: 3, targetReps: '15', restTimerSec: 60 },
        { exerciseId: 'ex_db_shrug', targetSets: 3, targetReps: '12-15', restTimerSec: 60 },
      ],
      updatedAt: ts,
      deletedAt: null,
      syncStatus: 'pending',
      version: 3,
    },
    {
      id: 'tpl_tue_back',
      name: 'Tuesday — Back (Home • 2 DB)',
      description: '100% floor & standing back workout using only 2 dumbbells — zero bench needed.',
      color: '#38bdf8',
      scheduledDay: 2,
      exercises: [
        { exerciseId: 'ex_db_bent_row', targetSets: 4, targetReps: '8-10', restTimerSec: 90 },
        { exerciseId: 'ex_single_arm_row', targetSets: 3, targetReps: '10-12', restTimerSec: 75 },
        { exerciseId: 'ex_db_rev_row', targetSets: 3, targetReps: '10-12', restTimerSec: 75 },
        { exerciseId: 'ex_db_pullover', targetSets: 3, targetReps: '12', restTimerSec: 75 },
        { exerciseId: 'ex_db_rdl', targetSets: 3, targetReps: '10', restTimerSec: 90 },
        { exerciseId: 'ex_db_shrug', targetSets: 3, targetReps: '15', restTimerSec: 60 },
      ],
      updatedAt: ts,
      deletedAt: null,
      syncStatus: 'pending',
      version: 3,
    },
    {
      id: 'tpl_wed_chest',
      name: 'Wednesday — Chest (Home • 2 DB)',
      description: 'Floor dumbbell presses, floor flies, squeeze press & push-ups — no bench needed.',
      color: '#fb7185',
      scheduledDay: 3,
      exercises: [
        { exerciseId: 'ex_db_flat_press', targetSets: 4, targetReps: '10-12', restTimerSec: 90 },
        { exerciseId: 'ex_db_chest_fly', targetSets: 3, targetReps: '12-15', restTimerSec: 60 },
        { exerciseId: 'ex_db_squeeze_press', targetSets: 3, targetReps: '10-12', restTimerSec: 75 },
        { exerciseId: 'ex_wide_pushup', targetSets: 3, targetReps: '12-15', restTimerSec: 60 },
        { exerciseId: 'ex_push_up', targetSets: 3, targetReps: '15-20', restTimerSec: 60 },
      ],
      updatedAt: ts,
      deletedAt: null,
      syncStatus: 'pending',
      version: 3,
    },
    {
      id: 'tpl_thu_biceps',
      name: 'Thursday — Biceps (Home • 2 DB)',
      description: 'Standing & floor bicep curls for peak, width & forearms — zero bench needed.',
      color: '#c084fc',
      scheduledDay: 4,
      exercises: [
        { exerciseId: 'ex_db_supinated_curl', targetSets: 4, targetReps: '10-12', restTimerSec: 60 },
        { exerciseId: 'ex_db_alt_curl', targetSets: 3, targetReps: '10-12', restTimerSec: 60 },
        { exerciseId: 'ex_hammer_curl', targetSets: 3, targetReps: '10-12', restTimerSec: 60 },
        { exerciseId: 'ex_concentration_curl', targetSets: 3, targetReps: '12', restTimerSec: 60 },
        { exerciseId: 'ex_db_zottman_curl', targetSets: 3, targetReps: '10-12', restTimerSec: 60 },
        { exerciseId: 'ex_db_cross_hammer', targetSets: 2, targetReps: '12', restTimerSec: 60 },
      ],
      updatedAt: ts,
      deletedAt: null,
      syncStatus: 'pending',
      version: 3,
    },
    {
      id: 'tpl_fri_triceps',
      name: 'Friday — Triceps (Home • 2 DB)',
      description: 'Standing & floor tricep extensions, presses, kickbacks & diamond push-ups.',
      color: '#2dd4bf',
      scheduledDay: 5,
      exercises: [
        { exerciseId: 'ex_db_tricep_ext', targetSets: 4, targetReps: '10-12', restTimerSec: 75 },
        { exerciseId: 'ex_db_skull_crusher', targetSets: 3, targetReps: '10-12', restTimerSec: 75 },
        { exerciseId: 'ex_db_close_press', targetSets: 3, targetReps: '10-12', restTimerSec: 75 },
        { exerciseId: 'ex_tricep_kickback', targetSets: 3, targetReps: '12-15', restTimerSec: 60 },
        { exerciseId: 'ex_diamond_pushup', targetSets: 3, targetReps: '12-15', restTimerSec: 60 },
      ],
      updatedAt: ts,
      deletedAt: null,
      syncStatus: 'pending',
      version: 3,
    },
    {
      id: 'tpl_sat_legs',
      name: 'Saturday — Legs (Home • 2 DB)',
      description: 'Floor-only leg power: goblet squats, RDLs, split squats, lunges, sumo & calves.',
      color: '#f59e0b',
      scheduledDay: 6,
      exercises: [
        { exerciseId: 'ex_db_goblet_squat', targetSets: 4, targetReps: '12', restTimerSec: 90 },
        { exerciseId: 'ex_db_rdl', targetSets: 3, targetReps: '10-12', restTimerSec: 90 },
        { exerciseId: 'ex_db_static_split_squat', targetSets: 3, targetReps: '10', restTimerSec: 75 },
        { exerciseId: 'ex_db_lunge', targetSets: 3, targetReps: '12', restTimerSec: 75 },
        { exerciseId: 'ex_db_sumo_squat', targetSets: 3, targetReps: '12-15', restTimerSec: 75 },
        { exerciseId: 'ex_db_calf_raise', targetSets: 4, targetReps: '15-20', restTimerSec: 60 },
      ],
      updatedAt: ts,
      deletedAt: null,
      syncStatus: 'pending',
      version: 3,
    },
  ];
}

function daysAgoDate(daysAgo: number, hour = 18, min = 15): Date {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, min, 0, 0);
  return d;
}

/**
 * Creates 6 weeks of realistic progressive-overload workout logs with PR detection.
 */
export function createSeedWorkouts(): Workout[] {
  interface RawEx {
    exerciseId: string;
    sets: { w: number; r: number; type?: 'warmup' | 'normal' | 'dropset' | 'failure'; rpe?: number }[];
    notes?: string;
  }

  const rawSessions: { daysAgo: number; name: string; templateId: string; durationMin: number; bodyweightKg: number; exercises: RawEx[]; notes?: string }[] = [
    // Week -6
    {
      daysAgo: 42,
      name: 'Push Day (Strength)',
      templateId: 'tpl_push',
      durationMin: 62,
      bodyweightKg: 81.4,
      notes: 'Solid baseline session. Focused on bar speed and controlled eccentrics.',
      exercises: [
        { exerciseId: 'ex_bench_press', sets: [{ w: 60, r: 8, type: 'warmup' }, { w: 77.5, r: 6, rpe: 7.5 }, { w: 77.5, r: 6, rpe: 8 }, { w: 77.5, r: 5, rpe: 8.5 }] },
        { exerciseId: 'ex_incline_db_press', sets: [{ w: 26, r: 10 }, { w: 26, r: 9 }, { w: 26, r: 8 }] },
        { exerciseId: 'ex_ohp', sets: [{ w: 47.5, r: 6 }, { w: 47.5, r: 6 }, { w: 47.5, r: 5 }] },
        { exerciseId: 'ex_lateral_raise', sets: [{ w: 10, r: 14 }, { w: 10, r: 13 }, { w: 10, r: 12 }] },
        { exerciseId: 'ex_tricep_pushdown', sets: [{ w: 25, r: 12 }, { w: 27.5, r: 10 }, { w: 27.5, r: 10 }] },
      ],
    },
    {
      daysAgo: 40,
      name: 'Pull Day (Hypertrophy)',
      templateId: 'tpl_pull',
      durationMin: 68,
      bodyweightKg: 81.2,
      exercises: [
        { exerciseId: 'ex_deadlift', sets: [{ w: 80, r: 5, type: 'warmup' }, { w: 125, r: 5, rpe: 7.5 }, { w: 125, r: 5, rpe: 8 }, { w: 125, r: 5, rpe: 8.5 }] },
        { exerciseId: 'ex_barbell_row', sets: [{ w: 67.5, r: 8 }, { w: 67.5, r: 8 }, { w: 67.5, r: 8 }] },
        { exerciseId: 'ex_lat_pulldown', sets: [{ w: 55, r: 12 }, { w: 57.5, r: 10 }, { w: 57.5, r: 10 }] },
        { exerciseId: 'ex_face_pull', sets: [{ w: 20, r: 15 }, { w: 20, r: 15 }, { w: 20, r: 15 }] },
        { exerciseId: 'ex_barbell_curl', sets: [{ w: 30, r: 11 }, { w: 30, r: 10 }, { w: 30, r: 9 }] },
      ],
    },
    {
      daysAgo: 38,
      name: 'Leg Day (Power)',
      templateId: 'tpl_legs',
      durationMin: 71,
      bodyweightKg: 81.0,
      exercises: [
        { exerciseId: 'ex_squat', sets: [{ w: 60, r: 6, type: 'warmup' }, { w: 100, r: 6, rpe: 7.5 }, { w: 100, r: 6, rpe: 8 }, { w: 100, r: 6, rpe: 8.5 }] },
        { exerciseId: 'ex_rdl', sets: [{ w: 80, r: 8 }, { w: 80, r: 8 }, { w: 80, r: 8 }] },
        { exerciseId: 'ex_leg_press', sets: [{ w: 160, r: 12 }, { w: 160, r: 11 }, { w: 160, r: 10 }] },
        { exerciseId: 'ex_leg_curl', sets: [{ w: 40, r: 12 }, { w: 40, r: 12 }, { w: 40, r: 11 }] },
        { exerciseId: 'ex_calf_raise', sets: [{ w: 60, r: 15 }, { w: 60, r: 14 }, { w: 60, r: 14 }] },
      ],
    },
    // Week -5
    {
      daysAgo: 34,
      name: 'Push Day (Strength)',
      templateId: 'tpl_push',
      durationMin: 60,
      bodyweightKg: 80.7,
      exercises: [
        { exerciseId: 'ex_bench_press', sets: [{ w: 60, r: 8, type: 'warmup' }, { w: 80, r: 6, rpe: 8 }, { w: 80, r: 6, rpe: 8.5 }, { w: 80, r: 5, rpe: 9 }] },
        { exerciseId: 'ex_incline_db_press', sets: [{ w: 28, r: 9 }, { w: 28, r: 8 }, { w: 28, r: 8 }] },
        { exerciseId: 'ex_ohp', sets: [{ w: 50, r: 6 }, { w: 50, r: 5 }, { w: 50, r: 5 }] },
        { exerciseId: 'ex_lateral_raise', sets: [{ w: 10, r: 15 }, { w: 10, r: 14 }, { w: 10, r: 13 }] },
        { exerciseId: 'ex_tricep_pushdown', sets: [{ w: 27.5, r: 12 }, { w: 27.5, r: 11 }, { w: 27.5, r: 11 }] },
      ],
    },
    {
      daysAgo: 32,
      name: 'Pull Day (Hypertrophy)',
      templateId: 'tpl_pull',
      durationMin: 66,
      bodyweightKg: 80.5,
      exercises: [
        { exerciseId: 'ex_deadlift', sets: [{ w: 85, r: 5, type: 'warmup' }, { w: 130, r: 5, rpe: 8 }, { w: 130, r: 5, rpe: 8 }, { w: 130, r: 5, rpe: 8.5 }] },
        { exerciseId: 'ex_barbell_row', sets: [{ w: 70, r: 8 }, { w: 70, r: 8 }, { w: 70, r: 8 }] },
        { exerciseId: 'ex_lat_pulldown', sets: [{ w: 57.5, r: 12 }, { w: 60, r: 10 }, { w: 60, r: 10 }] },
        { exerciseId: 'ex_face_pull', sets: [{ w: 22.5, r: 15 }, { w: 22.5, r: 14 }, { w: 22.5, r: 14 }] },
        { exerciseId: 'ex_barbell_curl', sets: [{ w: 30, r: 12 }, { w: 32.5, r: 9 }, { w: 32.5, r: 9 }] },
      ],
    },
    {
      daysAgo: 30,
      name: 'Leg Day (Power)',
      templateId: 'tpl_legs',
      durationMin: 69,
      bodyweightKg: 80.4,
      exercises: [
        { exerciseId: 'ex_squat', sets: [{ w: 60, r: 6, type: 'warmup' }, { w: 105, r: 6, rpe: 8 }, { w: 105, r: 6, rpe: 8 }, { w: 105, r: 5, rpe: 9 }] },
        { exerciseId: 'ex_rdl', sets: [{ w: 85, r: 8 }, { w: 85, r: 8 }, { w: 85, r: 8 }] },
        { exerciseId: 'ex_leg_press', sets: [{ w: 170, r: 12 }, { w: 170, r: 12 }, { w: 170, r: 11 }] },
        { exerciseId: 'ex_leg_curl', sets: [{ w: 42.5, r: 12 }, { w: 42.5, r: 12 }, { w: 42.5, r: 10 }] },
        { exerciseId: 'ex_calf_raise', sets: [{ w: 65, r: 15 }, { w: 65, r: 14 }, { w: 65, r: 13 }] },
      ],
    },
    {
      daysAgo: 28,
      name: 'Upper Pump & Core',
      templateId: 'tpl_upper',
      durationMin: 52,
      bodyweightKg: 80.3,
      exercises: [
        { exerciseId: 'ex_db_shoulder_press', sets: [{ w: 24, r: 10 }, { w: 24, r: 9 }, { w: 24, r: 8 }] },
        { exerciseId: 'ex_seated_cable_row', sets: [{ w: 55, r: 12 }, { w: 55, r: 11 }, { w: 55, r: 11 }] },
        { exerciseId: 'ex_cable_fly', sets: [{ w: 15, r: 14 }, { w: 15, r: 13 }, { w: 15, r: 12 }] },
        { exerciseId: 'ex_hammer_curl', sets: [{ w: 14, r: 12 }, { w: 14, r: 11 }, { w: 14, r: 10 }] },
        { exerciseId: 'ex_hanging_leg_raise', sets: [{ w: 0, r: 14 }, { w: 0, r: 12 }, { w: 0, r: 12 }] },
      ],
    },
    // Week -3
    {
      daysAgo: 21,
      name: 'Push Day (Strength)',
      templateId: 'tpl_push',
      durationMin: 63,
      bodyweightKg: 79.9,
      exercises: [
        { exerciseId: 'ex_bench_press', sets: [{ w: 60, r: 8, type: 'warmup' }, { w: 82.5, r: 6, rpe: 8 }, { w: 82.5, r: 6, rpe: 8.5 }, { w: 82.5, r: 6, rpe: 9 }] },
        { exerciseId: 'ex_incline_db_press', sets: [{ w: 28, r: 10 }, { w: 30, r: 8 }, { w: 30, r: 8 }] },
        { exerciseId: 'ex_ohp', sets: [{ w: 50, r: 7 }, { w: 50, r: 6 }, { w: 50, r: 6 }] },
        { exerciseId: 'ex_lateral_raise', sets: [{ w: 12, r: 13 }, { w: 12, r: 12 }, { w: 12, r: 12 }] },
        { exerciseId: 'ex_tricep_pushdown', sets: [{ w: 30, r: 12 }, { w: 30, r: 11 }, { w: 30, r: 10 }] },
      ],
    },
    {
      daysAgo: 19,
      name: 'Pull Day (Hypertrophy)',
      templateId: 'tpl_pull',
      durationMin: 65,
      bodyweightKg: 79.7,
      exercises: [
        { exerciseId: 'ex_deadlift', sets: [{ w: 90, r: 5, type: 'warmup' }, { w: 135, r: 5, rpe: 8 }, { w: 135, r: 5, rpe: 8.5 }, { w: 135, r: 5, rpe: 8.5 }] },
        { exerciseId: 'ex_barbell_row', sets: [{ w: 72.5, r: 8 }, { w: 72.5, r: 8 }, { w: 72.5, r: 8 }] },
        { exerciseId: 'ex_lat_pulldown', sets: [{ w: 60, r: 12 }, { w: 62.5, r: 10 }, { w: 62.5, r: 10 }] },
        { exerciseId: 'ex_face_pull', sets: [{ w: 22.5, r: 15 }, { w: 22.5, r: 15 }, { w: 22.5, r: 15 }] },
        { exerciseId: 'ex_barbell_curl', sets: [{ w: 32.5, r: 11 }, { w: 32.5, r: 10 }, { w: 32.5, r: 9 }] },
      ],
    },
    {
      daysAgo: 17,
      name: 'Leg Day (Power)',
      templateId: 'tpl_legs',
      durationMin: 72,
      bodyweightKg: 79.6,
      notes: 'Depth felt rock-solid on every squat rep.',
      exercises: [
        { exerciseId: 'ex_squat', sets: [{ w: 65, r: 6, type: 'warmup' }, { w: 110, r: 6, rpe: 8 }, { w: 110, r: 6, rpe: 8.5 }, { w: 110, r: 6, rpe: 9 }] },
        { exerciseId: 'ex_rdl', sets: [{ w: 90, r: 8 }, { w: 90, r: 8 }, { w: 90, r: 8 }] },
        { exerciseId: 'ex_leg_press', sets: [{ w: 180, r: 12 }, { w: 180, r: 12 }, { w: 180, r: 11 }] },
        { exerciseId: 'ex_leg_curl', sets: [{ w: 45, r: 12 }, { w: 45, r: 12 }, { w: 45, r: 11 }] },
        { exerciseId: 'ex_calf_raise', sets: [{ w: 70, r: 15 }, { w: 70, r: 14 }, { w: 70, r: 14 }] },
      ],
    },
    // Week -2
    {
      daysAgo: 13,
      name: 'Push Day (Strength)',
      templateId: 'tpl_push',
      durationMin: 61,
      bodyweightKg: 79.3,
      exercises: [
        { exerciseId: 'ex_bench_press', sets: [{ w: 62.5, r: 8, type: 'warmup' }, { w: 85, r: 6, rpe: 8 }, { w: 85, r: 6, rpe: 8.5 }, { w: 85, r: 5, rpe: 9 }] },
        { exerciseId: 'ex_incline_db_press', sets: [{ w: 30, r: 9 }, { w: 30, r: 9 }, { w: 30, r: 8 }] },
        { exerciseId: 'ex_ohp', sets: [{ w: 52.5, r: 6 }, { w: 52.5, r: 6 }, { w: 52.5, r: 5 }] },
        { exerciseId: 'ex_lateral_raise', sets: [{ w: 12, r: 14 }, { w: 12, r: 13 }, { w: 12, r: 13 }] },
        { exerciseId: 'ex_tricep_pushdown', sets: [{ w: 32.5, r: 11 }, { w: 32.5, r: 10 }, { w: 32.5, r: 10 }] },
      ],
    },
    {
      daysAgo: 11,
      name: 'Pull Day (Hypertrophy)',
      templateId: 'tpl_pull',
      durationMin: 67,
      bodyweightKg: 79.2,
      exercises: [
        { exerciseId: 'ex_deadlift', sets: [{ w: 95, r: 5, type: 'warmup' }, { w: 140, r: 5, rpe: 8 }, { w: 140, r: 5, rpe: 8.5 }, { w: 140, r: 5, rpe: 9 }] },
        { exerciseId: 'ex_barbell_row', sets: [{ w: 75, r: 8 }, { w: 75, r: 8 }, { w: 75, r: 8 }] },
        { exerciseId: 'ex_lat_pulldown', sets: [{ w: 62.5, r: 12 }, { w: 65, r: 10 }, { w: 65, r: 10 }] },
        { exerciseId: 'ex_face_pull', sets: [{ w: 25, r: 15 }, { w: 25, r: 15 }, { w: 25, r: 14 }] },
        { exerciseId: 'ex_barbell_curl', sets: [{ w: 32.5, r: 12 }, { w: 35, r: 9 }, { w: 35, r: 9 }] },
      ],
    },
    {
      daysAgo: 9,
      name: 'Upper Pump & Core',
      templateId: 'tpl_upper',
      durationMin: 54,
      bodyweightKg: 79.0,
      exercises: [
        { exerciseId: 'ex_db_shoulder_press', sets: [{ w: 26, r: 9 }, { w: 26, r: 9 }, { w: 26, r: 8 }] },
        { exerciseId: 'ex_seated_cable_row', sets: [{ w: 60, r: 12 }, { w: 60, r: 11 }, { w: 60, r: 10 }] },
        { exerciseId: 'ex_cable_fly', sets: [{ w: 17.5, r: 14 }, { w: 17.5, r: 13 }, { w: 17.5, r: 12 }] },
        { exerciseId: 'ex_hammer_curl', sets: [{ w: 16, r: 11 }, { w: 16, r: 10 }, { w: 16, r: 10 }] },
        { exerciseId: 'ex_hanging_leg_raise', sets: [{ w: 0, r: 15 }, { w: 0, r: 14 }, { w: 0, r: 13 }] },
      ],
    },
    // Current Week
    {
      daysAgo: 5,
      name: 'Leg Day (Power)',
      templateId: 'tpl_legs',
      durationMin: 74,
      bodyweightKg: 78.8,
      notes: 'Huge squat milestone — 115 kg moved cleanly for 6s!',
      exercises: [
        { exerciseId: 'ex_squat', sets: [{ w: 70, r: 5, type: 'warmup' }, { w: 115, r: 6, rpe: 8 }, { w: 115, r: 6, rpe: 8.5 }, { w: 115, r: 5, rpe: 9 }] },
        { exerciseId: 'ex_rdl', sets: [{ w: 95, r: 8 }, { w: 95, r: 8 }, { w: 95, r: 8 }] },
        { exerciseId: 'ex_leg_press', sets: [{ w: 190, r: 12 }, { w: 190, r: 11 }, { w: 190, r: 11 }] },
        { exerciseId: 'ex_leg_curl', sets: [{ w: 47.5, r: 12 }, { w: 47.5, r: 12 }, { w: 47.5, r: 11 }] },
        { exerciseId: 'ex_calf_raise', sets: [{ w: 75, r: 15 }, { w: 75, r: 15 }, { w: 75, r: 14 }] },
      ],
    },
    {
      daysAgo: 2,
      name: 'Push Day (Strength)',
      templateId: 'tpl_push',
      durationMin: 64,
      bodyweightKg: 78.5,
      notes: 'Best bench session of the block. Felt explosive off the chest.',
      exercises: [
        { exerciseId: 'ex_bench_press', sets: [{ w: 65, r: 6, type: 'warmup' }, { w: 87.5, r: 6, rpe: 8 }, { w: 87.5, r: 6, rpe: 8.5 }, { w: 90, r: 4, rpe: 9 }] },
        { exerciseId: 'ex_incline_db_press', sets: [{ w: 32, r: 9 }, { w: 32, r: 8 }, { w: 32, r: 8 }] },
        { exerciseId: 'ex_ohp', sets: [{ w: 55, r: 6 }, { w: 55, r: 5 }, { w: 55, r: 5 }] },
        { exerciseId: 'ex_lateral_raise', sets: [{ w: 12, r: 15 }, { w: 12, r: 14 }, { w: 12, r: 14 }] },
        { exerciseId: 'ex_tricep_pushdown', sets: [{ w: 32.5, r: 12 }, { w: 35, r: 10 }, { w: 35, r: 10 }] },
      ],
    },
  ];

  // Track bests chronologically so PR badges are genuinely computed
  const bests = new Map<string, { e1rm: number; weight: number; volume: number }>();
  const workouts: Workout[] = [];

  for (let i = 0; i < rawSessions.length; i++) {
    const raw = rawSessions[i];
    const startDate = daysAgoDate(raw.daysAgo, i % 2 === 0 ? 18 : 7, 15);
    const endDate = new Date(startDate.getTime() + raw.durationMin * 60000);

    const exercises = raw.exercises.map((re) => {
      const prev = bests.get(re.exerciseId) ?? { e1rm: 0, weight: 0, volume: 0 };
      const localBest = { ...prev };

      const sets = re.sets.map((s, idx) => {
        const type = s.type ?? 'normal';
        const e1rm = calculateE1RM(s.w, s.r);
        const vol = s.w * s.r;
        const prTypes: ('1rm' | 'weight' | 'volume')[] = [];

        if (i > 2 && type !== 'warmup' && s.w > 0 && s.r > 0) {
          if (e1rm > prev.e1rm + 0.05) prTypes.push('1rm');
          if (s.w > prev.weight + 0.05) prTypes.push('weight');
          if (vol > prev.volume + 0.5) prTypes.push('volume');
        }

        if (type !== 'warmup' && s.w > 0 && s.r > 0) {
          if (e1rm > localBest.e1rm) localBest.e1rm = e1rm;
          if (s.w > localBest.weight) localBest.weight = s.w;
          if (vol > localBest.volume) localBest.volume = vol;
        }

        return {
          id: generateId('set'),
          setNumber: idx + 1,
          type,
          weightKg: roundWeight(s.w, 1),
          reps: s.r,
          rpe: s.rpe,
          completed: true,
          isPR: prTypes.length > 0,
          prTypes,
          completedAt: startDate.toISOString(),
        };
      });

      bests.set(re.exerciseId, localBest);

      return {
        id: generateId('we'),
        exerciseId: re.exerciseId,
        notes: re.notes,
        sets,
      };
    });

    const totals = calculateWorkoutTotals({ exercises });
    workouts.push({
      id: `wk_seed_${i + 1}`,
      name: raw.name,
      startedAt: startDate.toISOString(),
      completedAt: endDate.toISOString(),
      durationSec: raw.durationMin * 60,
      notes: raw.notes,
      templateId: raw.templateId,
      bodyweightKg: raw.bodyweightKg,
      exercises,
      ...totals,
      updatedAt: endDate.toISOString(),
      deletedAt: null,
      syncStatus: 'pending',
      version: 1,
    });
  }

  return workouts;
}

export function createSeedMeasurements(): BodyMeasurement[] {
  const rows = [
    { daysAgo: 42, bw: 81.4, bf: 16.8, chest: 103.5, waist: 84.5, arms: 37.8, thighs: 59.5, shoulders: 120.0 },
    { daysAgo: 35, bw: 80.7, bf: 16.3, chest: 103.8, waist: 83.4, arms: 38.0, thighs: 59.6, shoulders: 120.5 },
    { daysAgo: 28, bw: 80.2, bf: 15.8, chest: 104.2, waist: 82.6, arms: 38.1, thighs: 59.8, shoulders: 121.0 },
    { daysAgo: 21, bw: 79.8, bf: 15.4, chest: 104.5, waist: 81.9, arms: 38.3, thighs: 60.0, shoulders: 121.4 },
    { daysAgo: 14, bw: 79.2, bf: 14.9, chest: 104.9, waist: 81.1, arms: 38.5, thighs: 60.2, shoulders: 121.9 },
    { daysAgo: 7, bw: 78.8, bf: 14.4, chest: 105.2, waist: 80.4, arms: 38.7, thighs: 60.4, shoulders: 122.3 },
    { daysAgo: 2, bw: 78.5, bf: 14.0, chest: 105.5, waist: 79.8, arms: 38.9, thighs: 60.6, shoulders: 122.8 },
  ];

  return rows.map((r, i) => {
    const dateStr = toIsoDate(daysAgoDate(r.daysAgo, 8, 0));
    return {
      id: `bm_seed_${i + 1}`,
      date: dateStr,
      bodyweightKg: r.bw,
      bodyFatPct: r.bf,
      chestCm: r.chest,
      waistCm: r.waist,
      armsCm: r.arms,
      thighsCm: r.thighs,
      shouldersCm: r.shoulders,
      updatedAt: `${dateStr}T08:00:00.000Z`,
      deletedAt: null,
      syncStatus: 'pending',
      version: 1,
    };
  });
}

export async function createSamplePhotos(): Promise<ProgressPhoto[]> {
  const beforeDate = toIsoDate(daysAgoDate(42, 8, 0));
  const afterDate = toIsoDate(daysAgoDate(2, 8, 0));

  const [beforeFront, afterFront, afterSide] = await Promise.all([
    generateSampleProgressBlob({
      label: 'Baseline',
      weekText: 'Week 1',
      weightText: '81.4 kg',
      bfText: '16.8% BF',
      pose: 'front',
      accent: '#38bdf8',
      shoulderScale: 0.94,
      waistScale: 1.12,
    }),
    generateSampleProgressBlob({
      label: 'Current',
      weekText: 'Week 6',
      weightText: '78.5 kg',
      bfText: '14.0% BF',
      pose: 'front',
      accent: '#a3e635',
      shoulderScale: 1.07,
      waistScale: 0.92,
    }),
    generateSampleProgressBlob({
      label: 'Current',
      weekText: 'Week 6',
      weightText: '78.5 kg',
      bfText: '14.0% BF',
      pose: 'side',
      accent: '#a3e635',
      shoulderScale: 1.06,
      waistScale: 0.9,
    }),
  ]);

  return [
    {
      id: 'photo_sample_1',
      date: beforeDate,
      pose: 'front',
      bodyweightKg: 81.4,
      notes: 'Sample baseline check-in. Upload your own photos anytime!',
      mimeType: 'image/jpeg',
      width: beforeFront.width,
      height: beforeFront.height,
      sizeBytes: beforeFront.blob.size,
      blob: beforeFront.blob,
      thumbnailBlob: beforeFront.thumbnailBlob,
      isSample: true,
      updatedAt: `${beforeDate}T08:00:00.000Z`,
      deletedAt: null,
      syncStatus: 'pending',
      version: 1,
    },
    {
      id: 'photo_sample_2',
      date: afterDate,
      pose: 'front',
      bodyweightKg: 78.5,
      notes: 'Sample Week 6 check-in (-2.9 kg, waist down 4.7 cm).',
      mimeType: 'image/jpeg',
      width: afterFront.width,
      height: afterFront.height,
      sizeBytes: afterFront.blob.size,
      blob: afterFront.blob,
      thumbnailBlob: afterFront.thumbnailBlob,
      isSample: true,
      updatedAt: `${afterDate}T08:00:00.000Z`,
      deletedAt: null,
      syncStatus: 'pending',
      version: 1,
    },
    {
      id: 'photo_sample_3',
      date: afterDate,
      pose: 'side',
      bodyweightKg: 78.5,
      notes: 'Sample Week 6 side profile.',
      mimeType: 'image/jpeg',
      width: afterSide.width,
      height: afterSide.height,
      sizeBytes: afterSide.blob.size,
      blob: afterSide.blob,
      thumbnailBlob: afterSide.thumbnailBlob,
      isSample: true,
      updatedAt: `${afterDate}T08:05:00.000Z`,
      deletedAt: null,
      syncStatus: 'pending',
      version: 1,
    },
  ];
}
