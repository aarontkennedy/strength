// The training plans: each is a few phases, each phase a few weeks of the same workouts in
// turn (A, B, A, B...). A workout is a list of slots: an exercise, its sets, the range of
// reps (or seconds) to aim for, and the rest between sets.
import type { Equipment } from './exercises';

export interface Slot {
  ex: string;
  sets: number;
  /** The range to work in: reps, or seconds for an exercise held for time. */
  range: [number, number];
  /** Rest between sets, in seconds. */
  rest: number;
  /** Done with your own bodyweight only, even if the exercise usually has weights. */
  bw?: boolean;
  /** Counted in reps even though the exercise is usually held for time (short-foot holds). */
  reps?: boolean;
  note?: string;
}

export interface Workout {
  name: string;
  slots: Slot[];
}

export interface Phase {
  name: string;
  weeks: number;
  perWeek: number;
  /** Done in turn: A, B, A, B... */
  workouts: Workout[];
  note?: string;
  /** Keep the weights where they are: no adding weight in this phase. */
  hold?: boolean;
}

export interface Plan {
  id: string;
  name: string;
  goal: string;
  about: string[];
  gear: Equipment[];
  phases: Phase[];
}

/** One planned workout: the nth of the whole plan. */
export interface Session {
  index: number;
  phase: number;
  /** Week of the plan, from 0. */
  week: number;
  workout: Workout;
}

/** Bodyweight exercises from easiest to hardest: when one gets easy, the next takes its place. */
export const LADDERS: string[][] = [
  ['incline-push-up', 'push-up', 'decline-push-up'],
  ['bodyweight-squat', 'split-squat', 'bulgarian-split-squat'],
  ['glute-bridge', 'single-leg-glute-bridge'],
  ['calf-raise', 'single-leg-calf-raise'],
];

const s = (ex: string, sets: number, range: [number, number], rest: number, more: Partial<Slot> = {}): Slot => ({ ex, sets, range, rest, ...more });

const FOOT: Slot[] = [
  s('short-foot', 3, [10, 10], 30, { reps: true, note: 'Hold each one for 5 seconds.' }),
  s('towel-scrunch', 2, [60, 60], 30),
  s('single-leg-balance', 3, [30, 45], 30),
];
const POGO_NOTE = 'Only if your feet and shins have been pain-free for two weeks.';

const runner: Plan = {
  id: 'runner',
  name: 'Runner strength',
  goal: 'Stronger hips, legs and feet, to hold your form late in long runs and on hills.',
  about: [
    'Two short sessions a week, fitted around your running. Do Strength A on an easy day or a day off, and Strength B after an easy run. Keep at least a day between lifting and a long run or a hard workout.',
    'It builds from lighter, higher-rep work to heavier lifts and jumps, then eases off for race weeks so your legs are fresh.',
    'Each session ends with a short foot routine.',
  ],
  gear: ['barbell', 'dumbbells', 'bench', 'box', 'band', 'towel'],
  phases: [
    {
      name: 'Foundation',
      weeks: 3,
      perWeek: 2,
      note: 'Learn the movements with moderate weights. The last two reps of each set should be hard, with clean form.',
      workouts: [
        {
          name: 'Strength A',
          slots: [
            s('goblet-squat', 3, [8, 12], 90),
            s('db-rdl', 3, [8, 12], 90),
            s('split-squat', 3, [8, 10], 60),
            s('calf-raise', 3, [12, 15], 60, { note: 'Lower over 3 seconds.' }),
            s('side-plank', 3, [30, 40], 45),
            ...FOOT,
          ],
        },
        {
          name: 'Strength B',
          slots: [
            s('step-up', 3, [8, 10], 60),
            s('single-leg-rdl', 3, [8, 10], 60),
            s('hip-thrust', 3, [10, 12], 90),
            s('copenhagen-plank', 3, [20, 30], 45),
            s('monster-walk', 2, [15, 15], 45, { note: '15 steps each way.' }),
            ...FOOT,
          ],
        },
      ],
    },
    {
      name: 'Build',
      weeks: 3,
      perWeek: 2,
      note: 'Heavier, with fewer reps. Add weight when you reach the top of the range.',
      workouts: [
        {
          name: 'Strength A',
          slots: [
            s('deadlift', 3, [6, 8], 150),
            s('bulgarian-split-squat', 3, [8, 10], 90),
            s('single-leg-calf-raise', 3, [10, 12], 60),
            s('pallof-press', 3, [10, 10], 45),
            s('side-plank', 3, [40, 45], 45),
            ...FOOT,
          ],
        },
        {
          name: 'Strength B',
          slots: [
            s('step-up', 3, [8, 10], 90),
            s('single-leg-rdl', 3, [8, 10], 60),
            s('hip-thrust', 3, [8, 10], 90),
            s('step-down', 3, [10, 12], 60, { note: 'Take 3 seconds to lower.' }),
            s('pogo-hops', 2, [20, 20], 60, { note: POGO_NOTE }),
            ...FOOT,
          ],
        },
      ],
    },
    {
      name: 'Strength and power',
      weeks: 3,
      perWeek: 2,
      note: 'Heavy, low-rep lifts, plus jumps. Rest fully between sets.',
      workouts: [
        {
          name: 'Strength A',
          slots: [
            s('deadlift', 4, [4, 6], 180),
            s('bulgarian-split-squat', 3, [6, 8], 120),
            s('single-leg-calf-raise', 3, [8, 10], 60),
            s('seated-calf-raise', 3, [10, 12], 60),
            s('pallof-press', 3, [10, 10], 45),
            ...FOOT,
          ],
        },
        {
          name: 'Strength B',
          slots: [
            s('step-up', 3, [6, 8], 120),
            s('step-down', 3, [8, 10], 60, { note: 'Take 3 seconds to lower.' }),
            s('hip-thrust', 3, [6, 8], 120),
            s('box-jump', 3, [5, 5], 90, { note: 'Step down. Never jump down.' }),
            s('pogo-hops', 3, [20, 20], 60, { note: POGO_NOTE }),
            ...FOOT,
          ],
        },
      ],
    },
    {
      name: 'Race weeks',
      weeks: 2,
      perWeek: 1,
      hold: true,
      note: 'Keep your weights, but do fewer sets and stop well short of failure, so your legs stay fresh for racing.',
      workouts: [
        {
          name: 'Strength A',
          slots: [
            s('deadlift', 2, [5, 5], 150),
            s('bulgarian-split-squat', 2, [5, 5], 90),
            s('single-leg-calf-raise', 2, [8, 8], 60),
            s('pallof-press', 2, [10, 10], 45),
            ...FOOT,
          ],
        },
      ],
    },
  ],
};

const barbell: Plan = {
  id: 'barbell',
  name: 'Full gym: barbell',
  goal: 'Get stronger at the classic barbell lifts: squat, bench press, deadlift and overhead press.',
  about: [
    'Three workouts a week, with a day off between them: A, B, A one week, then B, A, B the next.',
    'Bench press and squats need a rack with safety bars set just below the bottom of the lift, or a spotter. If you train alone without safety bars, choose the no-spotter plan instead.',
  ],
  gear: ['barbell', 'rack', 'bench', 'pullup-bar', 'dumbbells'],
  phases: [
    {
      name: 'Learn the lifts',
      weeks: 4,
      perWeek: 3,
      note: 'Moderate weights and more reps while you learn each lift. Stop each set with two good reps left.',
      workouts: [
        {
          name: 'Workout A',
          slots: [
            s('back-squat', 3, [8, 10], 120),
            s('bench-press', 3, [8, 10], 120),
            s('barbell-row', 3, [8, 10], 90),
            s('plank', 3, [30, 45], 45),
          ],
        },
        {
          name: 'Workout B',
          slots: [
            s('deadlift', 2, [6, 8], 150),
            s('overhead-press', 3, [8, 10], 120),
            s('pull-up', 3, [4, 8], 120),
            s('split-squat', 2, [8, 10], 60),
          ],
        },
      ],
    },
    {
      name: 'Get stronger',
      weeks: 6,
      perWeek: 3,
      note: 'Heavier weights and fewer reps. Add weight when you reach the top of the range on every set.',
      workouts: [
        {
          name: 'Workout A',
          slots: [
            s('back-squat', 4, [5, 6], 180),
            s('bench-press', 4, [5, 6], 180),
            s('barbell-row', 3, [6, 8], 120),
            s('plank', 3, [45, 60], 45),
          ],
        },
        {
          name: 'Workout B',
          slots: [
            s('deadlift', 3, [4, 6], 180),
            s('overhead-press', 4, [5, 6], 150),
            s('pull-up', 3, [5, 8], 120),
            s('rdl', 2, [8, 10], 90),
          ],
        },
      ],
    },
  ],
};

const solo: Plan = {
  id: 'gym-solo',
  name: 'Full gym: no spotter',
  goal: 'A whole-body gym plan you can push hard on alone: dumbbells and machines, nothing that can pin you.',
  about: [
    'Three workouts a week, with a day off between them: A, B, A one week, then B, A, B the next.',
    'Every lift can be dropped or set down safely if a rep fails, so there’s no need for a spotter. The deadlift starts and ends on the floor, so it’s safe alone too.',
  ],
  gear: ['dumbbells', 'bench', 'cable', 'leg-press', 'barbell', 'band'],
  phases: [
    {
      name: 'Learn the moves',
      weeks: 4,
      perWeek: 3,
      note: 'Moderate weights and more reps while you learn each exercise. Stop each set with two good reps left.',
      workouts: [
        {
          name: 'Workout A',
          slots: [
            s('goblet-squat', 3, [10, 12], 90),
            s('db-bench-press', 3, [8, 12], 90),
            s('seated-cable-row', 3, [10, 12], 90),
            s('db-rdl', 3, [10, 12], 90),
            s('plank', 3, [30, 45], 45),
          ],
        },
        {
          name: 'Workout B',
          slots: [
            s('leg-press', 3, [10, 12], 90),
            s('db-shoulder-press', 3, [8, 12], 90),
            s('lat-pulldown', 3, [10, 12], 90),
            s('reverse-lunge', 2, [8, 10], 60),
            s('side-plank', 2, [20, 30], 45),
          ],
        },
      ],
    },
    {
      name: 'Build',
      weeks: 6,
      perWeek: 3,
      note: 'Heavier weights and fewer reps. Add weight when you reach the top of the range on every set.',
      workouts: [
        {
          name: 'Workout A',
          slots: [
            s('deadlift', 3, [5, 8], 150),
            s('db-bench-press', 4, [6, 10], 120),
            s('db-row', 3, [8, 10], 90),
            s('bulgarian-split-squat', 3, [8, 10], 90),
            s('pallof-press', 3, [10, 10], 45),
          ],
        },
        {
          name: 'Workout B',
          slots: [
            s('leg-press', 4, [8, 12], 120),
            s('db-shoulder-press', 3, [6, 10], 120),
            s('lat-pulldown', 3, [8, 10], 90),
            s('hip-thrust', 3, [8, 12], 90),
            s('calf-raise', 3, [12, 15], 60),
          ],
        },
      ],
    },
  ],
};

const bodyweight: Plan = {
  id: 'bodyweight',
  name: 'Bodyweight only',
  goal: 'Get stronger at home with almost no equipment: squats, push-ups, bridges and rows.',
  about: [
    'Three workouts a week, with a day off between them.',
    'There’s no weight to add, so when an exercise gets easy the app moves you to a harder version: from incline push-ups to push-ups, for example.',
    'For rows, use a sturdy table you can lie under, or a bar set at waist height. A chair or step does for anything that calls for a bench or box.',
  ],
  gear: ['rack', 'bench', 'box'],
  phases: [
    {
      name: 'Foundation',
      weeks: 4,
      perWeek: 3,
      note: 'Learn each movement. Stop each set with two or three good reps left.',
      workouts: [
        {
          name: 'Workout A',
          slots: [
            s('bodyweight-squat', 3, [12, 20], 60, { bw: true }),
            s('incline-push-up', 3, [8, 15], 60, { bw: true }),
            s('glute-bridge', 3, [12, 20], 60, { bw: true }),
            s('plank', 3, [20, 45], 45),
          ],
        },
        {
          name: 'Workout B',
          slots: [
            s('reverse-lunge', 3, [8, 12], 60, { bw: true }),
            s('inverted-row', 3, [6, 12], 60, { bw: true }),
            s('calf-raise', 3, [15, 20], 45, { bw: true }),
            s('side-plank', 2, [20, 40], 45),
          ],
        },
      ],
    },
    {
      name: 'Harder versions',
      weeks: 6,
      perWeek: 3,
      note: 'Fewer reps of harder versions. When you reach the top of a range easily, the app moves you up.',
      workouts: [
        {
          name: 'Workout A',
          slots: [
            s('bodyweight-squat', 3, [10, 15], 75, { bw: true }),
            s('incline-push-up', 4, [6, 12], 75, { bw: true }),
            s('glute-bridge', 3, [10, 15], 60, { bw: true }),
            s('step-down', 3, [8, 12], 60, { note: 'Take 3 seconds to lower.' }),
            s('plank', 3, [40, 60], 45),
          ],
        },
        {
          name: 'Workout B',
          slots: [
            s('reverse-lunge', 3, [10, 15], 75, { bw: true }),
            s('inverted-row', 4, [6, 12], 75, { bw: true }),
            s('calf-raise', 3, [12, 20], 45, { bw: true }),
            s('side-plank', 3, [30, 45], 45),
          ],
        },
      ],
    },
  ],
};

export const PLANS: Plan[] = [runner, solo, barbell, bodyweight];

export const planById = (id: string) => PLANS.find((p) => p.id === id);

export const weeksOf = (plan: Plan) => plan.phases.reduce((n, p) => n + p.weeks, 0);

/** Every workout in the plan, in order: the phase's workouts in turn, perWeek a week. */
export function sessionsOf(plan: Plan): Session[] {
  const out: Session[] = [];
  let week = 0;
  plan.phases.forEach((phase, p) => {
    for (let w = 0; w < phase.weeks; w++, week++) {
      for (let d = 0; d < phase.perWeek; d++) {
        const n = w * phase.perWeek + d;
        out.push({ index: out.length, phase: p, week, workout: phase.workouts[n % phase.workouts.length] });
      }
    }
  });
  return out;
}
