// The exercise library: what each exercise is, how to do it, what to watch for, what can
// stand in for it, and its animation. Coordinates are in the drawing's space (figure.ts):
// the floor is at y 150, and a standing figure's ankle is at (100, 146), facing right.
import { L, OVERHEAD, type Anim, type Foot, type Key, type Muscle, type Pt } from './figure';
import type { FootAnim } from './foot';

export type Pattern = 'hinge' | 'squat' | 'push' | 'pull' | 'core' | 'lower-leg' | 'power';
export const PATTERNS: { id: Pattern; label: string }[] = [
  { id: 'hinge', label: 'Hinge' },
  { id: 'squat', label: 'Squat & lunge' },
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'core', label: 'Core' },
  { id: 'lower-leg', label: 'Calves & feet' },
  { id: 'power', label: 'Jumps & balance' },
];

export type Equipment = 'barbell' | 'dumbbells' | 'bench' | 'rack' | 'box' | 'pullup-bar' | 'cable' | 'leg-press' | 'band' | 'towel';
export const EQUIPMENT: Record<Equipment, string> = {
  barbell: 'Barbell and plates',
  dumbbells: 'Dumbbells',
  bench: 'Flat bench',
  rack: 'Squat rack',
  box: 'Box or step',
  'pullup-bar': 'Pull-up bar',
  cable: 'Cable machine',
  'leg-press': 'Leg press machine',
  band: 'Resistance band',
  towel: 'Towel',
};

/** How the exercise is measured: by the weight lifted, by reps of your own bodyweight, or by time held. */
export type Load = 'weight' | 'reps' | 'time';

export const MUSCLES: Record<Muscle, string> = {
  quads: 'front of thighs (quads)',
  hamstrings: 'back of thighs (hamstrings)',
  glutes: 'glutes',
  calves: 'calves',
  adductors: 'inner thighs',
  chest: 'chest',
  shoulders: 'shoulders',
  triceps: 'triceps',
  biceps: 'biceps',
  'upper-back': 'upper back',
  lats: 'lats',
  'lower-back': 'lower back',
  abs: 'abs',
  obliques: 'obliques',
  grip: 'grip',
  feet: 'foot muscles',
};

export interface Alternative {
  id: string;
  why: string;
}

export interface Exercise {
  id: string;
  name: string;
  aka?: string[];
  pattern: Pattern;
  equipment: Equipment[];
  load: Load;
  /** Done one side at a time: the sets are per leg or per arm. */
  perSide?: boolean;
  primary: Muscle[];
  secondary: Muscle[];
  summary: string;
  steps: string[];
  mistakes: string[];
  alternatives: Alternative[];
  anim: Anim | FootAnim;
  /** The key pose for the list's thumbnail (default 0). */
  thumb?: number;
}

export const isFoot = (a: Anim | FootAnim): a is FootAnim => 'view' in a && a.view === 'foot';

// Pose helpers.

const ANKLE: Pt = [100, 146];
const STAND: Key['feet'] = [{ ankle: ANKLE }];
/** Standing tall, hands hanging. */
const TALL: Pt = [99, 77];
const deg = (r: number) => (r * 180) / Math.PI;
/** The torso's lean for shoulders toward `to` from the hip. */
const lean = (hip: Pt, to: Pt) => deg(Math.atan2(to[0] - hip[0], -(to[1] - hip[1])));
/** A body held in one straight line from the ankle to `shoulder`: where its hip is, and its lean. */
function straight(ankle: Pt, shoulder: Pt): { hip: Pt; torso: number } {
  const dx = shoulder[0] - ankle[0];
  const dy = shoulder[1] - ankle[1];
  const len = Math.hypot(dx, dy);
  return { hip: [shoulder[0] - (dx / len) * L.torso, shoulder[1] - (dy / len) * L.torso], torso: deg(Math.atan2(dx, -dy)) };
}
const k = (hip: Pt, torso: number, feet: Key['feet'], move: number, hold: number, cue: string, more: Partial<Key> = {}): Key =>
  ({ hip, torso, feet, move, hold, cue, ...more });
/** A straight-body key (planks and push-ups). */
const kb = (ankle: Foot, shoulder: Pt, move: number, hold: number, cue: string, more: Partial<Key> = {}): Key => {
  const s = straight(ankle.ankle, shoulder);
  return k(s.hip, s.torso, [ankle], move, hold, cue, more);
};

// Shared keyframes.

const toes = (x: number, y = 133): Foot => ({ ankle: [x, y], angle: 160 });
const pushTop = (cue: string, more: Partial<Key> = {}) => kb(toes(16), [124, 96], 0.9, 0.5, cue, { hands: [[126, 146]], ...more });
const pushLow = (cue: string) => kb(toes(16), [130, 128], 1.2, 0.3, cue, { hands: [[126, 146]] });

const rdlKeys = (bottomHand: Pt, torso: number): Key[] => [
  k(TALL, 0, STAND, 0.9, 0.4, 'Drive your hips forward to stand tall. Squeeze your glutes at the top.', { hands: [[101, 87]] }),
  k([80, 86], torso, STAND, 1.5, 0.3, 'Push your hips back with soft knees and a flat back, until you feel a stretch in your hamstrings.', { hands: [bottomHand] }),
];

const deadliftKeys = (bottom: Pt, mid: Pt): Key[] => [
  k([76, 102], 64, STAND, 0.9, 0.6, 'Bar over your mid-foot, shins near it. Back flat, chest proud, brace your middle.', { hands: [bottom] }),
  k([86, 95], 42, STAND, 0.7, 0, 'Push the floor away. Hips and shoulders rise together.', { hands: [mid] }),
  k(TALL, 0, STAND, 0.7, 0.7, 'Stand tall and squeeze your glutes. Don’t lean back.', { hands: [[101, 87]] }),
  k([86, 95], 42, STAND, 0.8, 0, 'Hips back first, keeping the weight close to your legs.', { hands: [mid] }),
];

const splitFeet = (back: Pt, front: Pt = [122, 146]): Key['feet'] => [{ ankle: front }, { ankle: back, angle: 135 }];

const calfFeet = (up: boolean): Key['feet'] => [up ? { ankle: [103.5, 136.4], angle: 130 } : { ankle: ANKLE }];

const bridge = (top: boolean, far?: Foot): Key =>
  top
    ? k([92, 118], lean([92, 118], [50, 140]), [{ ankle: [122, 146] }, far], 1, 1, 'Drive through your heels and lift your hips until your body is straight from shoulders to knees. Squeeze.', { hands: [[104, 147]] })
    : k([90, 140], -90, [{ ankle: [122, 146] }, far], 1.2, 0.4, 'Lower slowly until your hips just touch the floor.', { hands: [[98, 147]] });

const sidePlankUp = straight([14, 144], [124, 118]);

// The exercises.

export const EXERCISES: Exercise[] = [
  // Hinge
  {
    id: 'deadlift',
    name: 'Barbell deadlift',
    aka: ['Conventional deadlift'],
    pattern: 'hinge',
    equipment: ['barbell'],
    load: 'weight',
    primary: ['glutes', 'hamstrings'],
    secondary: ['lower-back', 'quads', 'upper-back', 'grip'],
    summary: 'Lift a loaded bar from the floor to standing. The best single exercise for the whole back of your body.',
    steps: [
      'Stand with feet hip-width apart, the bar over the middle of your feet, about an inch from your shins.',
      'Hinge down and grip the bar just outside your legs. Pull your shoulders down and back, take a big breath and brace your middle.',
      'Push the floor away so the bar slides up your legs, hips and shoulders rising together.',
      'Stand tall with your glutes squeezed, then lower along the same path: hips back first, then bend your knees once the bar passes them.',
    ],
    mistakes: [
      'Rounding your back, at the start or as you tire. Lower the weight if you can’t keep it flat.',
      'Hips shooting up first, which turns it into a stiff-legged pull with your lower back.',
      'Letting the bar drift away from your legs.',
      'Leaning back at the top.',
    ],
    alternatives: [
      { id: 'db-deadlift', why: 'No barbell: the same movement with a dumbbell in each hand.' },
      { id: 'rdl', why: 'Starts from standing, so there’s no lift from the floor to learn.' },
      { id: 'hip-thrust', why: 'Works the glutes hard with much less load on your lower back.' },
    ],
    anim: { keys: deadliftKeys([104, 133], [102, 113]), gear: { kind: 'barbell' } },
  },
  {
    id: 'db-deadlift',
    name: 'Dumbbell deadlift',
    pattern: 'hinge',
    equipment: ['dumbbells'],
    load: 'weight',
    primary: ['glutes', 'hamstrings', 'quads'],
    secondary: ['lower-back', 'grip'],
    summary: 'A deadlift with a dumbbell in each hand at your sides. Easier to learn than the barbell, and gentle on your back.',
    steps: [
      'Stand with feet hip-width apart, a dumbbell in each hand at your sides.',
      'Sit your hips back and bend your knees until the dumbbells nearly reach the floor, back flat and chest up.',
      'Push the floor away and stand tall, squeezing your glutes.',
      'If the heaviest dumbbells feel easy, take 3 seconds to lower each rep.',
    ],
    mistakes: ['Rounding your back to reach the floor.', 'Letting the dumbbells swing forward, away from your legs.'],
    alternatives: [
      { id: 'deadlift', why: 'With a barbell you can load much heavier.' },
      { id: 'db-rdl', why: 'Puts more of the work on your hamstrings.' },
    ],
    anim: {
      keys: [
        k([78, 108], 40, STAND, 1.2, 0.4, 'Sit back and bend your knees until the dumbbells nearly touch the floor. Back flat.', { hands: [[104, 128]] }),
        k(TALL, 0, STAND, 0.9, 0.6, 'Push the floor away and stand tall.'),
      ],
      gear: { kind: 'dumbbells' },
    },
  },
  {
    id: 'rdl',
    name: 'Romanian deadlift',
    aka: ['RDL'],
    pattern: 'hinge',
    equipment: ['barbell'],
    load: 'weight',
    primary: ['hamstrings', 'glutes'],
    secondary: ['lower-back', 'grip'],
    summary: 'From standing, push your hips back and lower the bar along your legs until your hamstrings stretch.',
    steps: [
      'Stand tall holding the bar at your thighs, hands just outside your legs, knees soft.',
      'Push your hips straight back, sliding the bar down your thighs. Keep your back flat and your shins nearly upright.',
      'Stop when you feel a strong stretch in your hamstrings, usually just below the knee.',
      'Drive your hips forward to stand tall.',
    ],
    mistakes: [
      'Bending your knees more and more, which turns it into a squat.',
      'Reaching lower than your hamstrings allow and rounding your back to get there.',
      'Letting the bar drift away from your legs.',
    ],
    alternatives: [
      { id: 'db-rdl', why: 'No barbell: the same with dumbbells.' },
      { id: 'single-leg-rdl', why: 'One leg at a time, which also trains balance.' },
      { id: 'glute-bridge', why: 'No weights and no bending over, if your back needs a break.' },
    ],
    anim: { keys: rdlKeys([106, 122], 72), gear: { kind: 'barbell' } },
    thumb: 1,
  },
  {
    id: 'db-rdl',
    name: 'Dumbbell Romanian deadlift',
    aka: ['Dumbbell RDL'],
    pattern: 'hinge',
    equipment: ['dumbbells'],
    load: 'weight',
    primary: ['hamstrings', 'glutes'],
    secondary: ['lower-back', 'grip'],
    summary: 'A Romanian deadlift with a dumbbell in each hand, sliding them down your thighs to mid-shin.',
    steps: [
      'Stand with soft knees, a dumbbell in each hand in front of your thighs.',
      'Push your hips back with a flat back, sliding the dumbbells down your thighs toward mid-shin.',
      'Stop when you feel a hamstring stretch, then drive your hips forward to stand.',
    ],
    mistakes: ['Rounding your back to reach lower.', 'Squatting down instead of pushing your hips back.'],
    alternatives: [
      { id: 'rdl', why: 'A barbell lets you go heavier.' },
      { id: 'single-leg-rdl', why: 'Harder with the same dumbbells, and trains balance.' },
    ],
    anim: { keys: rdlKeys([108, 128], 78), gear: { kind: 'dumbbells' } },
    thumb: 1,
  },
  {
    id: 'single-leg-rdl',
    name: 'Single-leg Romanian deadlift',
    aka: ['Single-leg RDL'],
    pattern: 'hinge',
    equipment: ['dumbbells'],
    load: 'weight',
    perSide: true,
    primary: ['hamstrings', 'glutes'],
    secondary: ['lower-back', 'feet'],
    summary: 'Balance on one leg and hinge forward as the other leg reaches back. Builds the hips and ankles that keep you steady on rough ground.',
    steps: [
      'Stand on one leg, knee soft, holding a dumbbell in the opposite hand.',
      'Hinge forward as your free leg extends straight behind you, like a seesaw. Keep your hips square to the floor.',
      'Go until your body is nearly level or you feel a strong hamstring stretch.',
      'Drive your standing hip forward to come back up. Do all the reps on one side, then switch.',
    ],
    mistakes: [
      'Opening your hip so your back leg’s toes point out to the side.',
      'Bending the standing knee a lot, which takes the work off your hamstring.',
      'Rushing. Slow reps are easier to balance.',
    ],
    alternatives: [
      { id: 'db-rdl', why: 'Both feet down, if balance is the limit.' },
      { id: 'single-leg-glute-bridge', why: 'One leg at a time with no balance needed.' },
    ],
    anim: {
      keys: [
        k(TALL, 0, [{ ankle: ANKLE }, { ankle: [92, 136], angle: 150 }], 1, 0.4, 'Stand tall on one leg with a soft knee.'),
        k([90, 82], 80, [{ ankle: ANKLE }, { ankle: [19.6, 92], angle: 180 }], 1.5, 0.5, 'Hinge forward as your free leg reaches back. Hips stay square.'),
      ],
      gear: { kind: 'dumbbell' },
    },
    thumb: 1,
  },
  {
    id: 'hip-thrust',
    name: 'Hip thrust',
    aka: ['Barbell hip thrust'],
    pattern: 'hinge',
    equipment: ['barbell', 'bench'],
    load: 'weight',
    primary: ['glutes'],
    secondary: ['hamstrings', 'quads'],
    summary: 'With your upper back on a bench and a bar across your hips, drive your hips up. Loads the glutes hard with little strain on the back.',
    steps: [
      'Sit on the floor with your shoulder blades against the edge of a bench and the bar across your hip crease (a pad helps).',
      'Plant your feet flat about hip-width apart, so your shins are upright at the top.',
      'Tuck your chin, brace, and drive through your heels until your body is level from shoulders to knees.',
      'Squeeze your glutes for a second at the top, then lower under control.',
    ],
    mistakes: [
      'Arching your lower back at the top instead of finishing with your glutes.',
      'Feet too far out (you’ll feel it in your hamstrings) or too close (you’ll feel it in your quads).',
    ],
    alternatives: [
      { id: 'glute-bridge', why: 'On the floor with no bench or bar.' },
      { id: 'single-leg-glute-bridge', why: 'Harder without any weight.' },
    ],
    anim: {
      keys: [
        k([88, 128], lean([88, 128], [52, 102.6]), [{ ankle: [128, 146] }], 1, 0.3, 'Lower until your hips are a few inches off the floor.'),
        k([96, 100], -90, [{ ankle: [128, 146] }], 1, 0.8, 'Drive through your heels until you’re level from shoulders to knees. Squeeze.'),
      ],
      gear: { kind: 'barbell', at: { from: 'hip', along: 0, out: 11 } },
      props: [{ kind: 'bench', x: 8, y: 110, w: 48 }],
    },
    thumb: 1,
  },
  {
    id: 'glute-bridge',
    name: 'Glute bridge',
    pattern: 'hinge',
    equipment: [],
    load: 'reps',
    primary: ['glutes'],
    secondary: ['hamstrings'],
    summary: 'Lying on your back with knees bent, lift your hips toward the ceiling.',
    steps: [
      'Lie on your back, knees bent, feet flat and hip-width apart, arms at your sides.',
      'Brace your middle and drive through your heels to lift your hips until your body is straight from shoulders to knees.',
      'Squeeze your glutes for a second at the top, then lower slowly.',
    ],
    mistakes: ['Arching your lower back to get higher.', 'Pushing through your toes, which lets your heels lift.'],
    alternatives: [
      { id: 'single-leg-glute-bridge', why: 'Harder: one leg at a time.' },
      { id: 'hip-thrust', why: 'Add a bar and a bench to load it heavier.' },
    ],
    anim: { keys: [bridge(false), bridge(true)], elbow: 1 },
    thumb: 1,
  },
  {
    id: 'single-leg-glute-bridge',
    name: 'Single-leg glute bridge',
    pattern: 'hinge',
    equipment: [],
    load: 'reps',
    perSide: true,
    primary: ['glutes'],
    secondary: ['hamstrings', 'abs'],
    summary: 'A glute bridge on one leg, with the other leg held straight.',
    steps: [
      'Lie on your back with one knee bent and that foot flat. Straighten the other leg.',
      'Drive through the planted heel to lift your hips level. Don’t let the free side drop.',
      'Lower slowly. Do all the reps on one side, then switch.',
    ],
    mistakes: ['Hips tilting toward the free leg.', 'Arching your lower back instead of squeezing your glute.'],
    alternatives: [
      { id: 'glute-bridge', why: 'Both feet down, if one leg is too hard.' },
      { id: 'hip-thrust', why: 'Load both legs with a bar.' },
    ],
    anim: {
      keys: [
        bridge(false, { ankle: [136, 89], angle: 30 }),
        bridge(true, { ankle: [150, 84], angle: 55 }),
      ],
      elbow: 1,
    },
    thumb: 1,
  },

  // Squat and lunge
  {
    id: 'back-squat',
    name: 'Barbell back squat',
    aka: ['Back squat'],
    pattern: 'squat',
    equipment: ['barbell', 'rack'],
    load: 'weight',
    primary: ['quads', 'glutes'],
    secondary: ['adductors', 'lower-back', 'abs'],
    summary: 'Squat with a bar across your upper back. The classic lift for strong legs.',
    steps: [
      'Set the bar in the rack at chest height. Step under it so it rests across your upper back, not your neck, and grip it just outside your shoulders.',
      'Stand up to lift it off, take two small steps back, and set your feet about shoulder-width apart, toes turned out a little.',
      'Brace, then sit down between your heels, knees tracking over your toes, until your thighs are at least level with the floor.',
      'Drive up through your whole foot, keeping your chest up.',
      'Set the safety bars just below your lowest point, so you can let a failed rep rest on them.',
    ],
    mistakes: [
      'Knees caving inward on the way up.',
      'Heels lifting, which usually means tight ankles: try a small plate under your heels.',
      'Chest dropping so the bar tips forward.',
      'Squatting heavy without safeties or a spotter.',
    ],
    alternatives: [
      { id: 'leg-press', why: 'Loads the legs heavily with no balance or bar on your back, and safe alone.' },
      { id: 'goblet-squat', why: 'A dumbbell held at your chest: easier to learn and needs no rack.' },
      { id: 'bulgarian-split-squat', why: 'One leg at a time, heavy work with lighter weights.' },
    ],
    anim: {
      keys: [
        k([102, 77], 0, STAND, 1, 0.5, 'Brace your middle, bar on your upper back.'),
        k([76, 114], 40, STAND, 1.5, 0.3, 'Sit down between your heels, knees over your toes, chest up.'),
      ],
      gear: { kind: 'barbell', at: { from: 'shoulder', along: 4, out: -10 } },
      elbow: 1,
    },
    thumb: 1,
  },
  {
    id: 'goblet-squat',
    name: 'Goblet squat',
    pattern: 'squat',
    equipment: ['dumbbells'],
    load: 'weight',
    primary: ['quads', 'glutes'],
    secondary: ['adductors', 'abs', 'upper-back'],
    summary: 'Squat holding one dumbbell upright at your chest. The best way to learn to squat.',
    steps: [
      'Hold a dumbbell upright against your chest with both hands under the top end.',
      'Stand with feet a little wider than your hips, toes turned out slightly.',
      'Sit down between your heels until your thighs are about level, chest up, elbows inside your knees.',
      'Drive up through your whole foot.',
    ],
    mistakes: [
      'Letting the dumbbell drift away from your chest.',
      'Heels lifting: try a small plate under them, and work on ankle mobility.',
      'Knees caving in.',
    ],
    alternatives: [
      { id: 'bodyweight-squat', why: 'No weight at all.' },
      { id: 'back-squat', why: 'Once the heaviest dumbbell is easy.' },
      { id: 'leg-press', why: 'A machine, if squatting bothers your back.' },
    ],
    anim: {
      keys: [
        k(TALL, 0, STAND, 1, 0.6, 'Dumbbell at your chest, feet a little wide.', { hands: [[114, 40]] }),
        k([79, 117], 26, STAND, 1.4, 0.4, 'Sit down between your heels, chest up, thighs about level.', { hands: [[114, 82]] }),
      ],
      gear: { kind: 'goblet' },
    },
    thumb: 1,
  },
  {
    id: 'bodyweight-squat',
    name: 'Bodyweight squat',
    aka: ['Air squat'],
    pattern: 'squat',
    equipment: [],
    load: 'reps',
    primary: ['quads', 'glutes'],
    secondary: ['adductors'],
    summary: 'A squat with no weight, arms forward for balance.',
    steps: [
      'Stand with feet a little wider than your hips, toes turned out slightly.',
      'Reach your arms forward as you sit down between your heels, until your thighs are about level.',
      'Stand up through your whole foot.',
      'When 20 in a row are easy, slow down: 3 seconds down, pause, then up.',
    ],
    mistakes: ['Heels lifting.', 'Knees caving in.', 'Only bending a little: aim for thighs level with the floor.'],
    alternatives: [
      { id: 'goblet-squat', why: 'Add a dumbbell when it gets easy.' },
      { id: 'split-squat', why: 'Harder without weights: one leg does most of the work.' },
    ],
    anim: {
      keys: [
        k(TALL, 0, STAND, 1, 0.5, 'Stand tall, arms forward.', { hands: [[150, 42]] }),
        k([76, 114], 36, STAND, 1.3, 0.3, 'Sit down between your heels, thighs about level.', { hands: [[152, 90]] }),
      ],
    },
    thumb: 1,
  },
  {
    id: 'split-squat',
    name: 'Split squat',
    pattern: 'squat',
    equipment: ['dumbbells'],
    load: 'weight',
    perSide: true,
    primary: ['quads', 'glutes'],
    secondary: ['adductors'],
    summary: 'With one foot well ahead of the other, drop your back knee toward the floor and stand back up.',
    steps: [
      'Stand in a long stagger, about 3 feet from front heel to back toes, a dumbbell in each hand.',
      'Drop your back knee straight down until it nearly touches the floor. Your front knee stays over your middle toes.',
      'Push up through your front heel. Do all the reps on one side, then switch.',
    ],
    mistakes: ['A short stance that pushes your front knee far past your toes.', 'Leaning forward over the front leg.', 'Pushing off the back foot.'],
    alternatives: [
      { id: 'bulgarian-split-squat', why: 'Harder: back foot on a bench.' },
      { id: 'reverse-lunge', why: 'Adds a step back each rep.' },
      { id: 'goblet-squat', why: 'Both legs at once, if balance is a problem.' },
    ],
    anim: {
      keys: [
        k([96, 82], 0, splitFeet([64, 136]), 1, 0.4, 'Long stance, weight on the front foot.'),
        k([94, 112], 4, splitFeet([64, 136]), 1.4, 0.3, 'Drop your back knee straight down, front knee over your toes.'),
      ],
      gear: { kind: 'dumbbells' },
    },
    thumb: 1,
  },
  {
    id: 'bulgarian-split-squat',
    name: 'Bulgarian split squat',
    aka: ['Rear-foot-elevated split squat'],
    pattern: 'squat',
    equipment: ['dumbbells', 'bench'],
    load: 'weight',
    perSide: true,
    primary: ['quads', 'glutes'],
    secondary: ['adductors', 'hamstrings'],
    summary: 'A split squat with your back foot’s laces resting on a bench. Hard work for each leg with modest weights.',
    steps: [
      'Stand a stride in front of a knee-high bench and rest the laces of your back foot on it.',
      'Set your front foot far enough out that your shin stays roughly upright at the bottom.',
      'Holding a dumbbell in each hand, lower until your front thigh is about level. Keep your weight on the front leg.',
      'Push up through your front heel. Do all the reps on one side, then switch.',
    ],
    mistakes: ['Front foot too close, so your knee shoots forward and your heel lifts.', 'Pushing up with the back leg.', 'Bouncing out of the bottom.'],
    alternatives: [
      { id: 'split-squat', why: 'Back foot on the floor: easier to balance.' },
      { id: 'step-up', why: 'Also one leg at a time, with less knee bend.' },
    ],
    anim: {
      keys: [
        k([100, 82], 4, [{ ankle: [124, 146] }, { ankle: [60, 104], angle: -100 }], 1, 0.4, 'Back foot’s laces on the bench, weight on the front leg.'),
        k([96, 114], 12, [{ ankle: [124, 146] }, { ankle: [60, 104], angle: -100 }], 1.4, 0.3, 'Lower until your front thigh is about level.'),
      ],
      gear: { kind: 'dumbbells' },
      props: [{ kind: 'bench', x: 20, y: 110, w: 44 }],
    },
    thumb: 1,
  },
  {
    id: 'reverse-lunge',
    name: 'Reverse lunge',
    pattern: 'squat',
    equipment: ['dumbbells'],
    load: 'weight',
    perSide: true,
    primary: ['quads', 'glutes'],
    secondary: ['adductors', 'hamstrings'],
    summary: 'Step back into a lunge, then return to standing. Easier on the knees than stepping forward.',
    steps: [
      'Stand tall with a dumbbell in each hand (or none).',
      'Take a long step back and lower your back knee toward the floor, most of your weight on the front foot.',
      'Push through your front heel to bring your back foot forward and stand tall.',
      'Alternate legs, or do all the reps on one side first.',
    ],
    mistakes: ['A short step, which crowds your front knee.', 'Wobbling: take a slightly wider stance, as if on train tracks rather than a tightrope.'],
    alternatives: [
      { id: 'split-squat', why: 'No stepping, so it’s easier to balance.' },
      { id: 'step-up', why: 'Another one-leg exercise for the same muscles.' },
    ],
    anim: {
      keys: [
        k(TALL, 0, [{ ankle: ANKLE }, { ankle: [97.5, 144] }], 0.8, 0.4, 'Stand tall, then step back long.'),
        k([97, 86], 0, [{ ankle: ANKLE }, { ankle: [76, 128], angle: 120 }], 0.5, 0, 'Step back long.'),
        k([80, 112], 5, [{ ankle: ANKLE }, { ankle: [44, 136], angle: 135 }], 0.9, 0.3, 'Lower your back knee toward the floor.'),
        k([95, 88], 0, [{ ankle: ANKLE }, { ankle: [76, 128], angle: 120 }], 0.7, 0, 'Push through your front heel to come back.'),
      ],
      gear: { kind: 'dumbbells' },
    },
    thumb: 2,
  },
  {
    id: 'step-up',
    name: 'Step-up',
    pattern: 'squat',
    equipment: ['box', 'dumbbells'],
    load: 'weight',
    perSide: true,
    primary: ['quads', 'glutes'],
    secondary: ['calves', 'hamstrings'],
    summary: 'Step up onto a box with one leg doing the work, then lower slowly. Builds climbing strength.',
    steps: [
      'Stand facing a knee-high box (16–20 inches), a dumbbell in each hand.',
      'Put your whole foot on the box. Drive up through that heel to stand tall on the box, without pushing off your back foot.',
      'Lower slowly on the same leg. Do all the reps on one side, then switch.',
    ],
    mistakes: ['Bouncing off the back foot.', 'Only the front of your foot on the box.', 'Dropping back down instead of lowering slowly.'],
    alternatives: [
      { id: 'bulgarian-split-squat', why: 'One leg at a time, without a box.' },
      { id: 'reverse-lunge', why: 'No box needed.' },
      { id: 'step-down', why: 'The lowering part on its own, at bodyweight.' },
    ],
    anim: {
      keys: [
        k([92, 86], 18, [{ ankle: [120, 112] }, { ankle: [86, 146] }], 0.8, 0.4, 'Whole foot on the box.'),
        k([108, 60], 8, [{ ankle: [120, 112] }, { ankle: [100, 112], angle: 110 }], 0.8, 0, 'Drive up through your heel. Don’t push off the back foot.'),
        k([118, 44], 0, [{ ankle: [120, 112] }, { ankle: [115.5, 110] }], 0.4, 0.4, 'Stand tall on the box.'),
        k([108, 60], 8, [{ ankle: [120, 112] }, { ankle: [100, 112], angle: 110 }], 0.8, 0, 'Lower slowly on the same leg.'),
      ],
      gear: { kind: 'dumbbells' },
      props: [{ kind: 'box', x: 106, y: 116, w: 50 }],
      view: OVERHEAD,
    },
    thumb: 1,
  },
  {
    id: 'step-down',
    name: 'Eccentric step-down',
    aka: ['Heel tap', 'Slow step-down'],
    pattern: 'squat',
    equipment: ['box'],
    load: 'reps',
    perSide: true,
    primary: ['quads'],
    secondary: ['glutes'],
    summary: 'Standing on a low step on one leg, lower the other heel to the floor over 3 seconds. Builds the quads for long descents.',
    steps: [
      'Stand on a 6–8 inch step on one leg, the other foot hanging off the front.',
      'Bend the standing knee to lower the free heel toward the floor, taking 3 seconds. Keep your knee over your toes and hips level.',
      'Tap the floor lightly, without putting weight on it, and stand back up.',
      'Do all the reps on one side, then switch. Hold dumbbells once bodyweight is easy.',
    ],
    mistakes: ['Dropping the last few inches.', 'Knee caving inward.', 'One hip dropping.'],
    alternatives: [
      { id: 'step-up', why: 'Works the same muscles on the way up.' },
      { id: 'split-squat', why: 'No step needed.' },
    ],
    anim: {
      keys: [
        k([91, 60], 0, [{ ankle: [92, 128] }, { ankle: [112, 124], angle: 80 }], 1, 0.4, 'Stand tall on one leg, the other foot off the front of the step.'),
        k([80, 86], 22, [{ ankle: [92, 128] }, { ankle: [118, 140], angle: 80 }], 3, 0.2, 'Take 3 seconds to lower your heel to the floor. Knee over your toes.'),
      ],
      props: [{ kind: 'box', x: 50, y: 132, w: 56 }],
      view: OVERHEAD,
    },
    thumb: 1,
  },
  {
    id: 'leg-press',
    name: 'Leg press',
    pattern: 'squat',
    equipment: ['leg-press'],
    load: 'weight',
    primary: ['quads', 'glutes'],
    secondary: ['adductors'],
    summary: 'Push a weighted platform away with your feet on a leg press machine. Heavy leg work without a bar on your back.',
    steps: [
      'Sit with your back and hips flat against the pad, feet shoulder-width on the platform.',
      'Release the safety handles and lower the platform until your knees are near your chest, without your lower back lifting off the pad.',
      'Push through your whole foot until your legs are nearly straight. Don’t lock your knees.',
      'Put the safety handles back before you get off.',
    ],
    mistakes: ['Lowering so far that your hips curl up off the pad.', 'Locking your knees straight at the top.', 'Knees caving in.'],
    alternatives: [
      { id: 'back-squat', why: 'The free-weight version.' },
      { id: 'goblet-squat', why: 'No machine needed.' },
    ],
    anim: {
      keys: [
        k([56, 122], -50, [{ ankle: [111, 79], angle: -40 }], 1.1, 0.4, 'Push until your legs are nearly straight. Don’t lock your knees.', { hands: [[64, 126]] }),
        k([56, 122], -50, [{ ankle: [88, 98], angle: -40 }], 1.5, 0.3, 'Lower until your knees come toward your chest, back flat on the pad.', { hands: [[64, 126]] }),
      ],
      gear: { kind: 'platform' },
      props: [{ kind: 'sled', from: [100, 112], to: [150, 70], seat: [52, 136], back: [10, 100] }, { kind: 'box', x: 30, y: 138, w: 30 }],
    },
    thumb: 1,
  },

  // Push
  {
    id: 'bench-press',
    name: 'Bench press',
    aka: ['Barbell bench press'],
    pattern: 'push',
    equipment: ['barbell', 'bench', 'rack'],
    load: 'weight',
    primary: ['chest', 'triceps'],
    secondary: ['shoulders'],
    summary: 'Lying on a bench, lower a bar to your chest and press it back up.',
    steps: [
      'Lie on the bench with your eyes under the bar, feet flat on the floor.',
      'Grip the bar a little wider than your shoulders. Squeeze your shoulder blades together and down.',
      'Unrack it and lower it to your lower chest, elbows angled about 45° from your sides.',
      'Press up and slightly back until your arms are straight.',
      'Use a spotter or safety arms set just below your chest. Without them, choose dumbbells instead.',
    ],
    mistakes: ['Elbows flared straight out to the sides.', 'Bouncing the bar off your chest.', 'Hips lifting off the bench.', 'Benching heavy alone with no safeties.'],
    alternatives: [
      { id: 'db-bench-press', why: 'Safe without a spotter: you can just drop the dumbbells to the sides.' },
      { id: 'push-up', why: 'No equipment at all.' },
    ],
    anim: {
      keys: [
        k([98, 100], -90, [{ ankle: [126, 146] }], 1, 0.5, 'Bar over your shoulders, arms straight, shoulder blades squeezed.', { hands: [[56, 48]] }),
        k([98, 100], -90, [{ ankle: [126, 146] }], 1.5, 0.2, 'Lower to your lower chest, elbows about 45° from your sides.', { hands: [[62, 82]] }),
      ],
      gear: { kind: 'barbell' },
      props: [{ kind: 'bench', x: 10, y: 110, w: 110 }],
    },
    thumb: 1,
  },
  {
    id: 'db-bench-press',
    name: 'Dumbbell bench press',
    pattern: 'push',
    equipment: ['dumbbells', 'bench'],
    load: 'weight',
    primary: ['chest', 'triceps'],
    secondary: ['shoulders'],
    summary: 'A bench press with a dumbbell in each hand. Safe to push hard without a spotter.',
    steps: [
      'Sit on the end of the bench with the dumbbells on your thighs, then lie back, bringing them to your chest.',
      'Press them up over your shoulders.',
      'Lower until they’re beside your chest, elbows angled about 45° from your sides, then press back up.',
      'If a rep fails, lower the dumbbells to your chest and drop them to the sides.',
    ],
    mistakes: ['Elbows flared straight out.', 'Letting the dumbbells drift toward your face.'],
    alternatives: [
      { id: 'bench-press', why: 'A barbell, with a spotter or safeties.' },
      { id: 'push-up', why: 'No equipment.' },
    ],
    anim: {
      keys: [
        k([98, 100], -90, [{ ankle: [126, 146] }], 1, 0.5, 'Dumbbells over your shoulders, arms straight.', { hands: [[56, 48]] }),
        k([98, 100], -90, [{ ankle: [126, 146] }], 1.5, 0.2, 'Lower beside your chest, elbows about 45° from your sides.', { hands: [[62, 90]] }),
      ],
      gear: { kind: 'dumbbells' },
      props: [{ kind: 'bench', x: 10, y: 110, w: 110 }],
    },
    thumb: 1,
  },
  {
    id: 'push-up',
    name: 'Push-up',
    pattern: 'push',
    equipment: [],
    load: 'reps',
    primary: ['chest', 'triceps'],
    secondary: ['shoulders', 'abs'],
    summary: 'Lower your straight body to the floor and push back up.',
    steps: [
      'Hands under your shoulders, a little wider. Body in one straight line from head to heels; squeeze your glutes.',
      'Lower with your elbows angled back about 45°, until your chest is a fist’s height from the floor.',
      'Push the floor away until your arms are straight, keeping your hips level.',
    ],
    mistakes: ['Hips sagging or piking up.', 'Elbows flared straight out.', 'Half reps: go all the way down.'],
    alternatives: [
      { id: 'incline-push-up', why: 'Easier: hands on a bench or box.' },
      { id: 'decline-push-up', why: 'Harder: feet up on a bench.' },
      { id: 'db-bench-press', why: 'With weights, if you have them.' },
    ],
    anim: { keys: [pushTop('Hands under your shoulders, body in one straight line.'), pushLow('Lower with your elbows angled back, chest near the floor.')] },
    thumb: 1,
  },
  {
    id: 'incline-push-up',
    name: 'Incline push-up',
    pattern: 'push',
    equipment: ['bench'],
    load: 'reps',
    primary: ['chest', 'triceps'],
    secondary: ['shoulders', 'abs'],
    summary: 'A push-up with your hands on a bench or box. The higher the hands, the easier.',
    steps: [
      'Put your hands on the edge of a sturdy bench, box or counter, a little wider than your shoulders.',
      'Walk your feet back until your body is straight from head to heels.',
      'Lower your chest to the edge, elbows angled back, and push back up.',
      'Work toward a lower surface over time, then the floor.',
    ],
    mistakes: ['Hips sagging.', 'Elbows flared straight out.'],
    alternatives: [
      { id: 'push-up', why: 'Harder: on the floor.' },
      { id: 'db-bench-press', why: 'With weights.' },
    ],
    anim: {
      keys: [
        kb({ ankle: [44, 134], angle: 150 }, [136, 70], 0.9, 0.5, 'Hands on the edge, body in one straight line.', { hands: [[142, 122]] }),
        kb({ ankle: [44, 134], angle: 150 }, [152, 100], 1.2, 0.3, 'Lower your chest to the edge, elbows angled back.', { hands: [[142, 122]] }),
      ],
      props: [{ kind: 'box', x: 128, y: 124, w: 44 }],
    },
    thumb: 1,
  },
  {
    id: 'decline-push-up',
    name: 'Decline push-up',
    aka: ['Feet-elevated push-up'],
    pattern: 'push',
    equipment: ['bench'],
    load: 'reps',
    primary: ['chest', 'shoulders', 'triceps'],
    secondary: ['abs'],
    summary: 'A push-up with your feet up on a bench. Harder than a floor push-up.',
    steps: [
      'Put your toes on a bench and your hands on the floor, a little wider than your shoulders.',
      'Keep your body straight from head to heels.',
      'Lower until your chest is near the floor, elbows angled back, then push up.',
    ],
    mistakes: ['Hips piking up or sagging.', 'Head dropping toward the floor first.'],
    alternatives: [
      { id: 'push-up', why: 'Easier: feet on the floor.' },
      { id: 'db-bench-press', why: 'With weights.' },
    ],
    anim: {
      keys: [
        kb({ ankle: [20, 102], angle: 160 }, [134, 94], 0.9, 0.5, 'Toes on the bench, body straight.', { hands: [[134, 146]] }),
        kb({ ankle: [20, 102], angle: 160 }, [132, 120], 1.2, 0.3, 'Lower until your chest is near the floor.', { hands: [[134, 146]] }),
      ],
      props: [{ kind: 'bench', x: 0, y: 118, w: 44 }],
    },
    thumb: 1,
  },
  {
    id: 'overhead-press',
    name: 'Overhead press',
    aka: ['Standing press', 'Military press'],
    pattern: 'push',
    equipment: ['barbell', 'rack'],
    load: 'weight',
    primary: ['shoulders', 'triceps'],
    secondary: ['upper-back', 'abs'],
    summary: 'Standing, press a bar from your collarbones to straight overhead.',
    steps: [
      'Take the bar from a rack at shoulder height, hands just outside your shoulders, the bar resting on your collarbones.',
      'Squeeze your glutes and brace so your body doesn’t lean back.',
      'Press straight up, moving your head back out of the way, then through once the bar passes your forehead.',
      'Finish with the bar over the middle of your feet, arms straight. Lower to your collarbones.',
    ],
    mistakes: ['Leaning back to press, which strains your lower back.', 'Pressing the bar forward around your face instead of straight up.'],
    alternatives: [
      { id: 'db-shoulder-press', why: 'Dumbbells, no rack needed.' },
      { id: 'decline-push-up', why: 'No equipment, and it works the shoulders more than a floor push-up.' },
    ],
    anim: {
      keys: [
        k(TALL, 0, STAND, 1.2, 0.4, 'Bar on your collarbones, glutes squeezed, ribs down.', { hands: [[112, 40]] }),
        k(TALL, 0, STAND, 1.1, 0.5, 'Press straight up, then bring your head through. Arms straight overhead.', { hands: [[101, -20]] }),
      ],
      gear: { kind: 'barbell', plate: 12 },
      view: OVERHEAD,
    },
    thumb: 1,
  },
  {
    id: 'db-shoulder-press',
    name: 'Dumbbell shoulder press',
    pattern: 'push',
    equipment: ['dumbbells'],
    load: 'weight',
    primary: ['shoulders', 'triceps'],
    secondary: ['upper-back', 'abs'],
    summary: 'Press a dumbbell in each hand from your shoulders to overhead, standing or seated.',
    steps: [
      'Hold the dumbbells at your shoulders, palms facing forward or toward each other.',
      'Brace your middle and press them overhead until your arms are straight.',
      'Lower to your shoulders under control.',
    ],
    mistakes: ['Leaning back.', 'Pressing out to the sides instead of up.'],
    alternatives: [
      { id: 'overhead-press', why: 'A barbell, to go heavier.' },
      { id: 'decline-push-up', why: 'No equipment.' },
    ],
    anim: {
      keys: [
        k(TALL, 0, STAND, 1.2, 0.4, 'Dumbbells at your shoulders, ribs down.', { hands: [[106, 36]] }),
        k(TALL, 0, STAND, 1.1, 0.5, 'Press overhead until your arms are straight.', { hands: [[101, -19]] }),
      ],
      gear: { kind: 'dumbbells' },
      view: OVERHEAD,
    },
    thumb: 1,
  },

  // Pull
  {
    id: 'barbell-row',
    name: 'Barbell row',
    aka: ['Bent-over row'],
    pattern: 'pull',
    equipment: ['barbell'],
    load: 'weight',
    primary: ['upper-back', 'lats'],
    secondary: ['biceps', 'lower-back', 'grip'],
    summary: 'Bent over with a flat back, pull a bar to your lower ribs.',
    steps: [
      'Hold the bar at your thighs, then push your hips back until your body leans well forward, back flat, knees soft.',
      'Let the bar hang at arm’s length below your shoulders.',
      'Pull it to your lower ribs, driving your elbows back. Squeeze your shoulder blades together.',
      'Lower under control without letting your back round.',
    ],
    mistakes: ['Standing up more as you pull.', 'Jerking the weight up with your hips.', 'Rounding your back.'],
    alternatives: [
      { id: 'db-row', why: 'One arm with support, easier on your lower back.' },
      { id: 'seated-cable-row', why: 'Seated, so your back doesn’t hold you up.' },
      { id: 'inverted-row', why: 'Bodyweight.' },
    ],
    anim: {
      keys: [
        k([80, 86], 72, STAND, 1.2, 0.3, 'Lower until your arms are straight. Back stays flat.', { hands: [[121, 125]] }),
        k([80, 86], 72, STAND, 0.8, 0.4, 'Pull the bar to your lower ribs, elbows back.', { hands: [[106, 96]] }),
      ],
      gear: { kind: 'barbell' },
    },
    thumb: 1,
  },
  {
    id: 'db-row',
    name: 'One-arm dumbbell row',
    pattern: 'pull',
    equipment: ['dumbbells', 'bench'],
    load: 'weight',
    perSide: true,
    primary: ['lats', 'upper-back'],
    secondary: ['biceps', 'grip'],
    summary: 'With one hand and knee on a bench, row a dumbbell to your hip.',
    steps: [
      'Put one knee and the same hand on a bench, the other foot on the floor. Back flat and level.',
      'Let the dumbbell hang straight down from your shoulder.',
      'Pull it toward your hip, elbow close to your side, until your upper arm is in line with your body.',
      'Lower all the way. Do all the reps on one side, then switch.',
    ],
    mistakes: ['Twisting your body to heave the weight up.', 'Pulling to your chest instead of your hip.'],
    alternatives: [
      { id: 'seated-cable-row', why: 'On a cable machine.' },
      { id: 'barbell-row', why: 'Both arms with a barbell.' },
      { id: 'inverted-row', why: 'Bodyweight.' },
    ],
    anim: {
      keys: [
        k([76, 78], 75, [{ ankle: [66, 146] }, { ankle: [40, 110], angle: -90 }], 1.2, 0.3, 'Let the dumbbell hang straight down. Back flat.', { hands: [[118, 120], [116, 114]] }),
        k([76, 78], 75, [{ ankle: [66, 146] }, { ankle: [40, 110], angle: -90 }], 0.8, 0.4, 'Pull it toward your hip, elbow close to your side.', { hands: [[102, 84], [116, 114]] }),
      ],
      gear: { kind: 'dumbbell' },
      props: [{ kind: 'bench', x: 30, y: 116, w: 110 }],
    },
    thumb: 1,
  },
  {
    id: 'inverted-row',
    name: 'Inverted row',
    aka: ['Bodyweight row', 'Australian pull-up'],
    pattern: 'pull',
    equipment: ['rack'],
    load: 'reps',
    primary: ['upper-back', 'lats'],
    secondary: ['biceps', 'abs'],
    summary: 'Hanging under a bar at waist height, pull your chest up to it with your body straight.',
    steps: [
      'Set a bar in a rack about waist height. Lie under it and grab it a little wider than your shoulders.',
      'Straighten your body, heels on the floor, glutes squeezed.',
      'Pull your chest to the bar, squeezing your shoulder blades together, then lower until your arms are straight.',
      'Bend your knees to make it easier, or put your feet up on a bench to make it harder.',
    ],
    mistakes: ['Hips sagging.', 'Only pulling halfway.'],
    alternatives: [
      { id: 'db-row', why: 'With a dumbbell and bench.' },
      { id: 'pull-up', why: 'Harder: your whole weight.' },
    ],
    anim: {
      keys: [
        kb({ ankle: [186, 141], angle: 10 }, [74, 132], 1.2, 0.3, 'Hang with straight arms, body straight, heels down.', { hands: [[74, 80]] }),
        kb({ ankle: [186, 141], angle: 10 }, [80, 104], 0.9, 0.4, 'Pull your chest to the bar, shoulder blades together.', { hands: [[74, 80]] }),
      ],
      props: [{ kind: 'anchor', x: 74, y: 80 }],
      trace: 'shoulder',
    },
    thumb: 1,
  },
  {
    id: 'pull-up',
    name: 'Pull-up',
    aka: ['Chin-up (palms toward you)'],
    pattern: 'pull',
    equipment: ['pullup-bar'],
    load: 'reps',
    primary: ['lats', 'upper-back'],
    secondary: ['biceps', 'grip', 'abs'],
    summary: 'Hanging from a bar, pull yourself up until your chin is over it.',
    steps: [
      'Hang from the bar with hands a little wider than your shoulders, arms straight.',
      'Pull your shoulders down, away from your ears, then pull your elbows down toward your ribs.',
      'Rise until your chin is over the bar, then lower all the way to straight arms.',
      'Can’t do one yet? Jump to the top and lower yourself over 3–5 seconds, or use a band looped over the bar under your knee.',
    ],
    mistakes: ['Kicking and swinging.', 'Stopping short of straight arms at the bottom.', 'Shrugging your shoulders up to your ears.'],
    alternatives: [
      { id: 'lat-pulldown', why: 'On a machine you can set lighter than your bodyweight.' },
      { id: 'inverted-row', why: 'Easier bodyweight pulling.' },
    ],
    anim: {
      keys: [
        k([102, 78], 4, [{ ankle: [88, 128], angle: 160 }], 1.3, 0.4, 'Hang with straight arms, shoulders pulled down.', { hands: [[110, -20]] }),
        k([94, 32], 4, [{ ankle: [76, 82], angle: 160 }], 1, 0.4, 'Pull your elbows down until your chin is over the bar.', { hands: [[110, -20]] }),
      ],
      props: [{ kind: 'pullup', x: 110, y: -20 }],
      trace: 'shoulder',
      view: OVERHEAD,
    },
    thumb: 1,
  },
  {
    id: 'lat-pulldown',
    name: 'Lat pulldown',
    pattern: 'pull',
    equipment: ['cable'],
    load: 'weight',
    primary: ['lats', 'upper-back'],
    secondary: ['biceps', 'grip'],
    summary: 'Seated at a cable machine, pull a bar down to your upper chest.',
    steps: [
      'Set the knee pad so your thighs are snug under it. Grab the bar a little wider than your shoulders.',
      'Lean back slightly with your chest up.',
      'Pull the bar to your upper chest, driving your elbows down toward your ribs.',
      'Let it rise until your arms are straight, without letting the weight stack touch.',
    ],
    mistakes: ['Leaning far back and rocking.', 'Pulling the bar behind your neck.'],
    alternatives: [
      { id: 'pull-up', why: 'Bodyweight, once you’re strong enough.' },
      { id: 'inverted-row', why: 'No machine.' },
    ],
    anim: {
      keys: [
        k([80, 106], -6, [{ ankle: [116, 146] }], 1.2, 0.3, 'Arms straight, chest up.', { hands: [[88, 10]] }),
        k([80, 106], -12, [{ ankle: [116, 146] }], 0.8, 0.4, 'Pull the bar to your upper chest, elbows toward your ribs.', { hands: [[90, 68]] }),
      ],
      gear: { kind: 'bar' },
      pulley: [88, -36],
      props: [{ kind: 'pulley', x: 88, y: -36, post: 'up' }, { kind: 'seat', x: 60, y: 112, w: 40 }],
      view: OVERHEAD,
    },
    thumb: 1,
  },
  {
    id: 'seated-cable-row',
    name: 'Seated cable row',
    pattern: 'pull',
    equipment: ['cable'],
    load: 'weight',
    primary: ['upper-back', 'lats'],
    secondary: ['biceps', 'grip'],
    summary: 'Seated with your feet braced, pull a cable handle to your stomach.',
    steps: [
      'Sit with your feet on the foot plate, knees slightly bent, and take the handle.',
      'Sit tall with your arms straight.',
      'Pull the handle to your stomach, elbows close to your sides, squeezing your shoulder blades together.',
      'Let your arms straighten under control. A little forward lean at the start is fine; don’t rock back and forth.',
    ],
    mistakes: ['Rocking your body to move the weight.', 'Shrugging your shoulders.'],
    alternatives: [
      { id: 'db-row', why: 'A dumbbell and bench.' },
      { id: 'barbell-row', why: 'A barbell.' },
      { id: 'inverted-row', why: 'Bodyweight.' },
    ],
    anim: {
      keys: [
        k([54, 116], 14, [{ ankle: [112, 128], angle: 15 }], 1.2, 0.3, 'Arms straight, sitting tall.', { hands: [[114, 96]] }),
        k([54, 116], -4, [{ ankle: [112, 128], angle: 15 }], 0.8, 0.4, 'Pull the handle to your stomach, shoulder blades together.', { hands: [[82, 100]] }),
      ],
      gear: { kind: 'handle' },
      pulley: [176, 100],
      props: [{ kind: 'pulley', x: 176, y: 100, post: 'down' }, { kind: 'seat', x: 28, y: 122, w: 50 }, { kind: 'box', x: 117, y: 108, w: 6 }],
    },
    thumb: 1,
  },

  // Core
  {
    id: 'plank',
    name: 'Plank',
    aka: ['Forearm plank'],
    pattern: 'core',
    equipment: [],
    load: 'time',
    primary: ['abs'],
    secondary: ['shoulders', 'glutes'],
    summary: 'Hold your body straight, resting on your forearms and toes.',
    steps: [
      'Forearms on the floor, elbows under your shoulders, toes on the floor behind you.',
      'Lift your body into a straight line from head to heels.',
      'Squeeze your glutes and pull your ribs down toward your hips. Breathe.',
      'Stop the set when your hips start to sag.',
    ],
    mistakes: ['Hips sagging, which strains your lower back.', 'Hips piked up high.', 'Holding your breath.'],
    alternatives: [
      { id: 'side-plank', why: 'Works the sides of your middle.' },
      { id: 'pallof-press', why: 'A standing core exercise.' },
    ],
    anim: {
      keys: [
        kb(toes(12), [124, 118], 1, 2.5, 'Elbows under your shoulders, body straight from head to heels.', { hands: [[151, 146]] }),
        kb(toes(12), [124, 118], 0, 2.5, 'Squeeze your glutes, ribs down, and breathe.', { hands: [[151, 146]] }),
      ],
      trace: 'none',
    },
  },
  {
    id: 'side-plank',
    name: 'Side plank',
    pattern: 'core',
    equipment: [],
    load: 'time',
    perSide: true,
    primary: ['obliques'],
    secondary: ['abs', 'glutes', 'shoulders'],
    summary: 'On your side, prop yourself on one forearm and hold your hips high.',
    steps: [
      'Lie on your side with your forearm under your shoulder and your legs straight, feet stacked.',
      'Lift your hips until your body is straight from head to feet.',
      'Hold, breathing steadily, then switch sides.',
      'To make it easier, bend your knees and rest on the lower knee.',
    ],
    mistakes: ['Hips sagging toward the floor.', 'Rolling forward or back.', 'Shoulder creeping up to your ear.'],
    alternatives: [
      { id: 'copenhagen-plank', why: 'Harder, and works the inner thighs too.' },
      { id: 'pallof-press', why: 'Standing, with a band.' },
    ],
    anim: {
      keys: [
        k([82, 138], lean([82, 138], [124, 118]), [{ ankle: [14, 144] }], 1, 0.4, 'Forearm under your shoulder, feet stacked.', { hands: [[151, 146], [86, 130]] }),
        k(sidePlankUp.hip, sidePlankUp.torso, [{ ankle: [14, 144] }], 1, 3, 'Lift your hips until your body is straight. Hold.', { hands: [[151, 146], [sidePlankUp.hip[0] + 4, sidePlankUp.hip[1] - 8]] }),
      ],
    },
    thumb: 1,
  },
  {
    id: 'copenhagen-plank',
    name: 'Copenhagen plank',
    aka: ['Short-lever Copenhagen plank'],
    pattern: 'core',
    equipment: ['bench'],
    load: 'time',
    perSide: true,
    primary: ['adductors', 'obliques'],
    secondary: ['abs'],
    summary: 'A side plank with your top leg on a bench, which makes your inner thigh hold you up.',
    steps: [
      'Lie on your side beside a bench, forearm under your shoulder.',
      'Rest the inside of your top knee on the bench (the short version; the top ankle is harder). The bottom leg hangs free.',
      'Lift your hips until your body is straight and hold.',
      'Start with short holds; inner thighs tire quickly.',
    ],
    mistakes: ['Hips sagging.', 'Starting with the long version (ankle on the bench).'],
    alternatives: [
      { id: 'side-plank', why: 'Easier: no bench.' },
      { id: 'monster-walk', why: 'Another way to strengthen the hips.' },
    ],
    anim: {
      keys: [
        k([84, 124], lean([84, 124], [128, 118]), [{ ankle: [18, 100], angle: -90 }, { ankle: [40, 144] }], 1, 0.4, 'Forearm under your shoulder, top knee on the bench.', { hands: [[154, 146], [88, 116]] }),
        { ...kb({ ankle: [18, 100], angle: -90 }, [130, 118], 1, 3, 'Lift your hips until your body is straight. Hold.', { hands: [[154, 146], [92, 100]] }), feet: [{ ankle: [18, 100], angle: -90 }, { ankle: [36, 118] }] },
      ],
      props: [{ kind: 'bench', x: 0, y: 106, w: 56 }],
      knee: -1,
    },
    thumb: 1,
  },
  {
    id: 'pallof-press',
    name: 'Pallof press',
    pattern: 'core',
    equipment: ['band'],
    load: 'reps',
    perSide: true,
    primary: ['obliques', 'abs'],
    secondary: ['shoulders'],
    summary: 'Standing side-on to a band, press it straight out from your chest and don’t let it twist you.',
    steps: [
      'Anchor a band (or cable) at chest height. Stand side-on to it, far enough away for tension, holding it at your breastbone with both hands.',
      'Feet hip-width, knees soft, glutes squeezed.',
      'Press your hands straight out in front of your chest. Hold 2 seconds without letting your body turn toward the anchor.',
      'Bring them back to your chest. Do all the reps facing one way, then turn around.',
    ],
    mistakes: ['Letting your hips or shoulders rotate.', 'Standing too close, so there’s no tension.'],
    alternatives: [
      { id: 'side-plank', why: 'No band needed.' },
      { id: 'plank', why: 'No band needed.' },
    ],
    anim: {
      keys: [
        k([98, 80], 0, STAND, 1, 0.5, 'Band at your breastbone, body square.', { hands: [[110, 60]] }),
        k([98, 80], 0, STAND, 1, 2, 'Press straight out and hold. Don’t let it turn you.', { hands: [[148, 56]] }),
      ],
      gear: { kind: 'handle' },
      trace: 'none',
    },
    thumb: 1,
  },
  {
    id: 'monster-walk',
    name: 'Banded monster walk',
    aka: ['Band walk'],
    pattern: 'core',
    equipment: ['band'],
    load: 'reps',
    primary: ['glutes'],
    secondary: ['adductors', 'quads'],
    summary: 'With a band around your legs in a quarter squat, take steps forward and diagonally, keeping the band tight.',
    steps: [
      'Put a mini band around your legs just above your knees (or at your ankles for harder).',
      'Sit into a quarter squat, chest up.',
      'Step forward and out at a diagonal, then bring the other foot forward and out. Keep the band tight the whole time.',
      'Count steps in each direction, then walk backward the same way.',
    ],
    mistakes: ['Standing up tall between steps.', 'Letting your knees cave in toward each other.'],
    alternatives: [
      { id: 'glute-bridge', why: 'No band needed.' },
      { id: 'copenhagen-plank', why: 'Works the inner hips.' },
    ],
    anim: {
      keys: [
        k([96, 96], 20, [{ ankle: [104, 146] }, { ankle: [101.5, 144] }], 0.6, 0.2, 'Quarter squat, band tight.'),
        k([100, 96], 20, [{ ankle: [104, 146] }, { ankle: [110, 132], angle: 100 }], 0.5, 0, 'Step forward and out.'),
        k([104, 96], 20, [{ ankle: [104, 146] }, { ankle: [128, 146] }], 0.5, 0.3, 'Stay low; keep the band tight.'),
        k([100, 96], 20, [{ ankle: [104, 146] }, { ankle: [110, 132], angle: 100 }], 0.5, 0, 'Bring the other foot forward and out.'),
      ],
      gear: { kind: 'kneeband' },
    },
    thumb: 2,
  },

  // Calves and feet
  {
    id: 'calf-raise',
    name: 'Calf raise',
    aka: ['Standing calf raise'],
    pattern: 'lower-leg',
    equipment: ['dumbbells'],
    load: 'weight',
    primary: ['calves'],
    secondary: ['feet'],
    summary: 'Rise onto the balls of your feet and lower slowly.',
    steps: [
      'Stand with the balls of your feet on the edge of a step (or flat on the floor), a dumbbell in each hand or one hand on a wall.',
      'Rise as high as you can onto the balls of your feet.',
      'Lower over 3 seconds, all the way to a stretch with your heels below the step.',
    ],
    mistakes: ['Bouncing at the bottom.', 'Rolling out onto the little-toe side of your foot.', 'Rushing the lowering.'],
    alternatives: [
      { id: 'single-leg-calf-raise', why: 'Harder: one leg at a time.' },
      { id: 'seated-calf-raise', why: 'Knee bent, for the deeper calf muscle (soleus).' },
    ],
    anim: {
      keys: [
        k(TALL, 0, calfFeet(false), 3, 0.4, 'Lower slowly, over 3 seconds.'),
        k([102, 67.4], 0, calfFeet(true), 0.8, 0.6, 'Rise as high as you can onto the balls of your feet.'),
      ],
      gear: { kind: 'dumbbells' },
    },
    thumb: 1,
  },
  {
    id: 'single-leg-calf-raise',
    name: 'Single-leg calf raise',
    pattern: 'lower-leg',
    equipment: ['dumbbells'],
    load: 'weight',
    perSide: true,
    primary: ['calves'],
    secondary: ['feet'],
    summary: 'A calf raise on one leg, holding a dumbbell on that side.',
    steps: [
      'Stand on one foot on the edge of a step, a dumbbell in the same-side hand, the other hand on a wall for balance.',
      'Rise as high as you can, then lower over 3 seconds into a full stretch.',
      'Do all the reps on one side, then switch.',
    ],
    mistakes: ['Bouncing.', 'Leaning on the wall to help.', 'Rolling out to the side of your foot.'],
    alternatives: [
      { id: 'calf-raise', why: 'Easier: both legs.' },
      { id: 'seated-calf-raise', why: 'Knee bent, for the soleus.' },
    ],
    anim: {
      keys: [
        k(TALL, 0, [calfFeet(false)[0]!, { ankle: [86, 120], angle: 160 }], 3, 0.4, 'Lower slowly, over 3 seconds.'),
        k([102, 67.4], 0, [calfFeet(true)[0]!, { ankle: [88, 110], angle: 160 }], 0.8, 0.6, 'Rise as high as you can.'),
      ],
      gear: { kind: 'dumbbell' },
    },
    thumb: 1,
  },
  {
    id: 'seated-calf-raise',
    name: 'Seated calf raise',
    aka: ['Bent-knee calf raise'],
    pattern: 'lower-leg',
    equipment: ['dumbbells', 'bench'],
    load: 'weight',
    primary: ['calves'],
    summary: 'Seated with your knee bent at 90°, raise your heels against a weight on your knees. Works the soleus, the deep calf muscle runners rely on.',
    secondary: ['feet'],
    steps: [
      'Sit on a bench with your feet flat (or the balls of your feet on a plate) and a heavy dumbbell resting across your knees, or use a seated calf machine.',
      'Raise your heels as high as you can.',
      'Lower slowly into a stretch.',
    ],
    mistakes: ['Too light: this muscle is strong, so use real weight.', 'Bouncing.'],
    alternatives: [
      { id: 'calf-raise', why: 'Standing, for the outer calf.' },
      { id: 'single-leg-calf-raise', why: 'Standing, one leg.' },
    ],
    anim: {
      keys: [
        k([70, 111], 0, [{ ankle: [106, 146] }], 2, 0.3, 'Lower your heels slowly.', { hands: [[102, 103]] }),
        k([70, 111], 0, [{ ankle: [109.5, 136.4], angle: 130 }], 0.8, 0.5, 'Raise your heels as high as you can.', { hands: [[103, 94]] }),
      ],
      gear: { kind: 'dumbbell' },
      props: [{ kind: 'seat', x: 44, y: 116, w: 44 }],
      trace: 'none',
    },
    thumb: 1,
  },
  {
    id: 'short-foot',
    name: 'Short-foot',
    aka: ['Arch lift'],
    pattern: 'lower-leg',
    equipment: [],
    load: 'time',
    primary: ['feet'],
    secondary: [],
    summary: 'Barefoot, lift your arch by drawing the ball of your foot toward your heel, without curling your toes.',
    steps: [
      'Sit or stand barefoot with your foot flat.',
      'Draw the ball of your foot toward your heel so your arch lifts. Your toes stay long and flat.',
      'Hold 5 seconds, relax, and repeat.',
      'It’s a small movement. Sitting is easiest; standing on one leg is hardest.',
    ],
    mistakes: ['Curling your toes to fake it.', 'Rolling your foot to the outside.'],
    alternatives: [
      { id: 'towel-scrunch', why: 'Another small foot exercise.' },
      { id: 'single-leg-balance', why: 'Uses the same muscles while balancing.' },
    ],
    anim: {
      view: 'foot',
      keys: [
        { arch: 0, curl: 0, move: 1, hold: 0.8, cue: 'Foot flat, toes long and relaxed.' },
        { arch: 1, curl: 0, move: 1.2, hold: 5, cue: 'Draw the ball of your foot toward your heel. Your arch lifts; your toes stay flat. Hold.' },
      ],
    },
    thumb: 1,
  },
  {
    id: 'towel-scrunch',
    name: 'Towel scrunch',
    pattern: 'lower-leg',
    equipment: ['towel'],
    load: 'time',
    primary: ['feet'],
    secondary: [],
    summary: 'Use your toes to scrunch a towel toward you, then smooth it out.',
    steps: [
      'Sit with your bare foot on a towel on a smooth floor.',
      'Spread your toes, then curl them to grip the towel and pull it toward your heel.',
      'Keep going until the towel is bunched up, then push it flat and start again.',
    ],
    mistakes: ['Moving your whole leg instead of your toes.'],
    alternatives: [
      { id: 'short-foot', why: 'No towel needed.' },
      { id: 'single-leg-balance', why: 'Uses the same muscles while balancing.' },
    ],
    anim: {
      view: 'foot',
      towel: true,
      keys: [
        { arch: 0.2, curl: 0, towel: 0, move: 0, hold: 0.6, cue: 'Spread your toes out on the towel.' },
        { arch: 0.5, curl: 1, towel: 10, move: 0.7, hold: 0.2, cue: 'Curl your toes to pull the towel in.' },
        { arch: 0.2, curl: 0, towel: 10, move: 0.5, hold: 0.2, cue: 'Reach your toes forward again.' },
        { arch: 0.5, curl: 1, towel: 20, move: 0.7, hold: 0.2, cue: 'Curl and pull.' },
        { arch: 0.2, curl: 0, towel: 20, move: 0.5, hold: 0.2, cue: 'Reach forward.' },
        { arch: 0.5, curl: 1, towel: 30, move: 0.7, hold: 0.6, cue: 'Keep going until it’s bunched up.' },
      ],
    },
    thumb: 1,
  },

  // Jumps and balance
  {
    id: 'single-leg-balance',
    name: 'Single-leg balance',
    pattern: 'power',
    equipment: [],
    load: 'time',
    perSide: true,
    primary: ['feet', 'calves'],
    secondary: ['glutes'],
    summary: 'Stand on one bare foot with a soft knee and hold steady.',
    steps: [
      'Stand barefoot on one leg, standing knee slightly bent, the other knee lifted.',
      'Keep your hips level and your weight spread over your whole foot.',
      'Hold, then switch. To make it harder, close your eyes or stand on a folded towel.',
    ],
    mistakes: ['Locking your standing knee.', 'Gripping the floor hard with your toes.'],
    alternatives: [
      { id: 'single-leg-rdl', why: 'Balance while moving.' },
      { id: 'short-foot', why: 'Works the arch on its own.' },
    ],
    anim: {
      keys: [
        k(TALL, 0, [{ ankle: ANKLE }, { ankle: [106, 112], angle: 130 }], 1, 2, 'Stand on one foot, knee soft, hips level.'),
        k([100, 77], 1, [{ ankle: ANKLE }, { ankle: [107, 112], angle: 130 }], 1, 2, 'Spread your weight over your whole foot. Breathe.'),
      ],
    },
  },
  {
    id: 'pogo-hops',
    name: 'Pogo hops',
    pattern: 'power',
    equipment: [],
    load: 'reps',
    primary: ['calves'],
    secondary: ['feet', 'quads'],
    summary: 'Quick, small two-foot bounces on the balls of your feet, with springy ankles.',
    steps: [
      'Stand tall with feet hip-width apart.',
      'Bounce on the balls of your feet with knees nearly straight, letting your ankles do the work.',
      'Keep each touch short, like the floor is hot. Small height, quick rhythm.',
      'Skip these if your feet or shins hurt.',
    ],
    mistakes: ['Landing on your heels.', 'Bending your knees a lot, which turns it into a squat jump.', 'Jumping high instead of quick.'],
    alternatives: [
      { id: 'calf-raise', why: 'No impact.' },
      { id: 'box-jump', why: 'Power from the whole leg.' },
    ],
    anim: {
      keys: [
        k([100.5, 70], 0, [{ ankle: [102, 138.5], angle: 120 }], 0.16, 0.04, 'Touch down on the balls of your feet, knees nearly straight.'),
        k([100.5, 56], 0, [{ ankle: [102, 124.5], angle: 140 }], 0.16, 0, 'Spring straight back up off your ankles.'),
      ],
      trace: 'hip',
      view: OVERHEAD,
    },
  },
  {
    id: 'box-jump',
    name: 'Box jump',
    pattern: 'power',
    equipment: ['box'],
    load: 'reps',
    primary: ['quads', 'glutes'],
    secondary: ['calves', 'hamstrings'],
    summary: 'Swing your arms and jump onto a box, landing softly. Step down; don’t jump down.',
    steps: [
      'Stand a foot or so from a sturdy box, feet hip-width apart.',
      'Swing your arms back as you dip your hips, then swing them forward and jump.',
      'Land softly with both whole feet on the box, knees bent, then stand tall.',
      'Step down one foot at a time. Rest fully between jumps; these are about power, not breathlessness.',
    ],
    mistakes: ['A box so high you land in a deep squat.', 'Jumping back down, which is hard on your tendons.', 'Landing with knees caving in.'],
    alternatives: [
      { id: 'step-up', why: 'No jumping.' },
      { id: 'pogo-hops', why: 'Smaller, quicker jumps.' },
    ],
    anim: {
      keys: [
        k([82, 77], 0, [{ ankle: [84, 146] }], 0, 0.6, 'Stand a foot from the box.'),
        k([66, 108], 45, [{ ankle: [84, 146] }], 0.7, 0.1, 'Swing your arms back as your hips dip.', { hands: [[60, 100]] }),
        k([112, 62], 15, [{ ankle: [118, 104], angle: 110 }], 0.35, 0, 'Swing your arms forward and jump.', { hands: [[160, 10]] }),
        k([132, 80], 30, [{ ankle: [150, 106] }], 0.3, 0.3, 'Land softly on both whole feet.', { hands: [[176, 70]] }),
        k([148, 38], 0, [{ ankle: [150, 106] }, { ankle: [147.5, 104] }], 0.6, 0.6, 'Stand tall.'),
        k([128, 84], 10, [{ ankle: [150, 106] }, { ankle: [114, 145] }], 0.8, 0.4, 'Step down one foot at a time.'),
      ],
      props: [{ kind: 'box', x: 128, y: 110, w: 50 }],
      trace: 'none',
      view: OVERHEAD,
    },
    thumb: 3,
  },
];

export const exerciseById = (id: string): Exercise | undefined => EXERCISES.find((e) => e.id === id);
