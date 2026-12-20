import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startApp } from './app';
import { load, save } from './store';

let stop = () => {};
const root = () => document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root().querySelector<T>(sel)!;
const $$ = (sel: string) => [...root().querySelectorAll<HTMLElement>(sel)];
const click = (sel: string) => $(sel).click();
const go = (hash: string) => {
  location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};
const follow = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
const slot = (i: number) => `[data-slot="${i}"]`;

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

function onPlan(plan = 'runner') {
  const d = load();
  d.program = { plan, pace: 'workouts', start: '2026-12-21', done: [] };
  save(d);
  stop = startApp(root());
}

const begin = (plan = 'runner') => {
  onPlan(plan);
  click('[data-start-workout]');
  follow();
};

const type = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};

describe('finding where to start', () => {
  const testWeight = (i: number) => $<HTMLInputElement>(`${slot(i)} [data-test-weight]`);

  it('works out a starting weight from a test set', () => {
    begin();
    const open = $(`${slot(0)} [data-test-open]`);
    expect(open.textContent).toBe('Find your starting weight');
    expect($(`${slot(0)} [data-test]`).hidden).toBe(true);
    open.click();
    expect(open.hidden).toBe(true);
    expect($(`${slot(0)} [data-test]`).hidden).toBe(false);
    expect($(`${slot(0)} [data-test]`).textContent).toContain('could lift about 10 times');
    expect($(`${slot(0)} [data-test-reps]`).textContent).toBe('10');
    // Without a weight, it asks for one.
    click(`${slot(0)} [data-test-go]`);
    expect($(`${slot(0)} [data-found]`).textContent).toBe('Enter the weight you used for the test set.');
    click(`${slot(0)} [data-tw="1"]`);
    expect(testWeight(0).value).toBe('10');
    click(`${slot(0)} [data-tw="1"]`);
    click(`${slot(0)} [data-tw="-1"]`);
    type(testWeight(0), '30');
    click(`${slot(0)} [data-tr="1"]`);
    click(`${slot(0)} [data-tr="-1"]`);
    click(`${slot(0)} [data-test-go]`);
    expect($(`${slot(0)} [data-found]`).textContent).toBe('Start at 30 lb. Rest 2 to 3 minutes, then do your sets.');
    expect($<HTMLInputElement>(`${slot(0)} [data-weight]`).value).toBe('30');
    expect($(`${slot(0)} [data-test]`).hidden).toBe(true);
    expect($(`${slot(0)} [data-test-open]`).hidden).toBe(true);
    expect(load().lifts['goblet-squat']).toEqual({ weight: 30, count: 8 });
    expect(load().current!.entries[0]).toMatchObject({ weight: 30, count: 8 });
  });

  it('says each for dumbbell pairs, and cautions about a very light test', () => {
    begin();
    click(`${slot(2)} [data-test-open]`);
    expect($(`${slot(2)} [data-test] .field-label`).textContent).toBe('Test weight (lb each)');
    type(testWeight(2), '10');
    for (let i = 0; i < 8; i++) click(`${slot(2)} [data-tr="1"]`);
    click(`${slot(2)} [data-test-go]`);
    expect($(`${slot(2)} [data-found]`).textContent).toMatch(/^Start at 10 lb each\. .* That was light for a test/);
  });

  it('offers no test for exercises with a weight saved, held for time, or a fixed count', () => {
    const d = load();
    d.lifts['goblet-squat'] = { weight: 35 };
    save(d);
    begin();
    expect($(`${slot(0)} [data-test-open]`)).toBeNull();
    expect($(`${slot(4)} [data-test-open]`)).toBeNull();
    expect($(`${slot(5)} [data-test-open]`)).toBeNull();
  });

  it('finds a bodyweight level, moving to a harder version and testing that', () => {
    begin('bodyweight');
    const open = $(`${slot(1)} [data-test-open]`);
    expect(open.textContent).toBe('Find your level');
    open.click();
    expect($(`${slot(1)} [data-test]`).textContent).toContain('as many good reps of incline push-up as you can');
    for (let i = 0; i < 10; i++) click(`${slot(1)} [data-tr="1"]`);
    click(`${slot(1)} [data-test-go]`);
    expect(load().rungs).toEqual({ 'incline-push-up': 'push-up' });
    expect($(`${slot(1)} .slot-head`).getAttribute('href')).toBe('#/x/push-up');
    expect($(`${slot(1)} [data-found]`).textContent).toBe(
      'That’s easy for you. Start with the harder version: push-up. Rest a couple of minutes, then find your level with it.',
    );
    expect($(`${slot(1)} [data-test-open]`).hidden).toBe(false);
    // Too few push-ups: back to the plan's own version.
    click(`${slot(1)} [data-test-open]`);
    for (let i = 0; i < 6; i++) click(`${slot(1)} [data-tr="-1"]`);
    click(`${slot(1)} [data-test-go]`);
    expect(load().rungs).toEqual({});
    expect($(`${slot(1)} .slot-head`).getAttribute('href')).toBe('#/x/incline-push-up');
    // Then within the range: the reps to aim for.
    click(`${slot(1)} [data-test-open]`);
    click(`${slot(1)} [data-test-go]`);
    expect($(`${slot(1)} [data-found]`).textContent).toBe('Aim for 8 reps a set.');
    expect(load().lifts['incline-push-up']).toEqual({ count: 8 });
    expect($(`${slot(1)} [data-test-open]`).hidden).toBe(true);
  });
});

describe('history', () => {
  const finishOne = () => {
    begin();
    type($<HTMLInputElement>(`${slot(0)} [data-weight]`), '35');
    for (const b of $$(`${slot(0)} [data-set]`)) b.click();
    click(`${slot(0)} [data-rate="right"]`);
    click(`${slot(4)} [data-set="0"]`);
    click(`${slot(4)} [data-c="1"]`);
    click(`${slot(4)} [data-set="1"]`);
    click('[data-finish]');
    follow();
  };

  it('says there’s nothing yet', () => {
    onPlan();
    go('#/history');
    expect(document.title).toBe('History - Strength');
    expect($('.summary').textContent).toBe('No workouts yet. Each one you finish shows up here.');
    expect($('[data-clear]')).toBeNull();
  });

  it('lists finished workouts, and each exercise’s on its page', () => {
    finishOne();
    expect($$('.buttons a').map((a) => a.textContent)).toContain('History');
    go('#/history');
    expect($('.history h2').textContent).toBe('Strength A');
    expect($('.history .card-note').textContent).toBe('Monday, December 21 · Runner strength');
    expect($$('.history .changes li').map((li) => li.textContent)).toEqual(['Goblet squat 3 × 8 at 35 lb · Just right', 'Side plank 30 s, 35 s']);
    go('#/x/goblet-squat');
    expect(root().textContent).toContain('Your last workouts');
    expect(root().textContent).toContain('Monday, December 21: 3 × 8 at 35 lb · Just right');
    expect($('.back').getAttribute('href')).toBe('#/history');
    go('#/x/deadlift');
    expect(root().textContent).not.toContain('Your last workouts');
  });

  it('clears on a second tap, and shows the link when no plan is on', () => {
    finishOne();
    const d = load();
    d.program = null;
    save(d);
    go('#/');
    expect($('a[href="#/history"]')).not.toBeNull();
    go('#/history');
    click('[data-clear]');
    expect($('[data-clear]').textContent).toBe('Tap again to clear all your history');
    expect(load().history).toHaveLength(1);
    click('[data-clear]');
    expect(load().history).toEqual([]);
    expect($('.summary').textContent).toContain('No workouts yet');
  });
});
