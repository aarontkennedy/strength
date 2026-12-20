import { describe, expect, it } from 'vitest';
import { EXERCISES, EQUIPMENT, PATTERNS, exerciseById, isFoot } from './exercises';
import { bodyAt, dist, FLOOR, L, VIEW, type Anim, type Pt } from './figure';
import { loopOf } from './art';

const figures = EXERCISES.filter((e) => !isFoot(e.anim));

/** Times through the loop: every key pose, and 40 moments between. */
function times(a: Anim): number[] {
  const total = loopOf(a);
  return Array.from({ length: 40 }, (_, i) => (i / 40) * total);
}

describe('exercise data', () => {
  it('has unique ids', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
  });

  it('only suggests alternatives that exist, never itself', () => {
    for (const e of EXERCISES) {
      expect(e.alternatives.length, e.id).toBeGreaterThan(0);
      for (const alt of e.alternatives) {
        expect(exerciseById(alt.id), `${e.id} → ${alt.id}`).toBeDefined();
        expect(alt.id).not.toBe(e.id);
        expect(alt.why).toMatch(/\.$/);
      }
    }
  });

  it('explains every exercise', () => {
    for (const e of EXERCISES) {
      expect(e.summary, e.id).toMatch(/\.$/);
      expect(e.steps.length, e.id).toBeGreaterThan(1);
      expect(e.mistakes.length, e.id).toBeGreaterThan(0);
      expect(e.primary.length, e.id).toBeGreaterThan(0);
      for (const eq of e.equipment) expect(EQUIPMENT[eq]).toBeDefined();
    }
  });

  it('has a cue for every key pose, and a thumbnail that exists', () => {
    for (const e of EXERCISES) {
      expect(e.anim.keys.length, e.id).toBeGreaterThan(1);
      for (const k of e.anim.keys) {
        expect(k.cue, e.id).toMatch(/[.!?]$/);
        expect(k.move).toBeGreaterThanOrEqual(0);
        expect(k.hold).toBeGreaterThanOrEqual(0);
      }
      expect(e.anim.keys[e.thumb ?? 0], e.id).toBeDefined();
      expect(loopOf(e.anim)).toBeGreaterThan(0);
    }
  });

  it('fills every movement group', () => {
    for (const p of PATTERNS) expect(EXERCISES.some((e) => e.pattern === p.id), p.id).toBe(true);
  });
});

describe('exercise drawings', () => {
  it('places feet and hands within reach in every key pose', () => {
    for (const e of figures) {
      const a = e.anim as Anim;
      for (const [i, k] of a.keys.entries()) {
        const where = `${e.id} key ${i}`;
        expect.soft(dist(k.hip, k.feet[0].ankle), where).toBeLessThanOrEqual(L.thigh + L.shin);
        const shoulder: Pt = [k.hip[0] + Math.sin((k.torso * Math.PI) / 180) * L.torso, k.hip[1] - Math.cos((k.torso * Math.PI) / 180) * L.torso];
        if (k.hands?.[0]) expect.soft(dist(shoulder, k.hands[0]), where).toBeLessThanOrEqual(L.upper + L.fore);
      }
    }
  });

  it('keeps the body above the floor and inside the frame', () => {
    for (const e of figures) {
      const a = e.anim as Anim;
      const [x0, y0, w, h] = a.view ?? VIEW;
      for (const t of times(a)) {
        const b = bodyAt(a, t);
        const where = `${e.id} at ${t.toFixed(2)}s`;
        for (const l of [b.near, b.far]) {
          for (const p of [l.knee, l.ankle, l.heel, l.toe, l.elbow, l.hand]) {
            expect.soft(p[1], where).toBeLessThanOrEqual(FLOOR + 1);
            expect.soft(p[0], where).toBeGreaterThanOrEqual(x0);
            expect.soft(p[0], where).toBeLessThanOrEqual(x0 + w);
          }
        }
        expect.soft(b.head[1] + L.head, where).toBeLessThanOrEqual(FLOOR + 4);
        expect.soft(b.head[1] - L.head, where).toBeGreaterThanOrEqual(y0);
        expect.soft(b.head[1] + L.head, where).toBeLessThanOrEqual(y0 + h);
      }
    }
  });

  it('frames every figure the same shape, so pages don’t jump', () => {
    for (const e of figures) {
      const [, , w, h] = (e.anim as Anim).view ?? VIEW;
      expect(w / h).toBeCloseTo(VIEW[2] / VIEW[3], 1);
    }
  });
});
