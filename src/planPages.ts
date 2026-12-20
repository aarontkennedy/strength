// The Workout tab: the plans to choose from, or, once you've started one, your next workout.
// Also each plan's page (what's in it, and Start) and the list of the plan's workouts to tick off.
import { EQUIPMENT, type Equipment, type Exercise } from './exercises';
import { PLANS, minutesOf, minutesRange, planById, sessionsOf, weeksOf, type Plan, type Session, type Slot } from './plans';
import { SPOTTED, aim, dayOf, fmtWeight, missed, nextSession, resolve, sayDay, type Pace, type Resolved, type Where } from './progress';
import { load, save, type Data, type Entry } from './store';
import { keySvg } from './art';
import { esc } from './html';

const range = ([lo, hi]: [number, number]) => (lo === hi ? `${lo}` : `${lo}–${hi}`);
/** Held as a pair of dumbbells: the weight is for each one. */
export const pair = (ex: Exercise) => !('view' in ex.anim) && ex.anim.gear?.kind === 'dumbbells';

/** "3 × 8–12 per side at 25 lb each", or with seconds for a hold. */
export function target(r: Resolved, weight: number | undefined, d: Data): string {
  const slot = r.slot;
  const count = r.load === 'time' ? `${range(slot.range)} seconds` : range(slot.range);
  const side = r.ex.perSide ? ' per side' : '';
  const at = r.load === 'weight' && weight !== undefined ? ` at ${fmtWeight(weight, d.unit)}${pair(r.ex) ? ' each' : ''}` : '';
  return `${slot.sets} × ${count}${side}${at}`;
}

export function swapNote(r: Resolved): string {
  const s = r.swap;
  if (!s) return '';
  if (s.from === r.ex) return 'With bodyweight only today.';
  const from = s.from.name.toLowerCase();
  const bw = s.bw ? ', with bodyweight only' : '';
  if (s.home) return `At home instead of ${from}${bw}.`;
  if (s.spotter) return `Instead of ${from}, since you have no spotter or safety bars today.`;
  return `Instead of ${from}, which needs ${s.missing.map((m) => EQUIPMENT[m].toLowerCase()).join(' and ')}${bw}.`;
}

/** What can be at home, put the way it is at home. */
export const HOME_GEAR: [Equipment, string][] = [
  ['dumbbells', 'Dumbbells'],
  ['band', 'Resistance band'],
  ['pullup-bar', 'Pull-up bar'],
  ['bench', 'A bench, or a sturdy chair'],
  ['box', 'A box, or a step or stairs'],
  ['rack', 'A sturdy table to lie under, or a bar at waist height (for rows)'],
  ['towel', 'A towel'],
];

const gym = (d: Data, spotter = d.spotter): Where => ({ missing: d.missing, rungs: d.rungs, spotter });
const home = (d: Data): Where => ({
  missing: (Object.keys(EQUIPMENT) as Equipment[]).filter((e) => !d.homeGear.includes(e)),
  rungs: d.rungs,
  spotter: false,
  home: true,
});

/** What you have to work with today: the gym (with or without a spotter) or home. */
export const whereNow = (d: Data): Where => (d.home ? home(d) : gym(d));

export type Place = 'spotter' | 'alone' | 'gym' | 'home';

/** Whether a workout has a lift that needs a spotter. */
const spotted = (slots: Slot[]) => slots.some((slot) => SPOTTED.has(slot.ex));

/**
 * The question asked before (and during) a workout: where you're training, and at the gym, if
 * it has a lift that needs one, whether you have a spotter. Not asked if the answer changes nothing.
 */
export function placeHtml(d: Data, slots: Slot[]): string {
  const spots = spotted(slots);
  const differs = slots.some((slot) => resolve(slot, home(d)).ex !== resolve(slot, gym(d, true)).ex);
  if (!spots && !differs) return '';
  const now: Place = d.home ? 'home' : !spots ? 'gym' : d.spotter ? 'spotter' : 'alone';
  const choices: [Place, string, string][] = [
    ...(spots
      ? ([
          ['spotter', 'Gym, with a spotter or safety bars', ''],
          ['alone', 'Gym, on my own', 'Swaps out the lifts that can pin you.'],
        ] as [Place, string, string][])
      : ([['gym', 'Gym', '']] as [Place, string, string][])),
    ['home', 'Home', 'Swaps in what you can do with what you have at home (see Settings).'],
  ];
  return `<fieldset class="choice place"><legend>Where are you training today?</legend>
${choices.map(([v, b, more]) => `<label><input type="radio" name="place" value="${v}"${v === now ? ' checked' : ''}><span><b>${b}</b>${more}</span></label>`).join('\n')}
</fieldset>`;
}

/** Answers where you're training: any exercise of the workout in progress not started yet changes to suit. */
export function setPlace(place: Place): void {
  const d = load();
  d.home = place === 'home';
  if (place === 'spotter' || place === 'alone') d.spotter = place === 'spotter';
  if (d.current) {
    const fresh = newEntries(d, sessionsOf(planById(d.program!.plan)!)[d.current.session]);
    d.current.entries = d.current.entries.map((e, i) => (e.ex !== fresh[i].ex && e.sets.every((n) => n === null) ? fresh[i] : e));
  }
  save(d);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const perWeek = (plan: Plan) => {
  const n = plan.phases.map((p) => p.perWeek);
  const lo = Math.min(...n);
  const hi = Math.max(...n);
  return lo === hi ? `${plural(lo, 'workout')} a week` : `${lo}–${hi} workouts a week`;
};
const minutes = (plan: Plan) => {
  const [lo, hi] = minutesRange(plan);
  return lo === hi ? `About ${lo} min a workout` : `${lo}–${hi} min a workout`;
};
const sessionTitle = (plan: Plan, s: Session) => `Week ${s.week + 1} of ${weeksOf(plan)} · ${plan.phases[s.phase].name}`;

/** The plans to choose from. */
export function plansHtml(): string {
  return `<p class="summary">Pick a plan to start. Each one tells you what to do each workout, how much to lift, and when to add weight.</p>
<ul class="plan-list">${PLANS.map(
    (p) => `<li><a class="plan-card" href="#/plans/${p.id}"><span class="plan-name">${esc(p.name)}</span><span class="plan-meta">${[perWeek(p), `${weeksOf(p)} weeks`, minutes(p)].map((m) => `<span>${m}</span>`).join(' · ')}</span><span class="plan-goal">${esc(p.goal)}</span></a></li>`,
  ).join('')}</ul>`;
}

/** The entries for a new workout: each slot's exercise after swaps, with your weight and the reps to aim for. */
export function newEntries(d: Data, s: Session): Entry[] {
  return s.workout.slots.map((slot) => {
    const r = resolve(slot, whereNow(d));
    const lift = d.lifts[r.ex.id];
    return { ex: r.ex.id, weight: r.load === 'weight' ? lift?.weight : undefined, count: aim(r.slot, lift), sets: Array(slot.sets).fill(null) };
  });
}

function lastWorkout(d: Data): string {
  const last = d.history[0];
  if (!last || last.plan !== d.program?.plan || !last.changes.length) return '';
  return `<section class="card"><h2>Last time: ${esc(last.title)}</h2><p class="card-note">${esc(sayDay(last.date))}</p><ul class="changes">${last.changes
    .map((c) => `<li>${esc(c)}</li>`)
    .join('')}</ul></section>`;
}

/** The Workout tab's page. */
export function workoutHomeHtml(today: string): string {
  const d = load();
  const plan = d.program && planById(d.program.plan);
  const history = d.history.length ? '<p><a class="btn secondary wide" href="#/history">History</a></p>' : '';
  if (!d.program || !plan) return plansHtml() + history;
  const next = nextSession(d.program, plan, today);
  const s = next.session;
  if (!s) {
    return `<section class="card"><h2>You finished ${esc(plan.name)}!</h2>
<p>Well done. Start it again to keep going with your new weights, or pick another plan.</p>
<p class="buttons"><button type="button" class="btn" data-again>Start it again</button><a class="btn secondary" href="#/plans">Pick another plan</a></p></section>
${lastWorkout(d)}${history}`;
  }
  const going = d.current?.session === s.index;
  const items = s.workout.slots
    .map((slot) => {
      const r = resolve(slot, whereNow(d));
      const w = r.load === 'weight' ? d.lifts[r.ex.id]?.weight : undefined;
      return `<li><a href="#/x/${r.ex.id}">${esc(r.ex.name)}</a><span>${esc(target(r, w, d))}</span></li>`;
    })
    .join('');
  return `<p class="plan-on"><a href="#/program">${esc(plan.name)}</a></p>
<section class="card next">
  <p class="card-note">${esc(sessionTitle(plan, s))}</p>
  <h2>Next: ${esc(s.workout.name)}</h2>
  <p class="card-note">About ${minutesOf(s.workout)} minutes, with warm-up and rests</p>
  ${next.from ? `<p class="card-note">This week’s workouts are done. This one is for the week starting ${esc(sayDay(next.from))}.</p>` : ''}
  <ul class="next-list">${items}</ul>
  ${placeHtml(d, s.workout.slots)}
  <button type="button" class="btn wide" data-start-workout>${going ? 'Continue workout' : 'Start workout'}</button>
</section>
${lastWorkout(d)}
<p class="buttons"><a class="btn secondary wide" href="#/program">All workouts in this plan</a><a class="btn secondary wide" href="#/history">History</a><a class="btn secondary wide" href="#/plans">Other plans</a></p>`;
}

/** Starts (or continues) the next workout, then shows it. */
export function startWorkout(today: string): void {
  const d = load();
  const plan = planById(d.program!.plan)!;
  const s = nextSession(d.program!, plan, today).session!;
  if (d.current?.session !== s.index) d.current = { session: s.index, date: today, entries: newEntries(d, s) };
  save(d);
  location.hash = '#/workout';
}

export function startAgain(today: string): void {
  const d = load();
  d.program = { ...d.program!, start: today, done: [] };
  d.current = null;
  save(d);
}

function slotLine(slot: Slot, d: Data): string {
  const r = resolve(slot, gym(d, true));
  const alone = resolve(slot, gym(d, false)).ex;
  const solo = alone !== r.ex ? ` Without a spotter or safety bars: ${alone.name.toLowerCase()}.` : '';
  const swap = r.swap || solo ? `<span class="swap">${esc(swapNote(r) + solo).trim()}</span>` : '';
  return `<li><a href="#/x/${r.ex.id}">${esc(r.ex.name)}</a> <span class="muted">${esc(target(r, undefined, d))}</span>${swap}</li>`;
}

/** A plan's page: what it's for, its phases and workouts, and Start. */
export function planHtml(plan: Plan): string {
  const d = load();
  const current = d.program && planById(d.program.plan);
  const on = current === plan;
  const phases = plan.phases
    .map(
      (p) => `<section class="phase"><h2>${esc(p.name)}</h2>
<p class="card-note">${plural(p.weeks, 'week')}, ${plural(p.perWeek, 'workout')} a week</p>
${p.note ? `<p>${esc(p.note)}</p>` : ''}
${p.workouts.map((w) => `<h3>${esc(w.name)} <span class="muted">· about ${minutesOf(w)} min</span></h3><ul class="slot-list">${w.slots.map((slot) => slotLine(slot, d)).join('')}</ul>`).join('')}</section>`,
    )
    .join('');
  const start = on
    ? `<p>You’re on this plan. <a href="#/program">See its workouts</a>.</p>`
    : `<fieldset class="choice"><legend>How should the plan move on?</legend>
  <label><input type="radio" name="pace" value="workouts" checked><span><b>By workouts done</b>Miss a week and you pick up where you left off.</span></label>
  <label><input type="radio" name="pace" value="weeks"><span><b>By calendar weeks</b>Keeps to a schedule, for a race or a date. Workouts you miss are skipped.</span></label>
</fieldset>
${current ? `<p class="card-note">This replaces your current plan, ${esc(current.name)}. Your weights are kept.</p>` : ''}
<button type="button" class="btn wide" data-start-plan>Start ${esc(plan.name)}</button>`;
  return `<p class="summary">${esc(plan.goal)}</p>
<p class="facts"><span>${perWeek(plan)}</span><span>${weeksOf(plan)} weeks</span><span>${minutes(plan)}</span></p>
${plan.about.map((a) => `<p>${esc(a)}</p>`).join('')}
<h2>You’ll need</h2>
<ul class="how">${plan.gear.map((g) => `<li>${EQUIPMENT[g]}${d.missing.includes(g) ? ' <span class="muted">(you don’t have this: the app swaps in something else)</span>' : ''}</li>`).join('')}</ul>
${phases}
<section class="start">${start}</section>`;
}

export function startPlan(plan: Plan, pace: Pace, today: string): void {
  const d = load();
  d.program = { plan: plan.id, pace, start: today, done: [] };
  d.current = null;
  save(d);
}

/** The plan's workouts, a row each to tick off: the way to find your place again. */
export function programHtml(today: string): string {
  const d = load();
  const plan = planById(d.program!.plan)!;
  const next = nextSession(d.program!, plan, today).session;
  const skipped = missed(d.program!, plan, today);
  const pace =
    d.program!.pace === 'weeks'
      ? `Moves on by calendar weeks, from ${sayDay(d.program!.start)}.`
      : 'Moves on by workouts done.';
  const all = sessionsOf(plan);
  const rows = (sessions: Session[]) =>
    sessions
      .map((s) => {
        const tag = s.index === next?.index ? '<span class="tag">Next</span>' : skipped.has(s.index) ? '<span class="tag muted">Missed</span>' : '';
        const nth = plan.phases[s.phase].perWeek > 1 ? `, #${s.index - all.findIndex((x) => x.week === s.week) + 1}` : '';
        return `<li><label class="tick"><input type="checkbox" data-tick="${s.index}"${d.program!.done.includes(s.index) ? ' checked' : ''}><span>Week ${s.week + 1}${nth}: ${esc(s.workout.name)}</span>${tag}</label></li>`;
      })
      .join('');
  return `<p class="summary">${esc(pace)} Tick off workouts you’ve done, or untick them, to put the app back in the right place.</p>
${plan.phases.map((p, i) => `<section class="phase"><h2>${esc(p.name)}</h2><ul class="ticks">${rows(all.filter((s) => s.phase === i))}</ul></section>`).join('')}
<section class="stop">
  <a class="btn secondary wide" href="#/plans/${plan.id}">About this plan</a>
  <button type="button" class="btn secondary wide" data-stop>Stop this plan</button>
</section>`;
}

export function tick(index: number, on: boolean): void {
  const d = load();
  const done = new Set(d.program!.done);
  if (on) done.add(index);
  else done.delete(index);
  d.program!.done = [...done].sort((a, b) => a - b);
  if (on && d.current?.session === index) d.current = null;
  save(d);
}

export function stopPlan(): void {
  const d = load();
  d.program = null;
  d.current = null;
  save(d);
}

/** Thumbnail for a workout's exercise. */
export const thumb = (ex: Exercise) => keySvg(ex, ex.thumb ?? 0, false, '');

export const todayNow = () => dayOf(new Date());
