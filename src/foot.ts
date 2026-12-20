// A close-up of a foot from the side, for the foot exercises (short foot, towel scrunches),
// whose movements are too small to see on the whole figure. A pose says how high the arch is
// lifted, how far the toes curl, and where the towel under them has got to.
import { FLOOR } from './figure';

export interface FootKey {
  /** 0 is the arch resting, 1 lifted as far as it goes. */
  arch: number;
  /** 0 is toes flat, 1 curled to grip. */
  curl: number;
  /** How far the towel has been pulled in toward the heel. */
  towel?: number;
  move: number;
  hold: number;
  cue: string;
}

export interface FootAnim {
  view: 'foot';
  keys: FootKey[];
  towel?: boolean;
}

const ease = (f: number) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

export const footLoop = (anim: FootAnim) => anim.keys.reduce((s, k) => s + k.move + k.hold, 0);

/** The foot's pose at time `t` into the loop, and which key it's moving into or holding. */
export function footAt(anim: FootAnim, t: number): { arch: number; curl: number; towel: number; key: number } {
  const total = footLoop(anim);
  let left = ((t % total) + total) % total;
  let i = 0;
  while (i < anim.keys.length - 1 && left >= anim.keys[i].move + anim.keys[i].hold) left -= anim.keys[i].move + anim.keys[i++].hold;
  const to = anim.keys[i];
  const from = anim.keys[(i - 1 + anim.keys.length) % anim.keys.length];
  const f = to.move ? ease(Math.min(left / to.move, 1)) : 1;
  return { arch: lerp(from.arch, to.arch, f), curl: lerp(from.curl, to.curl, f), towel: lerp(from.towel ?? 0, to.towel ?? 0, f), key: i };
}

/** The toes flat (curl 0) and curled to grip (curl 1): the outline from the ball of the foot round the toe tip and back over the top. */
const TOES_FLAT = [146, 150, 160, 151, 168, 148, 172, 145, 168, 140, 160, 139, 150, 138, 143, 136, 138, 134];
const TOES_CURLED = [146, 150, 152, 151, 158, 150, 163, 146, 162, 138, 156, 131, 149, 131, 143, 132, 138, 134];

/**
 * The foot as SVG, in the same space as the figure (floor at FLOOR). The arch's underside lifts
 * (drawn red, the muscles at work); curled toes press their tips down and lift the knuckles.
 */
export function footSvg(anim: FootAnim, pose: { arch: number; curl: number; towel: number }): string {
  const lift = pose.arch * 10;
  const t = TOES_FLAT.map((v, i) => n1(lerp(v, TOES_CURLED[i], pose.curl)));
  const arch = n1(FLOOR - lift);
  const outline =
    `M62 0 L64 98 C62 114 48 118 46 132 C44 146 50 150 62 150 C84 ${arch} 112 ${arch} 132 150 ` +
    `C${t[0]} ${t[1]} ${t[2]} ${t[3]} ${t[4]} ${t[5]} C${t[6]} ${t[7]} ${t[8]} ${t[9]} ${t[10]} ${t[11]} ` +
    `C${t[12]} ${t[13]} ${t[14]} ${t[15]} ${t[16]} ${t[17]} C124 128 106 114 98 100 L96 0 Z`;
  const towel = anim.towel
    ? `<rect class="f-towel" x="${n1(128)}" y="147" width="${n1(110 - pose.towel * 2)}" height="4" rx="1"/>` +
      Array.from({ length: Math.round(pose.towel / 6) }, (_, i) => `<ellipse class="f-towel" cx="${n1(126 - i * 7)}" cy="148" rx="4.5" ry="${n1(3 + Math.min(i, 3))}"/>`).join('')
    : '';
  return `<line class="f-floor" x1="-40" y1="${FLOOR + 1.5}" x2="240" y2="${FLOOR + 1.5}" stroke-width="3"/>${towel}<path class="f-body" d="${outline}"/>` +
    `<path class="f-work-line" d="M66 ${n1(FLOOR - 3)} C86 ${n1(FLOOR - lift - 3)} 110 ${n1(FLOOR - lift - 3)} 128 ${n1(FLOOR - 3)}"/>`;
}
