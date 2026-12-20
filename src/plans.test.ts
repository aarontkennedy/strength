import { describe, expect, it } from 'vitest';
import { exerciseById } from './exercises';
import { LADDERS, PLANS, minutesOf, minutesRange, planById, sessionsOf, weeksOf } from './plans';
import { loadOf, needs } from './progress';

describe('the plans', () => {
  it('have unique ids, and the old gym plans find the one they were merged into', () => {
    expect(PLANS.map((p) => p.id)).toEqual(['runner', 'gym', 'bodyweight']);
    expect(planById('barbell')!.id).toBe('gym');
    expect(planById('gym-solo')!.id).toBe('gym');
    expect(planById('runner')!.name).toBe('Runner strength');
    expect(planById('nope')).toBeUndefined();
  });

  it('estimate how long each workout takes, to the nearest 5 minutes', () => {
    const gym = planById('gym')!;
    expect(minutesOf(gym.phases[0].workouts[0])).toBe(35);
    expect(minutesOf(gym.phases[1].workouts[0])).toBe(50);
    expect(minutesRange(gym)).toEqual([30, 50]);
    expect(minutesRange(planById('bodyweight')!)).toEqual([25, 35]);
    for (const w of PLANS.flatMap((p) => p.phases.flatMap((ph) => ph.workouts))) {
      expect(minutesOf(w) % 5, w.name).toBe(0);
      expect(minutesOf(w), w.name).toBeGreaterThanOrEqual(20);
      expect(minutesOf(w), w.name).toBeLessThanOrEqual(60);
    }
  });

  for (const plan of PLANS) {
    describe(plan.name, () => {
      const slots = plan.phases.flatMap((p) => p.workouts.flatMap((w) => w.slots));

      it('uses only exercises in the library, with sensible sets, ranges and rests', () => {
        for (const slot of slots) {
          const ex = exerciseById(slot.ex);
          expect(ex, slot.ex).toBeDefined();
          expect(slot.sets, slot.ex).toBeGreaterThanOrEqual(1);
          expect(slot.sets, slot.ex).toBeLessThanOrEqual(5);
          expect(slot.range[0], slot.ex).toBeLessThanOrEqual(slot.range[1]);
          expect(slot.range[0], slot.ex).toBeGreaterThan(0);
          expect(slot.rest, slot.ex).toBeGreaterThanOrEqual(30);
          expect(slot.rest, slot.ex).toBeLessThanOrEqual(240);
        }
      });

      it('lists all the equipment its exercises need, including the harder versions', () => {
        for (const slot of slots) {
          const ids = slot.bw ? LADDERS.find((l) => l.includes(slot.ex)) ?? [slot.ex] : [slot.ex];
          for (const id of ids.slice(ids.indexOf(slot.ex))) {
            for (const g of needs(exerciseById(id)!, slot.bw)) expect(plan.gear, `${id} needs ${g}`).toContain(g);
          }
        }
      });

      it('has phases with names, weeks and a workout for each day', () => {
        for (const p of plan.phases) {
          expect(p.name).toBeTruthy();
          expect(p.weeks).toBeGreaterThan(0);
          expect(p.workouts.length).toBeLessThanOrEqual(Math.max(2, p.perWeek));
          expect(p.workouts.every((w) => w.name && w.slots.length)).toBe(true);
        }
        expect(plan.about.length).toBeGreaterThan(0);
      });
    });
  }

  it('bodyweight slots are counted in reps', () => {
    for (const slot of planById('bodyweight')!.phases.flatMap((p) => p.workouts.flatMap((w) => w.slots))) {
      expect(loadOf(slot, exerciseById(slot.ex)!), slot.ex).not.toBe('weight');
    }
  });

  it('ladders run through bodyweight-friendly exercises', () => {
    for (const l of LADDERS) {
      expect(l.length).toBeGreaterThan(1);
      for (const id of l) expect(exerciseById(id), id).toBeDefined();
    }
    expect(new Set(LADDERS.flat()).size).toBe(LADDERS.flat().length);
  });
});

describe('sessionsOf', () => {
  it('lists every workout in order, taking turns, perWeek a week', () => {
    const runner = planById('runner')!;
    const all = sessionsOf(runner);
    expect(weeksOf(runner)).toBe(11);
    expect(all).toHaveLength(3 * 2 + 3 * 2 + 3 * 2 + 2 * 1);
    expect(all.map((s) => s.index)).toEqual(all.map((_, i) => i));
    expect(all.slice(0, 4).map((s) => [s.week, s.workout.name])).toEqual([
      [0, 'Strength A'],
      [0, 'Strength B'],
      [1, 'Strength A'],
      [1, 'Strength B'],
    ]);
    expect(all[6].phase).toBe(1);
    expect(all.at(-1)).toMatchObject({ phase: 3, week: 10 });
  });

  it('carries the turn across weeks when there are three a week', () => {
    const names = sessionsOf(planById('gym')!).slice(0, 6).map((s) => s.workout.name.at(-1));
    expect(names).toEqual(['A', 'B', 'A', 'B', 'A', 'B']);
  });
});
