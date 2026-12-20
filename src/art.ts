// Drawing an exercise at a moment: the whole figure, or the foot close-up for foot exercises.
import { bodyAt, figureSvg, tracePath, VIEW, type Anim, type Pt } from './figure';
import { footAt, footSvg, type FootAnim } from './foot';
import { isFoot, type Exercise } from './exercises';

interface Timed {
  keys: { move: number; hold: number }[];
}

/** The loop's length in seconds. */
export const loopOf = (a: Timed) => a.keys.reduce((s, k) => s + k.move + k.hold, 0);

/** When key pose `i` is reached (the end of the move into it). */
export const keyEnd = (a: Timed, i: number) => a.keys.slice(0, i).reduce((s, k) => s + k.move + k.hold, 0) + a.keys[i].move;

/** Which key pose the loop is moving into, or holding, at time `t`. */
export function keyIndex(a: Timed, t: number): number {
  const total = loopOf(a);
  // The very end of the loop is the last pose, not the first.
  let left = t >= 0 && t <= total ? t : ((t % total) + total) % total;
  for (let i = 0; i < a.keys.length; i++) {
    left -= a.keys[i].move + a.keys[i].hold;
    // Exactly at a pose with no hold counts as that pose.
    if (left < 0 || (left < 1e-9 && a.keys[i].hold === 0)) return i;
  }
  return a.keys.length - 1;
}

const FOOT_VIEW = [30, 38, 160, 121];
const paths = new WeakMap<Anim, Pt[]>();
const pathOf = (a: Anim) => paths.get(a) ?? paths.set(a, tracePath(a)).get(a)!;

/**
 * The exercise at time `t` as an SVG. `full` adds the faint starting position and the
 * weight's dotted path; thumbnails leave them out.
 */
export function exerciseSvg(ex: Exercise, t: number, full: boolean, label = ex.name): string {
  const a = ex.anim;
  const inner = isFoot(a) ? footSvg(a as FootAnim, footAt(a, t)) : figureSvg(a, bodyAt(a, t), { muscles: ex, guides: full, path: full ? pathOf(a) : [] });
  const view = isFoot(a) ? FOOT_VIEW : (a.view ?? VIEW);
  return `<svg class="fig" viewBox="${view.join(' ')}" role="img" aria-label="${label}">${inner}</svg>`;
}

/** The exercise in key pose `i`. */
export const keySvg = (ex: Exercise, i: number, full: boolean, label?: string) => exerciseSvg(ex, keyEnd(ex.anim, i), full, label);
