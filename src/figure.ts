// The exercise drawings: a flat figure seen from the side, the muscles doing the work in red,
// a faint copy of the starting position, and the dotted path the weight follows.
//
// A pose names only where the hips are, how the torso leans, and where the hands and feet
// go; the knees and elbows are worked out from those (two-bone inverse kinematics), so feet
// stay planted and hands stay on the bar while everything between them moves. The figure
// faces right when standing. Lying on its back, its head is to the left, so its front still
// works out the same way (see `front`).

export type Pt = [number, number];

/** The floor's height in the drawing's space (200 wide, about 160 tall). */
export const FLOOR = 150;
/** Body proportions, in drawing units (about half an inch each). */
export const L = { shin: 35, thigh: 36, torso: 44, upper: 28, fore: 27, neck: 13, heel: 5, toe: 15, head: 9 } as const;
/** How far behind the near arm and leg the far ones are drawn, so both show. */
export const OFFSET: Pt = [-2.5, -2];
/** A 45 lb plate, as drawn. */
export const PLATE_R = 17;
/** The usual frame: the floor and a standing figure, as an SVG viewBox. Every frame has this shape. */
export const VIEW: View = [-2, 0, 204, 154];
/** A taller frame for arms or jumps overhead. */
export const OVERHEAD: View = [-30, -42, 260, 196];
export type View = [number, number, number, number];

const WIDTH = { thigh: 13, shin: 10, torso: 19, upper: 9, fore: 8, foot: 6 } as const;
type Part = keyof typeof WIDTH;

export interface Foot {
  ankle: Pt;
  /** Which way the toes point, in degrees clockwise from straight up: 90 is flat, toes forward. */
  angle?: number;
}

export interface Key {
  hip: Pt;
  /** The torso's lean, in degrees clockwise from straight up (hips to shoulders). */
  torso: number;
  /** The near foot, and the far one if it isn't beside it. */
  feet: [Foot, Foot?];
  /** The near hand and the far one; by default both hold the weight. */
  hands?: [Pt?, Pt?];
  /** How the knees and elbows bend, if not the exercise's usual way. */
  knee?: Bend;
  elbow?: Bend;
  /** Seconds to move into this pose, and to hold it. */
  move: number;
  hold: number;
  /** What to think about on the way into this pose. */
  cue: string;
}

/** Which side of the line from hip to ankle (or shoulder to hand) the knee (or elbow) goes: 1 is the front. */
export type Bend = 1 | -1;

/** A point fixed to the torso: `along` from the shoulder (or hip) toward the feet, `out` to the front. */
export interface OnBody {
  from: 'shoulder' | 'hip';
  along: number;
  out: number;
}

export type GearKind = 'barbell' | 'dumbbells' | 'dumbbell' | 'goblet' | 'handle' | 'bar' | 'kneeband' | 'platform';

export interface Gear {
  kind: GearKind;
  /** A barbell's plate size, if not a 45 lb plate. */
  plate?: number;
  /** Where it's held: in the hands (the default), or fixed to the body, like a bar across the back. */
  at?: OnBody;
}

export type Prop =
  | { kind: 'bench'; x: number; y: number; w: number }
  | { kind: 'box'; x: number; y: number; w: number }
  | { kind: 'pullup'; x: number; y: number }
  | { kind: 'anchor'; x: number; y: number }
  | { kind: 'pulley'; x: number; y: number; post: 'up' | 'down' }
  | { kind: 'seat'; x: number; y: number; w: number }
  | { kind: 'sled'; from: Pt; to: Pt; seat: Pt; back: Pt };

export type Muscle =
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'adductors' | 'chest' | 'shoulders' | 'triceps' | 'biceps'
  | 'upper-back' | 'lats' | 'lower-back' | 'abs' | 'obliques' | 'grip' | 'feet';

export interface Anim {
  keys: Key[];
  gear?: Gear;
  props?: Prop[];
  /** The usual knee and elbow bends (default: knees forward, elbows back). */
  knee?: Bend;
  elbow?: Bend;
  /** The point whose path is drawn dotted: the weight's by default. */
  trace?: 'gear' | 'hip' | 'shoulder' | 'none';
  /** Where the sled, cable or band attaches, for gear that moves with the hands or feet. */
  pulley?: Pt;
  /** The frame, if not VIEW. */
  view?: View;
}

/** The figure at one moment. */
export interface Body {
  hip: Pt;
  shoulder: Pt;
  head: Pt;
  near: Limbs;
  far: Limbs;
  torso: number;
  gear: Pt | null;
  farGear: Pt | null;
}

interface Limbs {
  hip: Pt;
  knee: Pt;
  ankle: Pt;
  heel: Pt;
  toe: Pt;
  shoulder: Pt;
  elbow: Pt;
  hand: Pt;
}

const rad = (d: number) => (d * Math.PI) / 180;
/** The unit vector `deg` degrees clockwise from straight up. */
export const dir = (deg: number): Pt => [Math.sin(rad(deg)), -Math.cos(rad(deg))];
export const add = (p: Pt, v: Pt, k = 1): Pt => [p[0] + v[0] * k, p[1] + v[1] * k];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const lerpPt = (a: Pt, b: Pt, f: number): Pt => [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
const ease = (f: number) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);

/**
 * The front of a body part running from `a` toward `b`, away from the head: a unit vector
 * square to it. Standing, the front of the torso and the thighs is to the right.
 */
export function front(a: Pt, b: Pt): Pt {
  const d = sub(b, a);
  const len = Math.hypot(...d) || 1;
  return [d[1] / len, -d[0] / len];
}

/**
 * The middle joint of a two-part limb reaching from `a` to `b` (a knee or an elbow), on the
 * `bend` side: 1 is the limb's front. A target out of reach leaves the limb straight toward it.
 */
export function joint(a: Pt, b: Pt, l1: number, l2: number, bend: Bend): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.001);
  const base = Math.atan2(dy, dx);
  const t = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const c1: Pt = [a[0] + l1 * Math.cos(base + t), a[1] + l1 * Math.sin(base + t)];
  const c2: Pt = [a[0] + l1 * Math.cos(base - t), a[1] + l1 * Math.sin(base - t)];
  const n = front(a, b);
  const side = (c: Pt) => (c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1];
  return (side(c1) >= side(c2)) === (bend === 1) ? c1 : c2;
}

/** A point fixed to the torso (see OnBody). */
export function onBody(hip: Pt, shoulder: Pt, at: OnBody): Pt {
  const down = sub(hip, shoulder);
  const len = Math.hypot(...down) || 1;
  const unit: Pt = [down[0] / len, down[1] / len];
  return add(add(at.from === 'shoulder' ? shoulder : hip, unit, at.along), front(shoulder, hip), at.out);
}

interface Pose {
  hip: Pt;
  torso: number;
  feet: [Required<Foot>, Required<Foot> | null];
  hands: [Pt | null, Pt | null];
  knee: Bend;
  elbow: Bend;
}

const fullFoot = (f: Foot): Required<Foot> => ({ ankle: f.ankle, angle: f.angle ?? 90 });

/**
 * A key pose with everything it leaves out filled in: the far foot beside the near one, and
 * hands hanging straight down (unless they hold gear fixed to the body), so poses blend smoothly.
 */
function poseOf(anim: Anim, k: Key): Pose {
  const near = fullFoot(k.feet[0]);
  const shoulder = add(k.hip, dir(k.torso), L.torso);
  const hang = anim.gear?.at ? null : add(shoulder, [0, 1], L.upper + L.fore - 1);
  const hand = k.hands?.[0] ?? hang;
  return {
    hip: k.hip,
    torso: k.torso,
    feet: [near, k.feet[1] ? fullFoot(k.feet[1]) : { ankle: add(near.ankle, OFFSET), angle: near.angle }],
    hands: [hand, k.hands?.[1] ?? (hand && add(hand, OFFSET))],
    knee: k.knee ?? anim.knee ?? 1,
    elbow: k.elbow ?? anim.elbow ?? -1,
  };
}

function blend(a: Pose, b: Pose, f: number): Pose {
  const foot = (x: Required<Foot> | null, y: Required<Foot> | null) =>
    x && y ? { ankle: lerpPt(x.ankle, y.ankle, f), angle: lerp(x.angle, y.angle, f) } : (y ?? x);
  const hand = (x: Pt | null, y: Pt | null) => (x && y ? lerpPt(x, y, f) : (y ?? x));
  return {
    hip: lerpPt(a.hip, b.hip, f),
    torso: lerp(a.torso, b.torso, f),
    feet: [foot(a.feet[0], b.feet[0])!, foot(a.feet[1], b.feet[1])],
    hands: [hand(a.hands[0], b.hands[0]), hand(a.hands[1], b.hands[1])],
    knee: b.knee,
    elbow: b.elbow,
  };
}

/** The whole loop's length in seconds. */
export const loopLength = (anim: Anim) => anim.keys.reduce((s, k) => s + k.move + k.hold, 0);

/** Which key pose the loop is moving into (or holding) at time `t`. */
export function keyAt(anim: Anim, t: number): number {
  let left = ((t % loopLength(anim)) + loopLength(anim)) % loopLength(anim);
  for (let i = 0; i < anim.keys.length; i++) {
    left -= anim.keys[i].move + anim.keys[i].hold;
    if (left < 0) return i;
  }
  return anim.keys.length - 1;
}

/** When key pose `i` is reached (the end of the move into it). */
export function keyTime(anim: Anim, i: number): number {
  return anim.keys.slice(0, i).reduce((s, k) => s + k.move + k.hold, 0) + anim.keys[i].move;
}

/** The figure at time `t` into the loop, which runs key 0, 1, ... and back to 0. */
export function bodyAt(anim: Anim, t: number): Body {
  const keys = anim.keys;
  const i = keyAt(anim, t);
  const into = ((t % loopLength(anim)) + loopLength(anim)) % loopLength(anim) - (keyTime(anim, i) - keys[i].move);
  const from = poseOf(anim, keys[(i - 1 + keys.length) % keys.length]);
  const to = poseOf(anim, keys[i]);
  const f = keys[i].move ? ease(Math.min(Math.max(into / keys[i].move, 0), 1)) : 1;
  return build(anim, blend(from, to, f));
}

/** The figure in key pose `i`. */
export const bodyAtKey = (anim: Anim, i: number): Body => build(anim, poseOf(anim, anim.keys[i]));

function build(anim: Anim, p: Pose): Body {
  const shoulder = add(p.hip, dir(p.torso), L.torso);
  const head = add(shoulder, dir(p.torso), L.neck);
  const gear = anim.gear?.at ? onBody(p.hip, shoulder, anim.gear.at) : null;
  const nearFoot = p.feet[0];
  const farFoot = p.feet[1] ?? { ankle: add(nearFoot.ankle, OFFSET), angle: nearFoot.angle };
  // Hands hang straight down unless they're placed or holding something.
  const nearHand = p.hands[0] ?? gear ?? add(shoulder, [0, 1], L.upper + L.fore - 1);
  const farHand = p.hands[1] ?? add(nearHand, OFFSET);
  const limbs = (hip: Pt, sh: Pt, foot: Required<Foot>, hand: Pt): Limbs => {
    const toes = dir(foot.angle);
    return {
      hip,
      knee: joint(hip, foot.ankle, L.thigh, L.shin, p.knee),
      ankle: foot.ankle,
      heel: add(foot.ankle, toes, -L.heel),
      toe: add(foot.ankle, toes, L.toe),
      shoulder: sh,
      elbow: joint(sh, hand, L.upper, L.fore, p.elbow),
      hand,
    };
  };
  const near = limbs(p.hip, shoulder, nearFoot, nearHand);
  const far = limbs(add(p.hip, OFFSET), add(shoulder, OFFSET), farFoot, farHand);
  const kind = anim.gear?.kind;
  const held = !kind || kind === 'kneeband' ? null : kind === 'platform' ? near.ankle : (gear ?? nearHand);
  return { hip: p.hip, shoulder, head, near, far, torso: p.torso, gear: held, farGear: held && anim.gear?.kind === 'dumbbells' ? farHand : null };
}

// Drawing.

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
const pts = (...ps: Pt[]) => ps.map((p) => `${n1(p[0])},${n1(p[1])}`).join(' ');
const line = (a: Pt, b: Pt, w: number, cls: string) =>
  `<line class="${cls}" x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(b[0])}" y2="${n1(b[1])}" stroke-width="${w}"/>`;
const circle = (c: Pt, r: number, cls: string) => `<circle class="${cls}" cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(r)}"/>`;

function limbParts(l: Limbs): [Part, Pt, Pt][] {
  return [
    ['thigh', l.hip, l.knee],
    ['shin', l.knee, l.ankle],
    ['foot', l.heel, l.toe],
    ['upper', l.shoulder, l.elbow],
    ['fore', l.elbow, l.hand],
  ];
}

/** Part of a body part's front or back half, from fraction t0 to t1 along it. */
function half(a: Pt, b: Pt, w: number, side: 1 | -1 | 0, t0: number, t1: number, cls: string): string {
  const n = front(a, b);
  const off = (side * w) / 4;
  const p = add(lerpPt(a, b, t0), n, off);
  const q = add(lerpPt(a, b, t1), n, off);
  return line(p, q, side ? w / 2 : w * 0.6, cls);
}

/** The red shapes for the worked muscles on one group of body parts. */
function muscleShapes(b: Body, l: Limbs, muscles: Muscle[], cls: string, group: 'legs' | 'torso' | 'arms'): string {
  const out: string[] = [];
  const has = (m: Muscle) => muscles.includes(m);
  const W = WIDTH;
  if (group === 'legs') {
    if (has('glutes')) out.push(circle(add(l.hip, front(b.shoulder, b.hip), -4.5), 7, cls));
    if (has('quads')) out.push(half(l.hip, l.knee, W.thigh, 1, 0.2, 0.85, cls));
    if (has('hamstrings')) out.push(half(l.hip, l.knee, W.thigh, -1, 0.25, 0.85, cls));
    if (has('adductors')) out.push(half(l.hip, l.knee, W.thigh, 0, 0.25, 0.75, cls));
    if (has('calves')) out.push(half(l.knee, l.ankle, W.shin, -1, 0.15, 0.6, cls));
    if (has('feet')) out.push(half(l.heel, l.toe, W.foot, 0, 0.25, 0.75, cls));
  } else if (group === 'arms') {
    if (has('shoulders')) out.push(circle(l.shoulder, 6, cls));
    if (has('triceps')) out.push(half(l.shoulder, l.elbow, W.upper, -1, 0.25, 0.85, cls));
    if (has('biceps')) out.push(half(l.shoulder, l.elbow, W.upper, 1, 0.25, 0.85, cls));
    if (has('grip')) out.push(half(l.elbow, l.hand, W.fore, 0, 0.2, 0.8, cls));
  } else {
    const [s, h] = [b.shoulder, b.hip];
    if (has('chest')) out.push(half(s, h, W.torso, 1, 0.12, 0.45, cls));
    if (has('abs')) out.push(half(s, h, W.torso, 1, 0.5, 0.88, cls));
    if (has('obliques')) out.push(half(s, h, W.torso, 0, 0.45, 0.85, cls));
    if (has('upper-back') || has('lats')) out.push(half(s, h, W.torso, -1, has('lats') ? 0.2 : 0.1, has('lats') ? 0.62 : 0.45, cls));
    if (has('lower-back')) out.push(half(s, h, W.torso, -1, 0.55, 0.9, cls));
  }
  return out.join('');
}

function propSvg(p: Prop): string {
  switch (p.kind) {
    case 'bench':
      return `<rect class="f-prop" x="${p.x}" y="${p.y}" width="${p.w}" height="7" rx="2.5"/>` +
        line([p.x + 6, p.y + 6], [p.x + 6, FLOOR], 3, 'f-prop-line') + line([p.x + p.w - 6, p.y + 6], [p.x + p.w - 6, FLOOR], 3, 'f-prop-line');
    case 'box':
      return `<rect class="f-prop" x="${p.x}" y="${p.y}" width="${p.w}" height="${FLOOR - p.y}" rx="2"/>`;
    case 'pullup':
      return line([p.x, p.y - 80], [p.x, p.y], 3, 'f-prop-line') + circle([p.x, p.y], 3.5, 'f-gear');
    case 'anchor':
      return line([p.x, FLOOR], [p.x, p.y - 12], 4, 'f-prop-line') + circle([p.x, p.y], 3, 'f-gear');
    case 'pulley':
      return line([p.x, p.post === 'up' ? 0 : FLOOR], [p.x, p.y], 4, 'f-prop-line') + circle([p.x, p.y], 4, 'f-gear');
    case 'seat':
      return `<rect class="f-prop" x="${p.x}" y="${p.y}" width="${p.w}" height="7" rx="2.5"/>` +
        line([p.x + p.w / 2, p.y + 6], [p.x + p.w / 2, FLOOR], 4, 'f-prop-line');
    case 'sled':
      return line(p.from, p.to, 4, 'f-prop-line') + line(p.seat, p.back, 8, 'f-prop-pad');
  }
}

function gearSvg(anim: Anim, b: Body, at: Pt, far: boolean): string {
  const kind = anim.gear!.kind;
  const cls = far ? 'f-gear far' : 'f-gear';
  switch (kind) {
    case 'barbell':
      return circle(at, anim.gear!.plate ?? PLATE_R, 'f-plate') + circle(at, 2.8, 'f-gear');
    case 'dumbbells':
    case 'dumbbell':
      return circle(at, 6.5, far ? 'f-plate far' : 'f-plate') + circle(at, 2, cls);
    case 'goblet': {
      const d = dir(b.torso);
      return line(add(at, d, -9), add(at, d, 9), 3, 'f-gear-line') +
        circle(add(at, d, 9), 6, 'f-plate') + circle(add(at, d, -9), 6, 'f-plate');
    }
    case 'handle':
      return (anim.pulley ? line(anim.pulley, at, 1.5, 'f-cable') : '') + `<rect class="f-gear" x="${n1(at[0] - 2)}" y="${n1(at[1] - 6)}" width="4" height="12" rx="2"/>`;
    case 'bar':
      return (anim.pulley ? line(anim.pulley, at, 1.5, 'f-cable') : '') + circle(at, 3.5, 'f-gear');
    case 'kneeband':
      return '';
    case 'platform': {
      // A plate against the soles, square to the push.
      const toes = sub(b.near.toe, b.near.heel);
      const len = Math.hypot(...toes);
      const u: Pt = [toes[0] / len, toes[1] / len];
      const sole: Pt = [-u[1] * 5, u[0] * 5];
      return line(add(add(b.near.heel, u, -8), sole), add(add(b.near.toe, u, 6), sole), 5, 'f-gear-line');
    }
  }
}

/** The path the traced point follows over one loop. */
export function tracePath(anim: Anim, steps = 60): Pt[] {
  const which = anim.trace ?? (anim.gear && !['kneeband', 'platform'].includes(anim.gear.kind) ? 'gear' : 'none');
  if (which === 'none') return [];
  const total = loopLength(anim);
  return Array.from({ length: steps }, (_, i) => {
    const b = bodyAt(anim, (i / (steps - 1)) * total);
    return which === 'gear' ? b.gear! : which === 'hip' ? b.hip : b.shoulder;
  });
}

export interface DrawOptions {
  muscles?: { primary: Muscle[]; secondary?: Muscle[] };
  /** Show the faint starting position and the dotted path (the full drawing; thumbnails leave them out). */
  guides?: boolean;
  path?: Pt[];
}

/** The figure's drawing, as SVG elements in a 200 by 160 space with the floor at FLOOR. */
export function figureSvg(anim: Anim, b: Body, opts: DrawOptions = {}): string {
  const primary = opts.muscles?.primary ?? [];
  const secondary = opts.muscles?.secondary ?? [];
  const out: string[] = [line([-40, FLOOR + 1.5], [240, FLOOR + 1.5], 3, 'f-floor')];
  out.push(...(anim.props ?? []).map(propSvg));
  if (opts.guides) {
    const g = bodyAtKey(anim, 0);
    out.push(`<g class="f-ghost">${[...limbParts(g.near), ['torso', g.hip, g.shoulder] as [Part, Pt, Pt]].map(([n, a, c]) => line(a, c, WIDTH[n], 'f-ghost-part')).join('')}${circle(g.head, L.head, 'f-ghost-part')}</g>`);
    if (opts.path?.length) out.push(`<polyline class="f-path" points="${pts(...opts.path)}"/>`);
  }
  // Far side first, then the torso and head, then the near side on top.
  const work = (l: Limbs, group: 'legs' | 'torso' | 'arms', far = '') =>
    muscleShapes(b, l, secondary, `f-work2${far}`, group) + muscleShapes(b, l, primary, `f-work${far}`, group);
  const parts = (l: Limbs, which: Part[], cls: string) => limbParts(l).filter(([n]) => which.includes(n)).map(([n, a, c]) => line(a, c, WIDTH[n], cls)).join('');
  out.push(parts(b.far, ['thigh', 'shin', 'foot', 'upper', 'fore'], 'f-far'), work(b.far, 'legs', ' far'), work(b.far, 'arms', ' far'));
  if (b.farGear) out.push(gearSvg(anim, b, b.farGear, true));
  if (anim.gear?.kind === 'kneeband') out.push(line(lerpPt(b.far.hip, b.far.knee, 0.85), lerpPt(b.near.hip, b.near.knee, 0.85), 3, 'f-band'));
  out.push(line(b.hip, b.shoulder, WIDTH.torso, 'f-body'), circle(b.head, L.head, 'f-body'), work(b.near, 'torso'));
  out.push(parts(b.near, ['thigh', 'shin', 'foot'], 'f-body'), work(b.near, 'legs'));
  out.push(parts(b.near, ['upper', 'fore'], 'f-body'), work(b.near, 'arms'));
  if (b.gear) out.push(gearSvg(anim, b, b.gear, false));
  return out.join('');
}
