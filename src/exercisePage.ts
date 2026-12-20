// An exercise's page: its animation (playing on a loop, or stepped through its key poses
// with Back and Next), the cue for each position, the muscles it works, how to do it, what
// to watch for, and what can stand in for it.
import { EQUIPMENT, MUSCLES, exerciseById, type Exercise } from './exercises';
import { exerciseSvg, keyEnd, keyIndex, keySvg, loopOf } from './art';
import { everyFrame, reducedMotion } from './motion';
import { NEXT_ICON, PAUSE_ICON, PLAY_ICON, PREV_ICON } from './icons';
import { CHEVRON, esc } from './html';
import { exerciseHistoryHtml } from './history';

export type Speed = 'normal' | 'slow';
const SPEED_KEY = 'strength:speed';
const RATE: Record<Speed, number> = { normal: 1, slow: 0.4 };
/** With reduced motion, how long each key pose shows while playing, in seconds. */
const STILL = 2.5;

export function getSpeed(): Speed {
  try {
    return localStorage.getItem(SPEED_KEY) === 'slow' ? 'slow' : 'normal';
  } catch {
    return 'normal';
  }
}

function setSpeed(speed: Speed): void {
  try {
    localStorage.setItem(SPEED_KEY, speed);
  } catch {
    // Private browsing: the choice lasts until the page closes.
  }
}

const list = (items: string[]) => items.map((m) => esc(MUSCLES[m as keyof typeof MUSCLES] ?? m)).join(', ');

const LOAD_NOTE = { weight: 'Weighted', reps: 'Bodyweight reps', time: 'Held for time' } as const;

function facts(ex: Exercise): string {
  const bits = [LOAD_NOTE[ex.load], ...(ex.perSide ? ['One side at a time'] : [])];
  return `<p class="facts">${bits.map((b) => `<span>${b}</span>`).join('')}</p>`;
}

function pageHtml(ex: Exercise, back: { href: string; label: string }): string {
  const n = ex.anim.keys.length;
  const gear = ex.equipment.length ? ex.equipment.map((e) => `<li>${EQUIPMENT[e]}</li>`).join('') : '<li>Nothing but some floor space</li>';
  return `<header class="topbar"><a class="back" href="${back.href}">${CHEVRON}<span>${esc(back.label)}</span></a></header>
<main class="page exercise">
  <h1>${esc(ex.name)}</h1>
  ${ex.aka ? `<p class="aka">Also called ${ex.aka.map(esc).join(', ')}</p>` : ''}
  <p class="summary">${esc(ex.summary)}</p>
  ${facts(ex)}
  <div class="art" data-art></div>
  <div class="mode" role="group" aria-label="Speed">
    <button type="button" data-speed="normal">Normal speed</button>
    <button type="button" data-speed="slow">Slow</button>
  </div>
  <div class="controls">
    <button type="button" data-back aria-label="Back">${PREV_ICON}</button>
    <button type="button" data-play></button>
    <button type="button" data-next class="primary" aria-label="Next">${NEXT_ICON}</button>
  </div>
  <p class="step-count" data-count>Position 1 of ${n}</p>
  <p class="caption" data-caption aria-live="polite"></p>
  <ul class="muscles">
    <li><span class="swatch work" aria-hidden="true"></span>Working: ${list(ex.primary)}</li>
    ${ex.secondary.length ? `<li><span class="swatch work2" aria-hidden="true"></span>Helping: ${list(ex.secondary)}</li>` : ''}
  </ul>
  ${exerciseHistoryHtml(ex.id)}
  <section><h2>How to do it</h2><ol class="how">${ex.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>
  <section><h2>Watch for</h2><ul class="how">${ex.mistakes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>
  <section><h2>Instead, you can do</h2><ul class="alt-list">${ex.alternatives
    .map((a) => {
      const alt = exerciseById(a.id)!;
      return `<li><a class="ex-card" href="#/x/${alt.id}">${keySvg(alt, alt.thumb ?? 0, false, '')}<span class="ex-card-text"><span class="ex-card-name">${esc(alt.name)}</span><span class="ex-card-summary">${esc(a.why)}</span></span></a></li>`;
    })
    .join('')}</ul></section>
  <section><h2>You’ll need</h2><ul class="how">${gear}</ul></section>
</main>`;
}

/**
 * Plays the exercise on a loop, or steps between its key poses. Back and Next pause and
 * move (backward or forward in time) to the previous or next key pose. With reduced motion
 * nothing moves smoothly: the poses change in place, a few seconds apart while playing.
 */
export class ExercisePage {
  private t = 0;
  private key = -1;
  private playing = false;
  private stop: () => void = () => {};
  private speed: Speed = getSpeed();
  private readonly q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;

  constructor(
    private readonly root: HTMLElement,
    private readonly ex: Exercise,
    back: { href: string; label: string } = { href: '#/', label: 'All exercises' },
  ) {
    root.innerHTML = pageHtml(ex, back);
    this.q('[data-back]').addEventListener('click', () => this.go(-1));
    this.q('[data-next]').addEventListener('click', () => this.go(1));
    this.q('[data-play]').addEventListener('click', () => (this.playing ? this.pause() : this.play()));
    root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => b.addEventListener('click', () => this.setSpeed(b.dataset.speed as Speed)));
    this.showSpeed();
    this.draw(keyEnd(ex.anim, 0));
    if (reducedMotion()) this.setPlayButton();
    else this.play();
  }

  private get keys() {
    return this.ex.anim.keys;
  }

  private draw(t: number): void {
    const total = loopOf(this.ex.anim);
    this.t = t >= 0 && t <= total ? t : ((t % total) + total) % total;
    this.q('[data-art]').innerHTML = exerciseSvg(this.ex, this.t, true);
    const key = keyIndex(this.ex.anim, this.t);
    if (key !== this.key) {
      this.key = key;
      this.q('[data-count]').textContent = `Position ${key + 1} of ${this.keys.length}`;
      this.q('[data-caption]').textContent = this.keys[key].cue;
    }
  }

  private setPlayButton(): void {
    const b = this.q('[data-play]');
    b.innerHTML = this.playing ? PAUSE_ICON : PLAY_ICON;
    b.setAttribute('aria-label', this.playing ? 'Pause' : 'Play');
  }

  play(): void {
    this.stop();
    this.playing = true;
    this.setPlayButton();
    if (reducedMotion()) {
      const id = setInterval(() => this.draw(keyEnd(this.ex.anim, (this.key + 1) % this.keys.length)), (STILL / RATE[this.speed]) * 1000);
      this.stop = () => clearInterval(id);
      return;
    }
    this.stop = everyFrame((dt) => {
      this.draw(this.t + dt * RATE[this.speed]);
      return true;
    });
  }

  pause(): void {
    this.stop();
    this.playing = false;
    this.setPlayButton();
  }

  /** Pauses and moves to the next (1) or previous (-1) key pose. */
  go(step: 1 | -1): void {
    this.pause();
    const a = this.ex.anim;
    const n = this.keys.length;
    const total = loopOf(a);
    // The last pose reached: the one held now, or the one being left.
    const i = keyIndex(a, this.t);
    const reached = this.t >= keyEnd(a, i) - 1e-6 ? i : i - 1;
    const reachedAt = reached < 0 ? keyEnd(a, n - 1) - total : keyEnd(a, reached);
    // Back from partway along returns to that pose; from the pose itself, to the one before.
    const target = step === 1 ? reached + 1 : this.t > reachedAt + 1e-6 ? reached : reached - 1;
    const end = keyEnd(a, ((target % n) + n) % n);
    if (reducedMotion()) return this.draw(end);
    let to = end;
    if (step === 1 && to < this.t) to += total;
    if (step === -1 && to > this.t) to -= total;
    let now = this.t;
    this.stop = everyFrame((dt) => {
      now += dt * RATE[this.speed] * step * 1.5;
      const done = step === 1 ? now >= to : now <= to;
      this.draw(done ? to : now);
      return !done;
    });
  }

  private showSpeed(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.speed === this.speed)));
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
    setSpeed(speed);
    this.showSpeed();
    if (this.playing) this.play();
  }

  destroy(): void {
    this.stop();
  }
}
