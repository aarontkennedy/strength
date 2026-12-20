// The workout in progress: each exercise with its target, weight and reps to set, a button per
// set to tap when it's done, and how it felt. Tapping a set starts the rest timer. Finishing
// works out next time's weights, ticks the workout off, and goes back to the Workout tab.
// An exercise with no weight (or reps) saved yet has a short test to find where to start.
import { exerciseById, type Exercise } from './exercises';
import { minutesOf, planById, sessionsOf, type Plan, type Session } from './plans';
import {
  RATINGS,
  findLevel,
  fmtWeight,
  grain,
  loadOf,
  progress,
  resolve,
  startWeight,
  testCaution,
  type Rating,
  type Resolved,
  type Unit,
} from './progress';
import { load, save, type Data, type Done, type Entry } from './store';
import { pair, setSpotter, spotterHtml, swapNote, target, thumb } from './planPages';
import { esc } from './html';

/** Where the weight starts when you first tap − or +: an empty bar, or light dumbbells. */
const first = (ex: Exercise, unit: Unit) => (ex.equipment.includes('barbell') ? (unit === 'lb' ? 45 : 20) : grain(ex, unit) * 2);

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const restWords = (s: number) => (s < 60 ? `${s} s` : s % 60 ? `${clock(s)} min` : `${s / 60} min`);

/** The rest timer outlives the page, so leaving to look at an exercise doesn't lose it. */
let restEnd = 0;

export class WorkoutPage {
  private timer: ReturnType<typeof setInterval> | undefined;
  private discarding = false;
  /** Each test in progress: the weight and reps entered so far, and what it found. */
  private readonly tests: Record<number, { weight?: number; reps: number; found?: string; open?: boolean }> = {};
  private readonly plan: Plan;
  private readonly session: Session;

  constructor(
    private readonly root: HTMLElement,
    private readonly done: () => void,
  ) {
    const d = load();
    this.plan = planById(d.program!.plan)!;
    this.session = sessionsOf(this.plan)[d.current!.session];
    root.addEventListener('click', this.onClick);
    root.addEventListener('change', this.onChange);
    this.render(d);
  }

  private render(d: Data): void {
    this.root.querySelector('main')!.innerHTML = this.html(d);
    d.current!.entries.forEach((_, i) => this.refresh(i, d));
    if (restEnd > Date.now()) this.runRest();
  }

  /** The test to offer: a weight to start at, a level (or reps) to start at, or none. */
  private testKind(i: number, d: Data): 'weight' | 'level' | null {
    const r = this.resolved(i, d);
    const [lo, hi] = this.session.workout.slots[i].range;
    if (r.load === 'weight') return d.lifts[r.ex.id]?.weight === undefined ? 'weight' : null;
    if (r.load === 'reps' && lo < hi && !d.lifts[r.ex.id]) return 'level';
    return null;
  }

  private testHtml(i: number, d: Data, ex: Exercise): string {
    const kind = this.testKind(i, d);
    if (!kind && !this.tests[i]?.found) return '';
    const lo = this.session.workout.slots[i].range[0];
    const steps =
      kind === 'level'
        ? `<p>Do one set of as many good reps of ${esc(ex.name.toLowerCase())} as you can, stopping when you have about 2 left in you. Then enter how many you did.</p>`
        : `<ol class="how">
  <li>Warm up: 8 easy reps with a light weight, like an empty bar or light dumbbells.</li>
  <li>Rest a minute. Choose a weight you think you could lift about ${lo + 2} times, and do as many good reps as you can. Stop when you have about 2 left in you.</li>
  <li>Enter the weight and the reps you did.</li>
</ol>
<div class="field"><span class="field-label" id="tw${i}">Test weight (${d.unit}${pair(ex) ? ' each' : ''})</span>
<div class="stepper"><button type="button" data-tw="-1" aria-label="Less test weight">−</button><input type="text" inputmode="decimal" data-test-weight aria-labelledby="tw${i}" placeholder="?"><button type="button" data-tw="1" aria-label="More test weight">+</button></div></div>`;
    const title = kind === 'level' ? 'Find your level' : 'Find your starting weight';
    return `<button type="button" class="btn secondary wide" data-test-open aria-expanded="false">${title}</button>
<div class="test" data-test hidden>
  <h3>${title}</h3>
  ${steps}
  <div class="field"><span class="field-label" id="tr${i}">Reps you did</span>
  <div class="stepper"><button type="button" data-tr="-1" aria-label="Fewer test reps">−</button><span class="stepper-value" data-test-reps aria-labelledby="tr${i}"></span><button type="button" data-tr="1" aria-label="More test reps">+</button></div></div>
  <button type="button" class="btn wide" data-test-go>${kind === 'level' ? 'Find my level' : 'Work out my weight'}</button>
</div>
<p class="found" data-found aria-live="polite"></p>`;
  }

  private html(d: Data): string {
    const phase = this.plan.phases[this.session.phase];
    const slots = this.session.workout.slots
      .map((slot, i) => {
        const e = d.current!.entries[i];
        const r = this.resolved(i, d);
        const ex = r.ex;
        const word = r.load === 'time' ? 'Seconds' : 'Reps';
        const notes = [swapNote(r), slot.note ?? ''].filter(Boolean);
        const weight =
          r.load === 'weight'
            ? `<div class="field"><span class="field-label" id="w${i}">Weight (${d.unit}${pair(ex) ? ' each' : ''})</span>
  <div class="stepper"><button type="button" data-w="-1" aria-label="Less weight">−</button><input type="text" inputmode="decimal" data-weight aria-labelledby="w${i}" value="${e.weight ?? ''}" placeholder="?"><button type="button" data-w="1" aria-label="More weight">+</button></div></div>
  <p class="hint" data-hint>No weight yet. Find your starting weight below, or choose one you could lift about 3 more times than the top of the range. Your ratings adjust it from there.</p>`
            : '';
        return `<li class="slot" data-slot="${i}">
  <a class="slot-head" href="#/x/${ex.id}">${thumb(ex)}<span class="ex-card-text"><span class="ex-card-name">${esc(ex.name)}</span><span class="ex-card-summary">${esc(target(slot, r, undefined, d))} · rest ${restWords(slot.rest)}</span></span></a>
  ${notes.map((n) => `<p class="slot-note">${esc(n)}</p>`).join('')}
  ${weight}
  ${this.testHtml(i, d, ex)}
  <div class="field"><span class="field-label" id="c${i}">${word}</span>
  <div class="stepper"><button type="button" data-c="-1" aria-label="Fewer ${word.toLowerCase()}">−</button><span class="stepper-value" data-count aria-labelledby="c${i}">${e.count}</span><button type="button" data-c="1" aria-label="More ${word.toLowerCase()}">+</button></div></div>
  <div class="sets" role="group" aria-label="Sets: tap each one when it’s done">${e.sets.map((_, j) => `<button type="button" data-set="${j}"></button>`).join('')}</div>
  <div class="rate" data-rate-group hidden><p class="field-label" id="r${i}">How did it feel?</p>
  <div class="rate-buttons" role="group" aria-labelledby="r${i}">${RATINGS.map((x) => `<button type="button" data-rate="${x.id}" aria-pressed="false">${x.label}</button>`).join('')}</div></div>
</li>`;
      })
      .join('');
    return `<p class="card-note">Week ${this.session.week + 1} · ${esc(phase.name)} · about ${minutesOf(this.session.workout)} min</p>
<h1>${esc(this.session.workout.name)}</h1>
${phase.note ? `<p class="summary">${esc(phase.note)}</p>` : ''}
${spotterHtml(d, this.session.workout.slots)}
<ol class="slots">${slots}</ol>
<div class="finish">
  <button type="button" class="btn wide" data-finish>Finish workout</button>
  <button type="button" class="btn secondary wide" data-discard>Discard this workout</button>
</div>
<div class="rest" data-rest hidden>
  <span class="rest-time" data-rest-time></span>
  <button type="button" data-rest-add>+30 s</button>
  <button type="button" data-rest-skip>Skip</button>
</div>`;
  }

  /** The exercise as it was when the workout started, whatever has changed since. */
  private resolved(i: number, d: Data): Resolved {
    const slot = this.session.workout.slots[i];
    const r = resolve(slot, d.missing, d.rungs, d.spotter);
    const ex = exerciseById(d.current!.entries[i].ex)!;
    return ex === r.ex ? r : { ex, load: loadOf(slot, ex) };
  }

  private refresh(i: number, d: Data): void {
    const li = this.root.querySelector<HTMLElement>(`[data-slot="${i}"]`)!;
    const e = d.current!.entries[i];
    li.querySelector('[data-count]')!.textContent = String(e.count);
    const input = li.querySelector<HTMLInputElement>('[data-weight]');
    if (input) {
      if (document.activeElement !== input) input.value = e.weight === undefined ? '' : String(e.weight);
      li.querySelector<HTMLElement>('[data-hint]')!.hidden = e.weight !== undefined;
    }
    const word = this.resolved(i, d).load === 'time' ? 'seconds' : 'reps';
    li.querySelectorAll<HTMLButtonElement>('[data-set]').forEach((b, j) => {
      const n = e.sets[j];
      b.setAttribute('aria-pressed', String(n !== null));
      b.textContent = n === null ? `Set ${j + 1}` : `✓ ${n}`;
      b.setAttribute('aria-label', n === null ? `Set ${j + 1}` : `Set ${j + 1} done: ${n} ${word}`);
    });
    const all = e.sets.every((n) => n !== null);
    li.querySelector<HTMLElement>('[data-rate-group]')!.hidden = !all;
    li.classList.toggle('done', all && !!e.rating);
    li.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rate === e.rating)));
    const open = li.querySelector<HTMLElement>('[data-test-open]');
    if (open) {
      const t = (this.tests[i] ??= { reps: this.session.workout.slots[i].range[0] + 2 });
      const kind = this.testKind(i, d);
      open.hidden = !kind || !!t.open;
      open.setAttribute('aria-expanded', String(!!t.open));
      li.querySelector<HTMLElement>('[data-test]')!.hidden = !kind || !t.open;
      li.querySelector('[data-test-reps]')!.textContent = String(t.reps);
      const tw = li.querySelector<HTMLInputElement>('[data-test-weight]');
      if (tw && document.activeElement !== tw) tw.value = t.weight === undefined ? '' : String(t.weight);
      li.querySelector('[data-found]')!.textContent = t.found ?? '';
    }
  }

  /** Works out where to start from the test set, and sets it for this workout and the ones after. */
  private runTest(i: number): void {
    const d = load();
    const t = this.tests[i];
    const e = d.current!.entries[i];
    const slot = this.session.workout.slots[i];
    const ex = exerciseById(e.ex)!;
    if (this.testKind(i, d) === 'weight') {
      if (t.weight === undefined) {
        t.found = 'Enter the weight you used for the test set.';
        return this.refresh(i, d);
      }
      const w = startWeight(ex, d.unit, t.weight, t.reps, slot.range);
      e.weight = w;
      e.count = slot.range[0];
      d.lifts[ex.id] = { ...d.lifts[ex.id], weight: w, count: slot.range[0] };
      t.found = `Start at ${fmtWeight(w, d.unit)}${pair(ex) ? ' each' : ''}. Rest 2 to 3 minutes, then do your sets. ${testCaution(t.reps)}`.trim();
      t.open = false;
      save(d);
      return this.refresh(i, d);
    }
    const level = findLevel(ex, t.reps, slot.range);
    t.open = false;
    t.found = level.rung ? `${level.note} Rest a couple of minutes, then find your level with it.` : level.note;
    if (level.rung) {
      if (level.rung === slot.ex) delete d.rungs[slot.ex];
      else d.rungs[slot.ex] = level.rung;
      e.ex = level.rung;
      e.count = level.count;
      t.reps = slot.range[0] + 2;
      save(d);
      return this.render(d);
    }
    e.count = level.count;
    d.lifts[ex.id] = { ...d.lifts[ex.id], count: level.count };
    save(d);
    this.refresh(i, d);
  }

  private update(i: number, change: (e: Entry, d: Data) => void): void {
    const d = load();
    change(d.current!.entries[i], d);
    save(d);
    this.refresh(i, d);
  }

  private readonly onClick = (ev: Event): void => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    const li = b.closest<HTMLElement>('[data-slot]');
    const i = Number(li?.dataset.slot);
    if (b.hasAttribute('data-test-open')) {
      this.tests[i].open = true;
      this.refresh(i, load());
      this.root.querySelector<HTMLElement>(`[data-slot="${i}"] [data-test] h3`)!.scrollIntoView?.({ block: 'nearest' });
    } else if (b.dataset.tw) {
      const t = this.tests[i];
      const d = load();
      const ex = exerciseById(d.current!.entries[i].ex)!;
      t.weight = t.weight === undefined ? first(ex, d.unit) : Math.max(0, t.weight + Number(b.dataset.tw) * grain(ex, d.unit));
      this.refresh(i, d);
    } else if (b.dataset.tr) {
      this.tests[i].reps = Math.max(1, this.tests[i].reps + Number(b.dataset.tr));
      this.refresh(i, load());
    } else if (b.hasAttribute('data-test-go')) {
      this.runTest(i);
    } else if (b.dataset.w) {
      this.update(i, (e, d) => {
        const ex = exerciseById(e.ex)!;
        e.weight = e.weight === undefined ? first(ex, d.unit) : Math.max(0, e.weight + Number(b.dataset.w) * grain(ex, d.unit));
      });
    } else if (b.dataset.c) {
      const time = this.resolved(i, load()).load === 'time';
      this.update(i, (e) => (e.count = Math.max(1, e.count + Number(b.dataset.c) * (time ? 5 : 1))));
    } else if (b.dataset.set) {
      const j = Number(b.dataset.set);
      let started = false;
      this.update(i, (e) => {
        started = e.sets[j] === null;
        e.sets[j] = started ? e.count : null;
        if (!started) e.rating = undefined;
      });
      if (started) this.startRest(this.session.workout.slots[i].rest);
    } else if (b.dataset.rate) {
      this.update(i, (e) => (e.rating = b.dataset.rate as Rating));
    } else if (b.hasAttribute('data-rest-add')) {
      restEnd = Math.max(restEnd, Date.now()) + 30_000;
      this.runRest();
    } else if (b.hasAttribute('data-rest-skip')) {
      this.stopRest();
    } else if (b.hasAttribute('data-finish')) {
      this.finish();
    } else if (b.hasAttribute('data-discard')) {
      if (!this.discarding) {
        this.discarding = true;
        b.textContent = 'Tap again to discard';
        return;
      }
      const d = load();
      d.current = null;
      save(d);
      this.stopRest();
      this.done();
    }
  };

  private readonly onChange = (ev: Event): void => {
    const input = ev.target as HTMLInputElement;
    const n = parseFloat(input.value.replace(',', '.'));
    const value = Number.isFinite(n) && n >= 0 ? n : undefined;
    const i = Number(input.closest<HTMLElement>('[data-slot]')?.dataset.slot);
    if (input.matches('[data-spotter]')) {
      const before = load().current!.entries.map((e) => e.ex);
      setSpotter(input.checked);
      const d = load();
      d.current!.entries.forEach((e, j) => e.ex !== before[j] && delete this.tests[j]);
      this.render(d);
      this.root.querySelector<HTMLElement>('[data-spotter]')!.focus();
    } else if (input.matches('[data-weight]')) this.update(i, (e) => (e.weight = value));
    else if (input.matches('[data-test-weight]')) this.tests[i].weight = value;
  };

  private startRest(seconds: number): void {
    restEnd = Date.now() + seconds * 1000;
    this.runRest();
  }

  private runRest(): void {
    clearInterval(this.timer);
    const bar = this.root.querySelector<HTMLElement>('[data-rest]')!;
    const text = this.root.querySelector<HTMLElement>('[data-rest-time]')!;
    bar.hidden = false;
    const tick = () => {
      const left = Math.ceil((restEnd - Date.now()) / 1000);
      if (left > 0) {
        bar.classList.remove('over');
        text.textContent = `Rest ${clock(left)}`;
        return;
      }
      clearInterval(this.timer);
      bar.classList.add('over');
      text.textContent = 'Rest over: next set';
      try {
        navigator.vibrate?.(300);
      } catch {
        // Not every phone can vibrate.
      }
    };
    tick();
    this.timer = setInterval(tick, 250);
  }

  private stopRest(): void {
    clearInterval(this.timer);
    restEnd = 0;
    this.root.querySelector<HTMLElement>('[data-rest]')!.hidden = true;
  }

  /** Works out next time for every exercise with a set done, saves the workout, and ticks it off. */
  private finish(): void {
    const d = load();
    const phase = this.plan.phases[this.session.phase];
    const changes: string[] = [];
    const entries: Done['entries'] = [];
    d.current!.entries.forEach((e, i) => {
      const sets = e.sets.filter((n): n is number => n !== null);
      if (!sets.length) return;
      const slot = this.session.workout.slots[i];
      const r = this.resolved(i, d);
      const out = progress(r.ex, d.lifts[r.ex.id] ?? {}, { load: r.load, range: slot.range, sets, weight: e.weight, rating: e.rating, hold: phase.hold }, d.unit);
      d.lifts[r.ex.id] = out.lift;
      if (out.rung && r.ex.id === (d.rungs[slot.ex] ?? slot.ex)) {
        if (out.rung === slot.ex) delete d.rungs[slot.ex];
        else d.rungs[slot.ex] = out.rung;
      }
      changes.push(`${r.ex.name}: ${out.note}`);
      entries.push({
        ex: r.ex.id,
        ...(r.load === 'weight' && e.weight !== undefined ? { weight: e.weight } : {}),
        ...(r.load === 'time' ? { secs: true } : {}),
        sets,
        rating: e.rating,
      });
    });
    d.history.unshift({ date: d.current!.date, plan: this.plan.id, session: this.session.index, title: this.session.workout.name, unit: d.unit, changes, entries });
    if (!d.program!.done.includes(this.session.index)) d.program!.done = [...d.program!.done, this.session.index].sort((a, b) => a - b);
    d.current = null;
    save(d);
    this.stopRest();
    this.done();
  }

  destroy(): void {
    clearInterval(this.timer);
    this.root.removeEventListener('click', this.onClick);
    this.root.removeEventListener('change', this.onChange);
  }
}

