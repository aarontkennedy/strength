// Everything the app remembers, in one saved record on this device: your units and
// equipment, the plan you're on, your weights, the workout in progress and past workouts.
import type { Equipment } from './exercises';
import type { Lift, Program, Rating, Unit } from './progress';
import { convert } from './progress';
import { RENAMED } from './plans';

/** One exercise of the workout in progress. */
export interface Entry {
  /** The exercise actually done, after swaps. */
  ex: string;
  weight?: number;
  /** The reps (or seconds) on the stepper: what the next set will be logged as. */
  count: number;
  /** Each set's reps (or seconds), or null if not done yet. */
  sets: (number | null)[];
  rating?: Rating;
}

export interface Current {
  session: number;
  date: string;
  entries: Entry[];
}

export interface Done {
  date: string;
  plan: string;
  session: number;
  title: string;
  unit: Unit;
  home?: boolean;
  changes: string[];
  /** `secs`: the sets were held for seconds, not counted in reps. */
  entries: { ex: string; weight?: number; secs?: boolean; sets: number[]; rating?: Rating }[];
}

export interface Data {
  unit: Unit;
  /** Equipment you don't have. */
  missing: Equipment[];
  program: Program | null;
  lifts: Record<string, Lift>;
  /** The version of a bodyweight exercise you've moved to, by the plan's exercise. */
  rungs: Record<string, string>;
  current: Current | null;
  history: Done[];
  /** A spotter or safety bars today: the last answer, kept for next time. */
  spotter: boolean;
  /** Training at home today: the last answer, kept for next time. */
  home: boolean;
  /** Equipment you have at home. */
  homeGear: Equipment[];
}

const KEY = 'strength:data';
const fresh = (): Data => ({ unit: 'lb', missing: [], program: null, lifts: {}, rungs: {}, current: null, history: [], spotter: false, home: false, homeGear: ['bench', 'box', 'rack', 'towel'] });

/** Where storage is blocked (some private browsing), the data lasts until the app closes. */
let memory: Data | null = null;

function read(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    return { ...fresh(), ...(raw ? JSON.parse(raw) : memory ?? {}) };
  } catch {
    return { ...fresh(), ...structuredClone(memory ?? {}) };
  }
}

export function load(): Data {
  const d = read();
  if (d.program && RENAMED[d.program.plan]) d.program.plan = RENAMED[d.program.plan];
  return d;
}

export function save(d: Data): void {
  memory = structuredClone(d);
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // Storage blocked: kept in memory instead.
  }
}

/** Forgets the copy kept in memory (for tests). */
export function forget(): void {
  memory = null;
}

/** Switches units, converting every saved weight. */
export function setUnit(d: Data, unit: Unit): void {
  if (d.unit === unit) return;
  d.unit = unit;
  for (const lift of Object.values(d.lifts)) if (lift.weight !== undefined) lift.weight = convert(lift.weight, unit);
  for (const e of d.current?.entries ?? []) if (e.weight !== undefined) e.weight = convert(e.weight, unit);
}
