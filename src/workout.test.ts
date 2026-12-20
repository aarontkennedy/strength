import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startApp } from './app';
import { planById, sessionsOf } from './plans';
import { forget, load, save, setUnit } from './store';

let stop = () => {};
const root = () => document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root().querySelector<T>(sel)!;
const $$ = (sel: string) => [...root().querySelectorAll<HTMLElement>(sel)];
const click = (sel: string) => $(sel).click();
const go = (hash: string) => {
  location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};
const slot = (i: number) => `[data-slot="${i}"]`;
const today = '2026-12-21';

beforeEach(async () => {
  await new Promise((r) => setTimeout(r, 0));
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date(2026, 11, 21, 18, 0));
  document.body.innerHTML = '<div id="app"></div>';
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

/** Starts the app with a plan already under way. */
function onPlan(plan = 'runner', more: Partial<NonNullable<ReturnType<typeof load>['program']>> = {}) {
  const d = load();
  d.program = { plan, pace: 'workouts', start: today, done: [], ...more };
  save(d);
  stop = startApp(root());
}

/** Picks hash changes made by the app (location.hash = ...) up straight away. */
const follow = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

describe('choosing and starting a plan', () => {
  it('lists the plans on the Workout tab until you start one', () => {
    stop = startApp(root());
    expect($('h1').textContent).toBe('Workout');
    expect($('.tabbar [aria-current="page"]').textContent).toBe('Workout');
    const cards = $$('.plan-card');
    expect(cards.map((c) => c.getAttribute('href'))).toEqual(['#/plans/runner', '#/plans/gym', '#/plans/bodyweight']);
    expect(cards[0].textContent).toContain('1–2 workouts a week · 11 weeks');
    expect(cards[1].textContent).toContain('3 workouts a week · 10 weeks · 30–50 min a workout');
  });

  it('shows a plan’s phases and workouts, and starts it by calendar weeks if asked', () => {
    stop = startApp(root());
    go('#/plans/runner');
    expect($('h1').textContent).toBe('Runner strength');
    expect(document.title).toBe('Runner strength - Strength');
    expect($$('.phase h2').map((h) => h.textContent)).toEqual(['Foundation', 'Build', 'Strength and power', 'Race weeks']);
    expect($('.slot-list a').getAttribute('href')).toBe('#/x/goblet-squat');
    expect($('.slot-list').textContent).toContain('3 × 8–12');
    expect($('.back').getAttribute('href')).toBe('#/');
    // The exercise page goes back to the plan.
    go('#/x/goblet-squat');
    expect($('.back').getAttribute('href')).toBe('#/plans/runner');
    go('#/plans/runner');
    $<HTMLInputElement>('[name="pace"][value="weeks"]').click();
    click('[data-start-plan]');
    follow();
    expect(load().program).toEqual({ plan: 'runner', pace: 'weeks', start: today, done: [] });
    expect($('.next h2').textContent).toBe('Next: Strength A');
    go('#/plans/runner');
    expect(root().textContent).toContain('You’re on this plan.');
    expect($('.back').getAttribute('href')).toBe('#/plans');
  });

  it('says starting another plan replaces yours, keeping your weights', () => {
    onPlan('runner');
    go('#/plans');
    expect($('h1').textContent).toBe('Plans');
    go('#/plans/gym');
    expect(root().textContent).toContain('This replaces your current plan, Runner strength.');
    click('[data-start-plan]');
    expect(load().program).toMatchObject({ plan: 'gym', pace: 'workouts' });
  });

  it('shows the swaps for equipment you don’t have', () => {
    const d = load();
    d.missing = ['rack'];
    save(d);
    stop = startApp(root());
    go('#/plans/gym');
    expect(root().textContent).toContain('Squat rack (you don’t have this: the app swaps in something else)');
    expect(root().textContent).toContain('Leg press 3 × 8–10Instead of barbell back squat, which needs squat rack.');
  });
});

describe('the next workout', () => {
  it('shows what’s next, with your weights', () => {
    const d = load();
    d.lifts['goblet-squat'] = { weight: 35, count: 10 };
    d.lifts['split-squat'] = { weight: 20 };
    save(d);
    onPlan();
    expect($('.plan-on a').textContent).toBe('Runner strength');
    expect($('.next .card-note').textContent).toBe('Week 1 of 11 · Foundation');
    const items = $$('.next-list li').map((li) => li.textContent);
    expect(items[0]).toBe('Goblet squat3 × 8–12 at 35 lb');
    expect(items[2]).toBe('Split squat3 × 8–10 per side at 20 lb each');
    expect(items[4]).toBe('Side plank3 × 30–40 seconds per side');
    expect($('[data-start-workout]').textContent).toBe('Start workout');
  });

  it('by calendar weeks, says when this week is done', () => {
    onPlan('runner', { pace: 'weeks', done: [0, 1] });
    expect($('.next').textContent).toContain('This week’s workouts are done. This one is for the week starting Monday, December 28.');
  });

  it('when the plan is over, offers to start it again', () => {
    onPlan('bodyweight', { done: sessionsOf(planById('bodyweight')!).map((s) => s.index) });
    expect($('.card h2').textContent).toBe('You finished Bodyweight only!');
    click('[data-again]');
    expect(load().program).toMatchObject({ plan: 'bodyweight', done: [], start: today });
    expect($('.next h2').textContent).toBe('Next: Workout A');
  });
});

describe('a workout', () => {
  const begin = (plan = 'runner') => {
    onPlan(plan);
    click('[data-start-workout]');
    follow();
  };
  const sets = (i: number) => $$(`${slot(i)} [data-set]`);
  const weight = (i: number) => $<HTMLInputElement>(`${slot(i)} [data-weight]`);

  it('shows each exercise with its target, rest and steppers', () => {
    begin();
    expect(document.title).toBe('Workout - Strength');
    expect($('h1').textContent).toBe('Strength A');
    expect($$('.slot')).toHaveLength(8);
    expect($(`${slot(0)} .slot-head`).getAttribute('href')).toBe('#/x/goblet-squat');
    expect($(`${slot(0)} .ex-card-summary`).textContent).toBe('3 × 8–12 · rest 1:30 min');
    expect($(`${slot(2)} .ex-card-summary`).textContent).toBe('3 × 8–10 per side · rest 1 min');
    expect($(`${slot(4)} .ex-card-summary`).textContent).toBe('3 × 30–40 seconds per side · rest 45 s');
    expect($(`${slot(2)} .field-label`).textContent).toBe('Weight (lb each)');
    expect($(`${slot(4)} .field-label`).textContent).toBe('Seconds');
    expect(weight(4)).toBeNull();
    expect($(`${slot(0)} [data-hint]`).hidden).toBe(false);
    expect(sets(0).map((b) => b.textContent)).toEqual(['Set 1', 'Set 2', 'Set 3']);
    expect($(`${slot(5)} .slot-note`).textContent).toBe('Hold each one for 5 seconds.');
    // An exercise's page comes back to the workout.
    go('#/x/goblet-squat');
    expect($('.back').getAttribute('href')).toBe('#/workout');
  });

  it('sets the weight and reps, logs sets, starts the rest timer and asks how it felt', () => {
    begin();
    click(`${slot(0)} [data-w="1"]`);
    expect(weight(0).value).toBe('10');
    expect($(`${slot(0)} [data-hint]`).hidden).toBe(true);
    click(`${slot(0)} [data-w="1"]`);
    click(`${slot(0)} [data-w="-1"]`);
    expect(weight(0).value).toBe('10');
    weight(0).value = '32.5';
    weight(0).dispatchEvent(new Event('change', { bubbles: true }));
    expect(load().current!.entries[0].weight).toBe(32.5);
    click(`${slot(0)} [data-c="1"]`);
    click(`${slot(0)} [data-c="1"]`);
    click(`${slot(0)} [data-c="-1"]`);
    expect($(`${slot(0)} [data-count]`).textContent).toBe('9');

    sets(0)[0].click();
    expect(sets(0)[0].textContent).toBe('✓ 9');
    expect(sets(0)[0].getAttribute('aria-label')).toBe('Set 1 done: 9 reps');
    expect($('[data-rest]').hidden).toBe(false);
    expect($('[data-rest-time]').textContent).toBe('Rest 1:30');
    vi.advanceTimersByTime(30_000);
    expect($('[data-rest-time]').textContent).toBe('Rest 1:00');
    click('[data-rest-add]');
    expect($('[data-rest-time]').textContent).toBe('Rest 1:30');
    vi.advanceTimersByTime(91_000);
    expect($('[data-rest-time]').textContent).toBe('Rest over: next set');
    expect($('[data-rest]').classList.contains('over')).toBe(true);

    expect($(`${slot(0)} [data-rate-group]`).hidden).toBe(true);
    sets(0)[1].click();
    sets(0)[2].click();
    click('[data-rest-skip]');
    expect($('[data-rest]').hidden).toBe(true);
    expect($(`${slot(0)} [data-rate-group]`).hidden).toBe(false);
    click(`${slot(0)} [data-rate="easy"]`);
    expect($(`${slot(0)} [data-rate="easy"]`).getAttribute('aria-pressed')).toBe('true');
    expect($(slot(0)).classList.contains('done')).toBe(true);
    // Untapping a set clears the rating.
    sets(0)[2].click();
    expect(sets(0)[2].textContent).toBe('Set 3');
    expect(load().current!.entries[0].sets).toEqual([9, 9, null]);
    expect(load().current!.entries[0].rating).toBeUndefined();
  });

  it('counts seconds in fives, and starts the weight at an empty bar for a barbell', () => {
    begin();
    click(`${slot(4)} [data-c="1"]`);
    expect($(`${slot(4)} [data-count]`).textContent).toBe('35');
    sets(4)[0].click();
    expect(sets(4)[0].getAttribute('aria-label')).toBe('Set 1 done: 35 seconds');
    stop();
    document.body.innerHTML = '<div id="app"></div>';
    const d = load();
    d.current = null;
    d.program = null;
    d.spotter = true;
    save(d);
    begin('gym');
    click(`${slot(0)} [data-w="1"]`);
    expect(weight(0).value).toBe('45');
    weight(0).value = 'abc';
    weight(0).dispatchEvent(new Event('change', { bubbles: true }));
    expect(load().current!.entries[0].weight).toBeUndefined();
  });

  it('keeps the rest timer when you look at an exercise and come back', () => {
    begin();
    sets(1)[0].click();
    go('#/x/db-rdl');
    vi.advanceTimersByTime(10_000);
    go('#/workout');
    expect($('[data-rest-time]').textContent).toBe('Rest 1:20');
    click('[data-rest-skip]');
  });

  it('finishing works out next time, ticks it off and shows what changed', () => {
    const d = load();
    d.lifts['goblet-squat'] = { weight: 35, count: 12 };
    d.lifts['db-rdl'] = { weight: 30, count: 9 };
    save(d);
    begin();
    for (const b of sets(0)) b.click();
    click(`${slot(0)} [data-rate="right"]`);
    for (const b of sets(1)) b.click();
    sets(4)[0].click();
    click('[data-finish]');
    follow();
    const after = load();
    expect(after.current).toBeNull();
    expect(after.program!.done).toEqual([0]);
    expect(after.lifts['goblet-squat']).toEqual({ weight: 40, count: 8, misses: 0 });
    expect(after.lifts['db-rdl']).toEqual({ weight: 30, count: 10, misses: 0 });
    expect(after.lifts['side-plank']).toEqual({ count: 35, misses: 0 });
    expect(after.history[0]).toMatchObject({ date: today, plan: 'runner', session: 0, title: 'Strength A', unit: 'lb' });
    expect(after.history[0].entries).toHaveLength(3);
    expect($('h1').textContent).toBe('Workout');
    expect($('.next h2').textContent).toBe('Next: Strength B');
    expect($$('.changes li').map((li) => li.textContent)).toEqual([
      'Goblet squat: Up to 40 lb next time.',
      'Dumbbell Romanian deadlift: Same weight next time. Aim for 10 reps.',
      'Side plank: Aim for 35 seconds next time.',
    ]);
  });

  it('moves a bodyweight exercise up to the harder version', () => {
    const d = load();
    d.lifts['incline-push-up'] = { count: 15 };
    save(d);
    begin('bodyweight');
    expect($(`${slot(1)} [data-count]`).textContent).toBe('15');
    for (const b of sets(1)) b.click();
    click('[data-finish]');
    follow();
    expect(load().rungs).toEqual({ 'incline-push-up': 'push-up' });
    expect($$('.changes li')[0].textContent).toBe('Incline push-up: Moving up to push-up.');
    // Workout B is next; the one after that is A again, with push-ups.
    click('[data-start-workout]');
    follow();
    click('[data-finish]');
    follow();
    expect($$('.next-list a')[1].textContent).toBe('Push-up');
  });

  it('steps a bodyweight exercise back to the plan’s own version', () => {
    const d = load();
    d.rungs = { 'incline-push-up': 'push-up' };
    save(d);
    begin('bodyweight');
    expect($(`${slot(1)} .slot-head`).getAttribute('href')).toBe('#/x/push-up');
    for (const b of sets(1)) b.click();
    click(`${slot(1)} [data-rate="form"]`);
    click('[data-finish]');
    follow();
    expect(load().rungs).toEqual({});
  });

  it('continues a workout in progress, and discards it on a second tap', () => {
    begin();
    sets(0)[0].click();
    go('#/');
    expect($('[data-start-workout]').textContent).toBe('Continue workout');
    click('[data-start-workout]');
    follow();
    expect(sets(0)[0].textContent).toBe('✓ 8');
    click('[data-discard]');
    expect($('[data-discard]').textContent).toBe('Tap again to discard');
    expect(load().current).not.toBeNull();
    click('[data-discard]');
    follow();
    expect(load().current).toBeNull();
    expect(load().program!.done).toEqual([]);
    expect($('[data-start-workout]').textContent).toBe('Start workout');
  });

  it('keeps the exercise it started with if your equipment changes meanwhile', () => {
    const before = load();
    before.spotter = true;
    save(before);
    begin('gym');
    const d = load();
    d.missing = ['rack'];
    save(d);
    go('#/x/back-squat');
    go('#/workout');
    expect($(`${slot(0)} .slot-head`).getAttribute('href')).toBe('#/x/back-squat');
    expect($(`${slot(0)} .slot-note`)).toBeNull();
  });

  it('sends #/workout home when there’s no workout going', () => {
    onPlan();
    go('#/workout');
    expect($('h1').textContent).toBe('Workout');
    expect($('.next')).not.toBeNull();
  });

  it('swaps in another exercise for missing equipment, and says why', () => {
    const d = load();
    d.missing = ['rack'];
    save(d);
    begin('gym');
    expect($(`${slot(0)} .slot-head`).getAttribute('href')).toBe('#/x/leg-press');
    expect($(`${slot(0)} .slot-note`).textContent).toBe('Instead of barbell back squat, which needs squat rack.');
  });
});

describe('how long a workout takes', () => {
  it('shows on the plan’s page, the next workout and the workout itself', () => {
    stop = startApp(root());
    go('#/plans/gym');
    expect($('.facts').textContent).toContain('30–50 min a workout');
    expect($('.phase h3').textContent).toBe('Workout A · about 35 min');
    click('[data-start-plan]');
    follow();
    expect($('.next').textContent).toContain('About 35 minutes, with warm-up and rests');
    click('[data-start-workout]');
    follow();
    expect($('.card-note').textContent).toBe('Week 1 · Learn the lifts · about 35 min');
  });
});

describe('where you’re training today', () => {
  const place = (v: string) => $<HTMLInputElement>(`[name="place"][value="${v}"]`);
  const checked = () => $<HTMLInputElement>('[name="place"]:checked').value;
  const head = (i: number) => $(`${slot(i)} .slot-head`).getAttribute('href');

  it('asks on the Workout tab, and shows the lifts to suit the answer', () => {
    onPlan('gym');
    expect($('.place legend').textContent).toBe('Where are you training today?');
    expect(checked()).toBe('alone');
    expect($('.next-list').textContent).toContain('Leg press');
    expect($('.next-list').textContent).toContain('Dumbbell bench press');
    place('spotter').click();
    expect(load().spotter).toBe(true);
    expect(checked()).toBe('spotter');
    expect(document.activeElement).toBe(place('spotter'));
    expect($('.next-list').textContent).toContain('Barbell back squat');
    expect($('.next-list').textContent).not.toContain('Dumbbell');
    place('home').click();
    expect(load()).toMatchObject({ home: true, spotter: true });
    expect($('.next-list').textContent).toContain('Bulgarian split squat');
    expect($('.next-list').textContent).toContain('Push-up');
  });

  it('asks only gym or home when no lift needs a spotter, and not at all if home changes nothing', () => {
    onPlan('runner');
    expect($$('[name="place"]').map((r) => (r as HTMLInputElement).value)).toEqual(['gym', 'home']);
    place('home').click();
    expect($('.next-list').textContent).toContain('Bodyweight squat');
    place('gym').click();
    expect(load().home).toBe(false);
    stop();
    document.body.replaceChildren();
    const app = document.createElement('div');
    app.id = 'app';
    document.body.append(app);
    onPlan('bodyweight');
    expect($('.next')).not.toBeNull();
    expect(root().querySelector('[name="place"]')).toBeNull();
  });

  it('changes the lifts not started yet during a workout, keeping any you’ve begun', () => {
    onPlan('gym');
    click('[data-start-workout]');
    follow();
    expect(head(0)).toBe('#/x/leg-press');
    expect($(`${slot(1)} .slot-note`).textContent).toBe('Instead of bench press, since you have no spotter or safety bars today.');
    $(`${slot(0)} [data-set]`).click();
    place('spotter').click();
    expect(head(0)).toBe('#/x/leg-press');
    expect(head(1)).toBe('#/x/bench-press');
    expect(load().current!.entries.map((e) => e.ex).slice(0, 2)).toEqual(['leg-press', 'bench-press']);
    expect(document.activeElement).toBe(place('spotter'));
    place('home').click();
    expect(head(1)).toBe('#/x/push-up');
    expect($(`${slot(1)} .slot-note`).textContent).toBe('At home instead of bench press, with bodyweight only.');
    expect($(`${slot(1)} .ex-card-summary`).textContent).toContain('3 × 8–15');
    expect($('.card-note').textContent).toContain('· at home');
  });

  it('at home, moves a bodyweight exercise up its ladder and keeps your gym lift as it was', () => {
    const d = load();
    d.home = true;
    d.homeGear = ['bench'];
    d.lifts['bench-press'] = { weight: 135, count: 8 };
    d.lifts['push-up'] = { count: 15 };
    save(d);
    onPlan('gym');
    click('[data-start-workout]');
    follow();
    expect(head(1)).toBe('#/x/push-up');
    for (const b of $$(`${slot(1)} [data-set]`)) b.click();
    click(`${slot(1)} [data-rate="easy"]`);
    click('[data-finish]');
    follow();
    const after = load();
    expect(after.rungs).toEqual({ 'push-up': 'decline-push-up' });
    expect(after.lifts['bench-press']).toEqual({ weight: 135, count: 8 });
    expect(after.history[0].home).toBe(true);
    go('#/history');
    expect($('.history .card-note').textContent).toContain('· At home');
  });

  it('shows on the plan’s page what each lift becomes without a spotter', () => {
    stop = startApp(root());
    go('#/plans/gym');
    expect(root().textContent).toContain('Barbell back squat 3 × 8–10Without a spotter or safety bars: leg press.');
    expect(root().textContent).toContain('Bench press 3 × 8–10Without a spotter or safety bars: dumbbell bench press.');
  });

  it('moves you from an old gym plan to the merged one', () => {
    onPlan('gym-solo', { done: [0] });
    expect(load().program).toMatchObject({ plan: 'gym', done: [0] });
    expect($('.plan-on').textContent).toBe('Full gym');
  });
});

describe('the plan’s workout list', () => {
  it('ticks workouts off and on, moving the next one', () => {
    onPlan();
    go('#/program');
    expect(document.title).toBe('Your plan - Strength');
    expect($('.summary').textContent).toContain('Moves on by workouts done.');
    const box = (i: number) => $<HTMLInputElement>(`[data-tick="${i}"]`);
    expect(box(0).closest('label')!.textContent).toBe('Week 1, #1: Strength ANext');
    box(0).click();
    box(1).click();
    expect(load().program!.done).toEqual([0, 1]);
    expect(box(2).closest('label')!.textContent).toContain('Next');
    expect(document.activeElement).toBe(box(1));
    box(0).click();
    expect(load().program!.done).toEqual([1]);
    expect(box(0).closest('label')!.textContent).toContain('Next');
  });

  it('shows missed workouts by calendar weeks', () => {
    onPlan('runner', { pace: 'weeks', start: '2026-12-07' });
    go('#/program');
    expect($('.summary').textContent).toContain('Moves on by calendar weeks, from Monday, December 7.');
    expect($('[data-tick="0"]').closest('label')!.textContent).toContain('Missed');
    expect($('[data-tick="4"]').closest('label')!.textContent).toContain('Next');
  });

  it('ticking off the workout in progress drops it', () => {
    onPlan();
    click('[data-start-workout]');
    follow();
    go('#/program');
    $<HTMLInputElement>('[data-tick="0"]').click();
    expect(load().current).toBeNull();
  });

  it('stops the plan on a second tap', () => {
    onPlan();
    go('#/program');
    click('[data-stop]');
    expect($('[data-stop]').textContent).toBe('Tap again to stop this plan');
    expect(load().program).not.toBeNull();
    click('[data-stop]');
    follow();
    expect(load().program).toBeNull();
    expect($('.plan-card')).not.toBeNull();
  });

  it('isn’t there without a plan', () => {
    stop = startApp(root());
    go('#/program');
    expect($('.plan-card')).not.toBeNull();
  });
});

describe('settings for training', () => {
  it('switches units, converting saved weights', () => {
    const d = load();
    d.lifts.deadlift = { weight: 135 };
    d.lifts.plank = { count: 30 };
    save(d);
    stop = startApp(root());
    go('#/settings');
    expect($('[data-unit="lb"]').getAttribute('aria-pressed')).toBe('true');
    click('[data-unit="kg"]');
    expect($('[data-unit="kg"]').getAttribute('aria-pressed')).toBe('true');
    expect(load().unit).toBe('kg');
    expect(load().lifts.deadlift.weight).toBe(61);
    click('[data-unit="lb"]');
    expect(load().lifts.deadlift.weight).toBe(134);
  });

  it('records the equipment you don’t have', () => {
    stop = startApp(root());
    go('#/settings');
    const box = $<HTMLInputElement>('[data-gear="rack"]');
    expect(box.checked).toBe(true);
    box.click();
    expect(load().missing).toEqual(['rack']);
    box.click();
    expect(load().missing).toEqual([]);
  });

  it('records the equipment you have at home', () => {
    stop = startApp(root());
    go('#/settings');
    expect($$('[data-home-gear]:checked').map((b) => b.dataset.homeGear)).toEqual(['bench', 'box', 'rack', 'towel']);
    const box = $<HTMLInputElement>('[data-home-gear="dumbbells"]');
    box.click();
    expect(load().homeGear).toEqual(['bench', 'box', 'rack', 'towel', 'dumbbells']);
    box.click();
    expect(load().homeGear).toEqual(['bench', 'box', 'rack', 'towel']);
  });
});

describe('the store', () => {
  it('converts the workout in progress too, and does nothing for the same unit', () => {
    const d = load();
    d.current = { session: 0, date: today, entries: [{ ex: 'deadlift', weight: 100, count: 5, sets: [null] }, { ex: 'plank', count: 30, sets: [null] }] };
    setUnit(d, 'lb');
    expect(d.current.entries[0].weight).toBe(100);
    setUnit(d, 'kg');
    expect(d.current.entries[0].weight).toBe(45.5);
    expect(d.current.entries[1].weight).toBeUndefined();
  });

  it('keeps data in memory when storage is blocked, and starts fresh from bad data', () => {
    localStorage.setItem('strength:data', '{not json');
    expect(load().unit).toBe('lb');
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(load().program).toBeNull();
    const d = load();
    d.unit = 'kg';
    save(d);
    expect(load().unit).toBe('kg');
    get.mockRestore();
    localStorage.removeItem('strength:data');
    expect(load().unit).toBe('kg');
    forget();
    expect(load().unit).toBe('lb');
  });
});
