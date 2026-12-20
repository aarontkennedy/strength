import { describe, expect, it } from 'vitest';
import { EQUIPMENT, exerciseById, type Equipment } from './exercises';
import { planById, type Slot } from './plans';
import {
  addDays,
  aim,
  convert,
  dayOf,
  daysBetween,
  findLevel,
  fmtWeight,
  grain,
  lighter,
  loadOf,
  missed,
  needs,
  nextSession,
  oneRepMax,
  progress,
  resolve,
  type Where,
  sayDay,
  startWeight,
  step,
  testCaution,
  type Program,
  type Result,
} from './progress';

const ex = (id: string) => exerciseById(id)!;
const slot = (id: string, more: Partial<Slot> = {}): Slot => ({ ex: id, sets: 3, range: [6, 8], rest: 90, ...more });

describe('loads and equipment', () => {
  it('counts reps for bodyweight slots and short-foot holds', () => {
    expect(loadOf(slot('deadlift'), ex('deadlift'))).toBe('weight');
    expect(loadOf(slot('split-squat', { bw: true }), ex('split-squat'))).toBe('reps');
    expect(loadOf(slot('plank', { bw: true }), ex('plank'))).toBe('time');
    expect(loadOf(slot('short-foot', { reps: true }), ex('short-foot'))).toBe('reps');
  });

  it('needs no weights for bodyweight', () => {
    expect(needs(ex('bulgarian-split-squat'))).toEqual(['dumbbells', 'bench']);
    expect(needs(ex('bulgarian-split-squat'), true)).toEqual(['bench']);
  });
});

describe('resolve', () => {
  const at = (missing: Equipment[] = [], more: Partial<Where> = {}): Where => ({ missing, rungs: {}, ...more });
  const ALL = Object.keys(EQUIPMENT) as Equipment[];
  const home = (gear: Equipment[], rungs: Record<string, string> = {}): Where => ({
    missing: ALL.filter((e) => !gear.includes(e)),
    rungs,
    spotter: false,
    home: true,
  });

  it('keeps the plan’s exercise when you have what it needs', () => {
    const s = slot('back-squat');
    expect(resolve(s, at())).toEqual({ ex: ex('back-squat'), load: 'weight', slot: s, key: 'back-squat' });
  });

  it('swaps in the first alternative you can do', () => {
    const r = resolve(slot('back-squat'), at(['rack']));
    expect(r.ex.id).toBe('leg-press');
    expect(r.swap).toEqual({ from: ex('back-squat'), missing: ['rack'] });
    expect(r.key).toBe('leg-press');
    expect(resolve(slot('back-squat'), at(['rack', 'leg-press'])).ex.id).toBe('goblet-squat');
  });

  it('swaps out the lifts that need a spotter when you have none, for ones that don’t', () => {
    expect(resolve(slot('bench-press'), at([], { spotter: true })).ex.id).toBe('bench-press');
    const r = resolve(slot('bench-press'), at([], { spotter: false }));
    expect(r.ex.id).toBe('db-bench-press');
    expect(r.swap).toEqual({ from: ex('bench-press'), missing: [], spotter: true });
    expect(resolve(slot('back-squat'), at([], { spotter: false })).ex.id).toBe('leg-press');
    // The leg press's first alternative is the back squat: not without a spotter.
    expect(resolve(slot('leg-press'), at(['leg-press'], { spotter: false })).ex.id).toBe('goblet-squat');
    expect(resolve(slot('leg-press'), at(['leg-press'])).ex.id).toBe('back-squat');
  });

  it('looks further, to the alternatives’ alternatives, and keeps the exercise if nothing fits', () => {
    expect(resolve(slot('lat-pulldown'), at(['cable', 'pullup-bar', 'rack'])).ex.id).toBe('db-row');
    expect(resolve(slot('lat-pulldown'), at(['cable', 'pullup-bar', 'rack', 'dumbbells'])).ex.id).toBe('lat-pulldown');
  });

  it('uses the version you’ve moved to, and for bodyweight swaps only to bodyweight exercises', () => {
    expect(resolve(slot('incline-push-up', { bw: true }), at([], { rungs: { 'incline-push-up': 'push-up' } })).ex.id).toBe('push-up');
    // Push-ups need nothing; decline push-ups need a bench, so without one: back to push-ups.
    expect(resolve(slot('incline-push-up', { bw: true }), at(['bench'], { rungs: { 'incline-push-up': 'decline-push-up' } })).ex.id).toBe('push-up');
    // Inverted rows without a rack: dumbbell rows are weighted, so it stays.
    expect(resolve(slot('inverted-row', { bw: true }), at(['rack', 'pullup-bar'])).ex.id).toBe('inverted-row');
    // The plan says to do reverse lunges with bodyweight: that's kept, though they're not on a ladder.
    expect(resolve(slot('reverse-lunge', { bw: true }), home([])).ex.id).toBe('reverse-lunge');
  });

  it('at home, swaps in what you can do with what you have', () => {
    const withDumbbells = home(['dumbbells', 'bench', 'rack']);
    expect(resolve(slot('back-squat'), withDumbbells).ex.id).toBe('goblet-squat');
    expect(resolve(slot('bench-press'), withDumbbells).ex.id).toBe('db-bench-press');
    expect(resolve(slot('barbell-row'), withDumbbells).ex.id).toBe('db-row');
    const r = resolve(slot('bench-press'), withDumbbells);
    expect(r.swap).toEqual({ from: ex('bench-press'), missing: ['barbell'], home: true });
  });

  it('at home with no weights, does an exercise with bodyweight, aiming for more reps', () => {
    const s = slot('back-squat', { range: [5, 6] });
    const r = resolve(s, home(['bench']));
    expect(r.ex.id).toBe('bulgarian-split-squat');
    expect(r.load).toBe('reps');
    expect(r.slot).toEqual({ ...s, bw: true, range: [8, 15] });
    expect(r.swap).toMatchObject({ home: true, bw: true });
    // Split squats need dumbbells, but they're on a ladder: done with bodyweight instead.
    const own = resolve(slot('split-squat'), home([]));
    expect(own.ex.id).toBe('split-squat');
    expect(own.swap!.from).toBe(own.ex);
    // A push-up for a bench press is reps with bodyweight anyway.
    expect(resolve(slot('bench-press'), home([])).slot.range).toEqual([8, 15]);
  });

  it('remembers the harder version of a swapped-in exercise under that exercise', () => {
    const r = resolve(slot('bench-press'), home(['bench'], { 'push-up': 'decline-push-up' }));
    expect(r.ex.id).toBe('decline-push-up');
    expect(r.key).toBe('push-up');
    // Without a bench, decline push-ups can't be done: back to push-ups.
    expect(resolve(slot('bench-press'), home([], { 'push-up': 'decline-push-up' })).ex.id).toBe('push-up');
  });

  it('gives a held exercise swapped in for counted reps a range of seconds', () => {
    const held = resolve(slot('pallof-press', { range: [10, 10] }), home([]));
    expect(held.ex.id).toBe('side-plank');
    expect(held.load).toBe('time');
    expect(held.slot.range).toEqual([30, 45]);
  });
});

describe('weights', () => {
  it('steps more for the legs and machines than for upper-body barbell lifts', () => {
    expect(step(ex('deadlift'), 'lb')).toBe(10);
    expect(step(ex('deadlift'), 'kg')).toBe(5);
    expect(step(ex('lat-pulldown'), 'lb')).toBe(10);
    expect(step(ex('bench-press'), 'lb')).toBe(5);
    expect(step(ex('bench-press'), 'kg')).toBe(2.5);
    expect(step(ex('goblet-squat'), 'lb')).toBe(5);
    expect(step(ex('goblet-squat'), 'kg')).toBe(2);
    expect(grain(ex('deadlift'), 'kg')).toBe(2.5);
  });

  it('takes off about 10%, always at least one step, never below zero', () => {
    expect(lighter(ex('deadlift'), 200, 'lb')).toBe(180);
    expect(lighter(ex('deadlift'), 155, 'lb')).toBe(135);
    expect(lighter(ex('goblet-squat'), 20, 'lb')).toBe(15);
    expect(lighter(ex('goblet-squat'), 5, 'lb')).toBe(0);
    expect(lighter(ex('goblet-squat'), 0, 'lb')).toBe(0);
    expect(lighter(ex('bench-press'), 60, 'kg')).toBe(52.5);
  });

  it('formats and converts', () => {
    expect(fmtWeight(22.5, 'kg')).toBe('22.5 kg');
    expect(fmtWeight(135, 'lb')).toBe('135 lb');
    expect(convert(135, 'kg')).toBe(61);
    expect(convert(60, 'lb')).toBe(132);
  });

  it('aims within the range', () => {
    expect(aim(slot('deadlift'), undefined)).toBe(6);
    expect(aim(slot('deadlift'), { count: 7 })).toBe(7);
    expect(aim(slot('deadlift'), { count: 12 })).toBe(8);
    expect(aim(slot('deadlift'), { count: 2 })).toBe(6);
  });
});

describe('progress: weighted', () => {
  const lift = (r: Partial<Result>, prev = {}) =>
    progress(ex('deadlift'), prev, { load: 'weight', range: [6, 8], sets: [8, 8, 8], weight: 150, rating: 'right', ...r }, 'lb');

  it('adds weight at the top of the range, and starts again at the bottom', () => {
    expect(lift({})).toEqual({ lift: { weight: 160, count: 6, misses: 0 }, note: 'Up to 160 lb next time.' });
    expect(lift({ rating: 'easy' }).lift.weight).toBe(160);
    expect(lift({ rating: undefined }).lift.weight).toBe(160);
  });

  it('keeps the weight and aims for a rep more below the top', () => {
    expect(lift({ sets: [7, 7, 6] })).toEqual({ lift: { weight: 150, count: 7, misses: 0 }, note: 'Same weight next time. Aim for 7 reps.' });
  });

  it('keeps the weight in a phase that holds', () => {
    expect(lift({ hold: true }).lift).toEqual({ weight: 150, count: 8, misses: 0 });
  });

  it('counts a miss for too hard, or short of the range, and takes weight off after two', () => {
    const once = lift({ rating: 'hard' });
    expect(once.lift).toEqual({ weight: 150, count: 8, misses: 1 });
    expect(once.note).toMatch(/^Same weight next time/);
    expect(lift({ sets: [6, 5, 4] }).lift).toEqual({ weight: 150, count: 6, misses: 1 });
    expect(lift({ rating: 'hard' }, { misses: 1 })).toEqual({ lift: { weight: 135, count: 6, misses: 0 }, note: 'Lighter next time: 135 lb.' });
  });

  it('takes weight off at once if form broke', () => {
    expect(lift({ rating: 'form' }).lift).toEqual({ weight: 135, count: 6, misses: 0 });
  });

  it('asks for a weight if none was entered', () => {
    const out = lift({ weight: undefined, sets: [6, 6, 6] });
    expect(out.lift).toEqual({ count: 7, misses: 0 });
    expect(out.note).toMatch(/^Enter the weight/);
  });
});

describe('progress: bodyweight', () => {
  const bw = (id: string, r: Partial<Result>, prev = {}) =>
    progress(ex(id), prev, { load: 'reps', range: [8, 12], sets: [12, 12, 12], rating: 'right', ...r }, 'lb');

  it('moves up to the harder version at the top of the range', () => {
    expect(bw('incline-push-up', {})).toEqual({ lift: { count: 12, misses: 0 }, rung: 'push-up', note: 'Moving up to push-up.' });
  });

  it('suggests a slower lowering at the top of the hardest version', () => {
    expect(bw('decline-push-up', {}).note).toMatch(/3 seconds to lower/);
    expect(bw('decline-push-up', {}).rung).toBeUndefined();
    expect(progress(ex('plank'), {}, { load: 'time', range: [30, 45], sets: [45, 45], rating: 'right' }, 'lb').note).toMatch(/keep holding/);
  });

  it('adds a rep, or 5 seconds, below the top', () => {
    expect(bw('push-up', { sets: [9, 10, 9] })).toEqual({ lift: { count: 10, misses: 0 }, note: 'Aim for 10 reps next time.' });
    expect(progress(ex('plank'), {}, { load: 'time', range: [30, 45], sets: [30, 35], rating: 'right' }, 'lb').note).toBe('Aim for 35 seconds next time.');
  });

  it('holds on a miss, and steps back after two or when form broke', () => {
    expect(bw('push-up', { rating: 'hard' }).lift).toEqual({ count: 12, misses: 1 });
    expect(bw('push-up', { rating: 'hard' }, { misses: 1 })).toMatchObject({ rung: 'incline-push-up', note: 'Back to incline push-up for now.' });
    expect(bw('push-up', { rating: 'form' }).rung).toBe('incline-push-up');
    expect(bw('incline-push-up', { rating: 'form' })).toEqual({ lift: { count: 8, misses: 0 }, note: 'Aim for 8 reps next time.' });
    expect(bw('plank', { rating: 'form', load: 'time', range: [30, 45] }).note).toBe('Aim for 30 seconds next time.');
  });

  it('keeps reps where they are in a phase that holds', () => {
    expect(bw('incline-push-up', { hold: true })).toEqual({ lift: { count: 12, misses: 0 }, note: 'Aim for 12 reps next time.' });
  });
});

describe('dates', () => {
  it('works in local days', () => {
    expect(dayOf(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(daysBetween('2026-12-20', '2027-01-03')).toBe(14);
    expect(sayDay('2026-12-28')).toBe('Monday, December 28');
  });
});

describe('the next workout', () => {
  const runner = planById('runner')!;
  const prog = (more: Partial<Program>): Program => ({ plan: 'runner', pace: 'workouts', start: '2026-12-07', done: [], ...more });

  it('by workouts done: the first not ticked off, however long ago it started', () => {
    expect(nextSession(prog({}), runner, '2027-03-01').session!.index).toBe(0);
    expect(nextSession(prog({ done: [0, 1, 3] }), runner, '2026-12-08').session!.index).toBe(2);
    expect(missed(prog({ done: [0] }), runner, '2027-03-01').size).toBe(0);
    const all = Array.from({ length: 20 }, (_, i) => i);
    expect(nextSession(prog({ done: all }), runner, '2026-12-08')).toEqual({ session: undefined, week: 0 });
  });

  it('by calendar weeks: this week’s first not done, skipping past weeks', () => {
    const weeks = prog({ pace: 'weeks' });
    expect(nextSession(weeks, runner, '2026-12-07')).toMatchObject({ week: 0, session: { index: 0 } });
    const wk3 = nextSession(weeks, runner, '2026-12-22');
    expect(wk3).toMatchObject({ week: 2, session: { index: 4 }, from: undefined });
    expect([...missed(weeks, runner, '2026-12-22')]).toEqual([0, 1, 2, 3]);
  });

  it('by calendar weeks: when this week is done, the next week’s, and the day it starts', () => {
    const next = nextSession(prog({ pace: 'weeks', done: [0, 1] }), runner, '2026-12-09');
    expect(next).toEqual(expect.objectContaining({ week: 0, from: '2026-12-14' }));
    expect(next.session!.index).toBe(2);
  });

  it('by calendar weeks: finished once the weeks are over', () => {
    expect(nextSession(prog({ pace: 'weeks' }), runner, '2027-06-01').session).toBeUndefined();
  });
});

describe('finding where to start', () => {
  it('estimates a starting weight from a test set stopped 2 reps short', () => {
    expect(oneRepMax(100, 8)).toBeCloseTo(133.33, 1);
    expect(oneRepMax(100, 8, 0)).toBeCloseTo(126.67, 1);
    // 30 lb × 10 → about 42 lb once; for 8 reps with 2 to spare, 31.5, down to the next dumbbell.
    expect(startWeight(ex('goblet-squat'), 'lb', 30, 10, [8, 12])).toBe(30);
    expect(startWeight(ex('deadlift'), 'lb', 135, 8, [6, 8])).toBe(140);
    expect(startWeight(ex('deadlift'), 'kg', 60, 5, [6, 8])).toBe(57.5);
    expect(startWeight(ex('goblet-squat'), 'lb', 0, 10, [8, 12])).toBe(0);
  });

  it('warns when the test set was too heavy or too light to measure well', () => {
    expect(testCaution(2)).toMatch(/^That was heavy/);
    expect(testCaution(16)).toMatch(/^That was light/);
    expect(testCaution(3)).toBe('');
    expect(testCaution(15)).toBe('');
  });

  it('finds a bodyweight level: easier, harder, or the reps to aim for', () => {
    expect(findLevel(ex('push-up'), 5, [8, 15])).toEqual({ rung: 'incline-push-up', count: 8, note: 'Start with the easier version: incline push-up.' });
    expect(findLevel(ex('push-up'), 20, [8, 15])).toMatchObject({ rung: 'decline-push-up', count: 8 });
    expect(findLevel(ex('push-up'), 12, [8, 15])).toEqual({ count: 10, note: 'Aim for 10 reps a set.' });
    expect(findLevel(ex('incline-push-up'), 3, [8, 15])).toEqual({ count: 8, note: 'Aim for 8 reps a set.' });
    expect(findLevel(ex('decline-push-up'), 30, [8, 15])).toEqual({ count: 15, note: 'Aim for 15 reps a set.' });
    expect(findLevel(ex('step-down'), 9, [8, 12]).count).toBe(8);
  });
});
