import { describe, expect, it, vi } from 'vitest';
import { bodyAt, bodyAtKey, dist, figureSvg, front, joint, keyAt, keyTime, L, loopLength, onBody, tracePath, type Anim, type Pt } from './figure';
import { footAt, footLoop, footSvg, type FootAnim } from './foot';
import { keyEnd, keyIndex, loopOf } from './art';
import { everyFrame, nextFrame } from './motion';

const near = (a: Pt, b: Pt) => expect(dist(a, b)).toBeLessThan(0.01);

const squat: Anim = {
  keys: [
    { hip: [99, 77], torso: 0, feet: [{ ankle: [100, 146] }], move: 1, hold: 0.5, cue: 'Up.' },
    { hip: [76, 114], torso: 40, feet: [{ ankle: [100, 146] }], move: 2, hold: 0, cue: 'Down.' },
  ],
};

describe('the figure', () => {
  it('finds a knee or elbow with both bones their full length, on the asked-for side', () => {
    const a: Pt = [0, 0];
    const b: Pt = [0, 50];
    const fwd = joint(a, b, 36, 35, 1);
    const back = joint(a, b, 36, 35, -1);
    expect(dist(a, fwd)).toBeCloseTo(36);
    expect(dist(fwd, b)).toBeCloseTo(35);
    // Going down from a, the front is to the right, as for a standing figure's thigh.
    expect(fwd[0]).toBeGreaterThan(0);
    expect(back[0]).toBeLessThan(0);
  });

  it('straightens a limb toward a target out of reach', () => {
    const k = joint([0, 0], [0, 200], 36, 35, 1);
    expect(dist(k, [0, 36])).toBeLessThan(0.5);
  });

  it('gives the front of a body part, square to it', () => {
    near(front([0, 0], [0, 10]), [1, -0]);
    near(front([0, 0], [10, 0]), [0, -1]);
  });

  it('places gear on the body: along from the shoulder or hip, then out to the front', () => {
    near(onBody([0, 44], [0, 0], { from: 'shoulder', along: 4, out: -10 }), [-10, 4]);
    near(onBody([0, 44], [0, 0], { from: 'hip', along: 0, out: 5 }), [5, 44]);
  });

  it('times the loop and its key poses', () => {
    expect(loopLength(squat)).toBe(3.5);
    expect(keyTime(squat, 0)).toBe(1);
    expect(keyTime(squat, 1)).toBe(3.5);
    expect(keyAt(squat, 0.5)).toBe(0);
    expect(keyAt(squat, 2)).toBe(1);
    expect(keyAt(squat, -1)).toBe(1);
  });

  it('eases between key poses, keeping the feet planted and the shin and thigh their length', () => {
    const top = bodyAtKey(squat, 0);
    const mid = bodyAt(squat, 2.5);
    near(top.hip, [99, 77]);
    expect(mid.hip[1]).toBeGreaterThan(77);
    expect(mid.hip[1]).toBeLessThan(114);
    near(mid.near.ankle, [100, 146]);
    expect(dist(mid.near.hip, mid.near.knee)).toBeCloseTo(L.thigh);
    expect(dist(mid.near.knee, mid.near.ankle)).toBeCloseTo(L.shin);
    // Hands hang straight down when nothing is held.
    expect(top.near.hand[0]).toBeCloseTo(top.shoulder[0]);
  });

  it('traces the weight, the hip, or nothing', () => {
    expect(tracePath(squat)).toEqual([]);
    expect(tracePath({ ...squat, trace: 'hip' }, 5)).toHaveLength(5);
    const shoulders = tracePath({ ...squat, trace: 'shoulder' }, 3);
    near(shoulders[0], bodyAt(squat, 0).shoulder);
    expect(tracePath({ ...squat, gear: { kind: 'bar' } }, 4)).toHaveLength(4);
  });

  it('draws gear and props, with the guides only when asked', () => {
    const plain = figureSvg(squat, bodyAt(squat, 0));
    expect(plain).not.toContain('f-ghost');
    const full = figureSvg({ ...squat, gear: { kind: 'bar' }, props: [{ kind: 'seat', x: 40, y: 110, w: 40 }] }, bodyAt(squat, 0), {
      guides: true,
      path: tracePath({ ...squat, gear: { kind: 'bar' } }),
      muscles: { primary: ['quads'], secondary: ['abs'] },
    });
    expect(full).toContain('f-ghost');
    expect(full).toContain('f-path');
    expect(full).toContain('f-work');
    expect(full).toContain('f-work2');
    expect(full).not.toContain('f-cable');
    expect(figureSvg({ ...squat, gear: { kind: 'kneeband' } }, bodyAt(squat, 0))).toContain('f-band');
  });
});

describe('the foot close-up', () => {
  const foot: FootAnim = {
    view: 'foot',
    towel: true,
    keys: [
      { arch: 0, curl: 0, move: 1, hold: 1, cue: 'Flat.' },
      { arch: 1, curl: 1, towel: 12, move: 1, hold: 1, cue: 'Lift.' },
    ],
  };

  it('eases the arch and toes between poses', () => {
    expect(footLoop(foot)).toBe(4);
    expect(footAt(foot, 3)).toEqual({ arch: 1, curl: 1, towel: 12, key: 1 });
    expect(footAt(foot, 1.5)).toEqual({ arch: 0, curl: 0, towel: 0, key: 0 });
    const mid = footAt(foot, 2.5);
    expect(mid.arch).toBeGreaterThan(0);
    expect(mid.arch).toBeLessThan(1);
    expect(footAt(foot, -1).key).toBe(1);
    // A pose with no move into it starts at once.
    const reset: FootAnim = { view: 'foot', keys: [{ arch: 0, curl: 0, move: 0, hold: 1, cue: 'Flat.' }, { arch: 1, curl: 1, towel: 6, move: 1, hold: 0, cue: 'Curl.' }] };
    expect(footAt(reset, 0)).toEqual({ arch: 0, curl: 0, towel: 0, key: 0 });
  });

  it('draws the towel bunching up as the toes pull it in', () => {
    const flat = footSvg(foot, footAt(foot, 1.5));
    const pulled = footSvg(foot, footAt(foot, 3));
    expect(flat).not.toContain('ellipse');
    expect(pulled.match(/<ellipse/g)).toHaveLength(2);
    expect(footSvg({ ...foot, towel: false }, footAt(foot, 3))).not.toContain('f-towel');
  });
});

describe('key times', () => {
  it('counts the very end of the loop as the last pose, and wraps outside the loop', () => {
    const a = { keys: [{ move: 1, hold: 1 }, { move: 1, hold: 0 }] };
    expect(loopOf(a)).toBe(3);
    expect(keyEnd(a, 1)).toBe(3);
    expect(keyIndex(a, 3)).toBe(1);
    expect(keyIndex(a, 0)).toBe(0);
    expect(keyIndex(a, 4)).toBe(0);
    expect(keyIndex(a, -0.5)).toBe(1);
  });
});

describe('animation timing', () => {
  it('uses animation frames where there are any, and can cancel one', () => {
    const raf = vi.fn().mockReturnValue(7);
    const caf = vi.fn();
    vi.stubGlobal('requestAnimationFrame', raf);
    vi.stubGlobal('cancelAnimationFrame', caf);
    const cancel = nextFrame(() => {});
    expect(raf).toHaveBeenCalledOnce();
    cancel();
    expect(caf).toHaveBeenCalledWith(7);
  });

  it('stops calling each frame once the tick says it’s done', () => {
    vi.stubGlobal('requestAnimationFrame', undefined);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    let n = 0;
    everyFrame(() => ++n < 3);
    vi.advanceTimersByTime(1000);
    expect(n).toBe(3);
  });
});
