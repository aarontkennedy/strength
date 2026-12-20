// The rules: what each slot of a plan becomes for you (your equipment, your level), how much
// weight to add or take off after a workout, and which workout of the plan is next.
import { exerciseById, type Equipment, type Exercise, type Load } from './exercises';
import { LADDERS, sessionsOf, type Plan, type Session, type Slot } from './plans';

export type Unit = 'lb' | 'kg';
export type Rating = 'easy' | 'right' | 'hard' | 'form';
export const RATINGS: { id: Rating; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'right', label: 'Just right' },
  { id: 'hard', label: 'Too hard' },
  { id: 'form', label: 'Form broke' },
];

/** What the app remembers about an exercise: your working weight, the reps (or seconds) to aim for, and misses in a row. */
export interface Lift {
  weight?: number;
  count?: number;
  misses?: number;
}

/** How a slot is measured: a bodyweight slot of a weighted exercise counts reps. */
export function loadOf(slot: Slot, ex: Exercise): Load {
  if (slot.reps) return 'reps';
  if (slot.bw && ex.load === 'weight') return 'reps';
  return ex.load;
}

/** What an exercise needs; done with bodyweight, it needs no weights. */
export const needs = (ex: Exercise, bw = false): Equipment[] =>
  bw ? ex.equipment.filter((e) => e !== 'dumbbells' && e !== 'barbell') : ex.equipment;

export const ladderOf = (id: string) => LADDERS.find((l) => l.includes(id));

export interface Resolved {
  ex: Exercise;
  load: Load;
  /** The slot as you'll do it: with bodyweight only, and more reps, when the weights aren't there. */
  slot: Slot;
  /** Where a move to a harder or easier version of this exercise is remembered. */
  key?: string;
  /** Swapped in for the plan's exercise: you're at home, or it needs equipment you don't have, or a spotter. */
  swap?: { from: Exercise; missing: Equipment[]; spotter?: boolean; home?: boolean; bw?: boolean };
}

/** Lifts that can pin you if a rep fails: done only with a spotter or safety bars. */
export const SPOTTED = new Set(['back-squat', 'bench-press']);

/** What you have to work with today. */
export interface Where {
  missing: Equipment[];
  rungs: Record<string, string>;
  /** A spotter or safety bars (yes unless said otherwise). */
  spotter?: boolean;
  home?: boolean;
}

/** With bodyweight only, a heavy low-rep range becomes one you can build up in. */
const light = (slot: Slot): Slot => ({ ...slot, bw: true, range: [Math.max(slot.range[0], 8), Math.max(slot.range[1], 15)] });

/**
 * The exercise you'll do for a slot: the plan's, or the harder or easier version you've moved
 * to. If you can't do that today (equipment you don't have, no spotter), the nearest you can:
 * one of its alternatives; then it or an alternative with bodyweight only, if that's a real
 * exercise (it has harder and easier versions); then the alternatives' alternatives.
 */
export function resolve(slot: Slot, w: Where): Resolved {
  const spotter = w.spotter ?? true;
  const can = (a: Exercise, bw: boolean) =>
    needs(a, bw).every((e) => !w.missing.includes(e)) && (spotter || !SPOTTED.has(a.id)) && (!bw || a.load !== 'weight' || !!ladderOf(a.id));
  const bw = !!slot.bw;
  const base = exerciseById(w.rungs[slot.ex] ?? slot.ex)!;
  const fits = needs(base, bw).every((e) => !w.missing.includes(e)) && (spotter || !SPOTTED.has(base.id));
  if (fits) return { ex: base, load: loadOf(slot, base), slot, key: slot.ex };
  const near = base.alternatives.map((a) => exerciseById(a.id)!);
  const far = [...new Set(near.flatMap((a) => a.alternatives.map((x) => exerciseById(x.id)!)))].filter((a) => a !== base && !near.includes(a));
  const tries: [Exercise[], boolean][] = [
    [near, bw],
    [[base, ...near], true],
    [far, bw],
    [far, true],
  ];
  for (const [list, noWeights] of tries) {
    const alt = list.find((a) => can(a, noWeights));
    if (!alt) continue;
    const rung = exerciseById(w.rungs[alt.id] ?? alt.id)!;
    const ex = can(rung, noWeights) ? rung : alt;
    const done = noWeights ? { ...slot, bw: true } : slot;
    const load = loadOf(done, ex);
    const lighter = !bw && base.load === 'weight' && load === 'reps';
    const was = loadOf(slot, base);
    const lacking = needs(base, bw).filter((e) => w.missing.includes(e));
    const swap = {
      from: base,
      missing: lacking,
      ...(w.home ? { home: true } : lacking.length ? {} : { spotter: true }),
      ...(lighter ? { bw: true } : {}),
    };
    const range: [number, number] | null = load === was || !(load === 'time' || was === 'time') ? null : load === 'time' ? [30, 45] : [10, 15];
    const as = lighter ? light(slot) : range ? { ...done, range } : done;
    return { ex, load, slot: as, key: alt.id, swap };
  }
  return { ex: base, load: loadOf(slot, base), slot, key: slot.ex };
}

const LOWER = new Set(['hinge', 'squat', 'lower-leg', 'power']);
const dumbbell = (ex: Exercise) => ex.equipment.includes('dumbbells') && !ex.equipment.includes('barbell');

/** The smallest change in weight that makes sense: a pair of small plates, or the next dumbbell. */
export const grain = (ex: Exercise, unit: Unit) => (unit === 'lb' ? 5 : dumbbell(ex) ? 2 : 2.5);

/** How much to add when you reach the top of the range: more for the legs and on machines. */
export function step(ex: Exercise, unit: Unit): number {
  if (dumbbell(ex)) return grain(ex, unit);
  const big = LOWER.has(ex.pattern) || ex.equipment.includes('cable') || ex.equipment.includes('leg-press');
  return big ? (unit === 'lb' ? 10 : 5) : grain(ex, unit);
}

/** Roughly 10% lighter, on the weights you can actually load, and always at least a step down. */
export function lighter(ex: Exercise, w: number, unit: Unit): number {
  const g = grain(ex, unit);
  return Math.max(0, Math.min(w - g, Math.floor((w * 0.9) / g) * g));
}

const num = (n: number) => String(Math.round(n * 100) / 100);
export const fmtWeight = (w: number, unit: Unit) => `${num(w)} ${unit}`;

/** Converts a weight to the other unit, to the nearest pound or half kilo. */
export function convert(w: number, to: Unit): number {
  return to === 'kg' ? Math.round(w * 0.45359237 * 2) / 2 : Math.round(w / 0.45359237);
}

/** The reps (or seconds) to aim for this time: what you're working toward, within the slot's range. */
export function aim(slot: Slot, lift: Lift | undefined): number {
  const [lo, hi] = slot.range;
  return Math.min(hi, Math.max(lo, lift?.count ?? lo));
}

export interface Result {
  load: Load;
  range: [number, number];
  /** Reps (or seconds) done in each set that was done. */
  sets: number[];
  weight?: number;
  rating?: Rating;
  /** A phase that keeps the weights where they are. */
  hold?: boolean;
}

export interface Outcome {
  lift: Lift;
  /** Move this slot to another version of the exercise. */
  rung?: string;
  note: string;
}

/**
 * Double progression. Work up through the rep range at the same weight; once every set
 * reaches the top and it didn't feel too hard, add weight and start again at the bottom.
 * Too hard, or short of the range, twice in a row, or form breaking down, means about 10%
 * lighter. Bodyweight exercises move to the next harder (or easier) version instead.
 */
export function progress(ex: Exercise, prev: Lift, r: Result, unit: Unit): Outcome {
  const [lo, hi] = r.range;
  const least = Math.min(...r.sets);
  const rating = r.rating ?? 'right';
  const top = least >= hi && r.sets.length > 0;
  const miss = rating === 'hard' || least < lo;
  const misses = miss ? (prev.misses ?? 0) + 1 : 0;
  const back = rating === 'form' || misses >= 2;
  const unitWord = r.load === 'time' ? 'seconds' : 'reps';
  const clamp = (n: number) => Math.min(hi, Math.max(lo, n));

  if (r.load === 'weight') {
    const w = r.weight;
    if (w === undefined) return { lift: { ...prev, count: clamp(least + 1), misses }, note: 'Enter the weight you use, so the app can tell you when to add more.' };
    if (back) {
      const less = lighter(ex, w, unit);
      return { lift: { weight: less, count: lo, misses: 0 }, note: `Lighter next time: ${fmtWeight(less, unit)}.` };
    }
    if (miss) return { lift: { weight: w, count: clamp(least), misses }, note: `Same weight next time. If it’s too hard again, the app takes some off.` };
    if (top && !r.hold) {
      const more = w + step(ex, unit);
      return { lift: { weight: more, count: lo, misses: 0 }, note: `Up to ${fmtWeight(more, unit)} next time.` };
    }
    const next = clamp(least + 1);
    return { lift: { weight: w, count: next, misses: 0 }, note: `Same weight next time. Aim for ${next} ${unitWord}.` };
  }

  const ladder = ladderOf(ex.id);
  const at = ladder?.indexOf(ex.id) ?? -1;
  const by = r.load === 'time' ? 5 : 1;
  if (back) {
    const easier = ladder && at > 0 ? ladder[at - 1] : undefined;
    if (easier) return { lift: { ...prev, misses: 0 }, rung: easier, note: `Back to ${exerciseById(easier)!.name.toLowerCase()} for now.` };
    return { lift: { count: lo, misses: 0 }, note: `Aim for ${lo} ${unitWord} next time.` };
  }
  if (miss) return { lift: { count: clamp(least), misses }, note: `The same again next time.` };
  if (top && !r.hold) {
    const harder = ladder && at < ladder.length - 1 ? ladder[at + 1] : undefined;
    if (harder) return { lift: { count: hi, misses: 0 }, rung: harder, note: `Moving up to ${exerciseById(harder)!.name.toLowerCase()}.` };
    return {
      lift: { count: hi, misses: 0 },
      note: r.load === 'time' ? 'Top of the range: keep holding it there.' : 'Top of the range. To make it harder, take 3 seconds to lower each rep.',
    };
  }
  const next = clamp(least + by);
  return { lift: { count: next, misses: 0 }, note: `Aim for ${next} ${unitWord} next time.` };
}

// Finding where to start.

/** Epley's estimate of the most you could lift once, from a set stopped `left` reps short of failure. */
export const oneRepMax = (weight: number, reps: number, left = 2) => weight * (1 + (reps + left) / 30);

/** A starting weight from a test set: one you could lift for the bottom of the range with about 2 reps to spare. */
export function startWeight(ex: Exercise, unit: Unit, weight: number, reps: number, range: [number, number]): number {
  const g = grain(ex, unit);
  return Math.max(0, Math.floor(oneRepMax(weight, reps) / (1 + (range[0] + 2) / 30) / g) * g);
}

/** A test set outside 3 to 15 reps gives a rough estimate. */
export function testCaution(reps: number): string {
  if (reps < 3) return 'That was heavy for a test, so this is a rough guess. Next time, test with a weight you can lift at least 3 times.';
  if (reps > 15) return 'That was light for a test, so this is a rough guess. Next time, test with a weight you can lift 15 times at most.';
  return '';
}

export interface Level {
  /** Start with this easier or harder version instead. */
  rung?: string;
  count: number;
  note: string;
}

/** Where to start a bodyweight exercise, from one set of as many good reps as you can, stopping 2 short. */
export function findLevel(ex: Exercise, reps: number, range: [number, number]): Level {
  const [lo, hi] = range;
  const ladder = ladderOf(ex.id);
  const at = ladder?.indexOf(ex.id) ?? -1;
  const easier = ladder && at > 0 ? ladder[at - 1] : undefined;
  const harder = ladder && at < ladder.length - 1 ? ladder[at + 1] : undefined;
  if (reps < lo && easier) return { rung: easier, count: lo, note: `Start with the easier version: ${exerciseById(easier)!.name.toLowerCase()}.` };
  if (reps >= hi + 5 && harder) return { rung: harder, count: lo, note: `That’s easy for you. Start with the harder version: ${exerciseById(harder)!.name.toLowerCase()}.` };
  const count = Math.min(hi, Math.max(lo, reps - 2));
  return { count, note: `Aim for ${count} reps a set.` };
}

// The schedule.

export type Pace = 'workouts' | 'weeks';

export interface Program {
  plan: string;
  pace: Pace;
  /** The day it started, as YYYY-MM-DD in local time. */
  start: string;
  /** The sessions ticked off, by index. */
  done: number[];
}

/** A date as YYYY-MM-DD, in local time. */
export function dayOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (day: string, n: number) => {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
};

export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000);

/** A date as people say it: "Monday, December 28". */
export const sayDay = (day: string) => parseDay(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export interface Next {
  session?: Session;
  /** By calendar weeks: the week the plan is in now (from 0). */
  week: number;
  /** By calendar weeks, when this week's workouts are all done: the day the next one's week starts. */
  from?: string;
}

/**
 * The next workout. By workouts done, it's the first not yet ticked off. By calendar weeks,
 * it's the first not done in this week or later: workouts from past weeks are missed.
 */
export function nextSession(program: Program, plan: Plan, today: string): Next {
  const all = sessionsOf(plan);
  const done = new Set(program.done);
  if (program.pace === 'workouts') {
    const session = all.find((s) => !done.has(s.index));
    return { session, week: session?.week ?? 0 };
  }
  const week = Math.max(0, Math.floor(daysBetween(program.start, today) / 7));
  const session = all.find((s) => s.week >= week && !done.has(s.index));
  return { session, week, from: session && session.week > week ? addDays(program.start, session.week * 7) : undefined };
}

/** By calendar weeks: the workouts from weeks already over that were never done. */
export function missed(program: Program, plan: Plan, today: string): Set<number> {
  if (program.pace === 'workouts') return new Set();
  const { week } = nextSession(program, plan, today);
  return new Set(sessionsOf(plan).filter((s) => s.week < week && !program.done.includes(s.index)).map((s) => s.index));
}
