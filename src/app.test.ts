import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startApp } from './app';
import { getSpeed } from './exercisePage';
import { EXERCISES, PATTERNS, exerciseById } from './exercises';

let stop = () => {};
const root = () => document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root().querySelector<T>(sel)!;
const click = (sel: string) => $(sel).click();
const go = (hash: string) => {
  location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};
const count = () => $('[data-count]').textContent;
const caption = () => $('[data-caption]').textContent;
const fakeTime = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'] });
const motion = () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', undefined);
  fakeTime();
};

beforeEach(async () => {
  // Changing location.hash fires hashchange later: let any from the last test go by first.
  await new Promise((r) => setTimeout(r, 0));
  // Poses change in place, as for someone who asks for less motion.
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
  document.body.innerHTML = '<div id="app"></div>';
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

const list = () => {
  location.hash = '#/exercises';
  stop = startApp(root());
};

describe('the list', () => {
  it('shows every exercise with its picture, linking to its page', () => {
    list();
    const cards = root().querySelectorAll<HTMLAnchorElement>('.ex-card');
    expect(cards).toHaveLength(EXERCISES.length);
    expect(cards[0].getAttribute('href')).toBe('#/x/deadlift');
    expect(cards[0].textContent).toContain('Barbell deadlift');
    expect(cards[0].querySelector('svg')).not.toBeNull();
    expect($('h1').textContent).toBe('Exercises');
    expect(document.title).toBe('Exercises - Strength');
    expect($('.tabbar [aria-current="page"]').textContent).toBe('Exercises');
  });

  it('filters by kind of movement, and keeps the filter', () => {
    list();
    const shown = () => [...root().querySelectorAll<HTMLElement>('.ex-list li')].filter((li) => !li.hidden).map((li) => li.dataset.ex);
    const pulls = EXERCISES.filter((e) => e.pattern === 'pull').map((e) => e.id);
    expect(shown()).toHaveLength(EXERCISES.length);
    expect(root().querySelectorAll('[data-filter]')).toHaveLength(PATTERNS.length + 1);
    click('[data-filter="pull"]');
    expect(shown()).toEqual(pulls);
    expect(shown()).toContain('pull-up');
    expect($('[data-filter="pull"]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-filter="all"]').getAttribute('aria-pressed')).toBe('false');
    go('#/x/pull-up');
    expect($('.back').getAttribute('href')).toBe('#/exercises');
    expect($('.back').textContent).toBe('All exercises');
    go('#/exercises');
    expect(shown()).toEqual(pulls);
    click('[data-filter="all"]');
    expect(shown()).toHaveLength(EXERCISES.length);
  });

  it('offers text and email links when the phone has no share sheet', async () => {
    stop = startApp(root());
    const menu = $('[data-share-menu]');
    expect(menu.hidden).toBe(true);
    click('[data-share]');
    await vi.waitFor(() => expect(menu.hidden).toBe(false));
    expect($('[data-share]').getAttribute('aria-expanded')).toBe('true');
    expect($('.share-menu a').getAttribute('href')).toMatch(/^sms:\?&body=/);
    click('[data-share]');
    await vi.waitFor(() => expect(menu.hidden).toBe(true));
  });

  it('opens the share sheet when the phone has one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    stop = startApp(root());
    click('[data-share]');
    await vi.waitFor(() => expect(share).toHaveBeenCalled());
    expect($('[data-share-menu]').hidden).toBe(true);
    Reflect.deleteProperty(navigator, 'share');
  });

  it('has Settings and About buttons, named for screen readers', () => {
    stop = startApp(root());
    expect($('[aria-label="Settings"]').getAttribute('href')).toBe('#/settings');
    expect($('[aria-label="About"]').getAttribute('href')).toBe('#/about');
  });

  it('sends an unknown address to the Workout tab', () => {
    location.hash = '#/x/nope';
    stop = startApp(root());
    expect($('h1').textContent).toBe('Workout');
    expect(document.title).toBe('Strength');
  });
});

describe('an exercise page', () => {
  const open = (id: string) => {
    stop = startApp(root());
    go(`#/x/${id}`);
  };

  it('shows how to do it, what to watch for, the muscles, and what you need', () => {
    open('rdl');
    const ex = exerciseById('rdl')!;
    expect($('h1').textContent).toBe('Romanian deadlift');
    expect(document.title).toBe('Romanian deadlift - Strength');
    expect($('.aka').textContent).toBe('Also called RDL');
    expect($('.summary').textContent).toBe(ex.summary);
    expect(root().querySelectorAll('.how')[0].querySelectorAll('li')).toHaveLength(ex.steps.length);
    expect($('.muscles').textContent).toContain('Working: back of thighs (hamstrings), glutes');
    expect($('.muscles').textContent).toContain('Helping: lower back, grip');
    expect($('.facts').textContent).toBe('Weighted');
    expect(root().textContent).toContain('Barbell and plates');
    expect($('[data-art] svg').getAttribute('aria-label')).toBe('Romanian deadlift');
    expect($('.back').getAttribute('href')).toBe('#/');
  });

  it('links to alternatives, saying why each would do', () => {
    open('back-squat');
    const alts = root().querySelectorAll<HTMLAnchorElement>('.alt-list a');
    expect(alts).toHaveLength(3);
    expect(alts[0].getAttribute('href')).toBe('#/x/goblet-squat');
    expect(alts[0].textContent).toContain('easier to learn and needs no rack');
  });

  it('says when an exercise needs no equipment, has no other name, or works one side at a time', () => {
    open('side-plank');
    expect(root().querySelector('.aka')).toBeNull();
    expect(root().textContent).toContain('Nothing but some floor space');
    expect($('.facts').textContent).toBe('Held for timeOne side at a time');
  });

  it('draws the foot close-up for foot exercises', () => {
    open('short-foot');
    expect($('[data-art] svg path.f-body')).not.toBeNull();
    expect($('.muscles').textContent).not.toContain('Helping');
  });

  it('starts paused on the first position with reduced motion, and steps through the positions', () => {
    open('deadlift');
    const keys = exerciseById('deadlift')!.anim.keys;
    expect(count()).toBe('Position 1 of 4');
    expect(caption()).toBe(keys[0].cue);
    expect($('[data-play]').getAttribute('aria-label')).toBe('Play');
    click('[data-next]');
    expect(count()).toBe('Position 2 of 4');
    expect(caption()).toBe(keys[1].cue);
    click('[data-next]');
    click('[data-next]');
    expect(count()).toBe('Position 4 of 4');
    click('[data-next]');
    expect(count()).toBe('Position 1 of 4');
    click('[data-back]');
    expect(count()).toBe('Position 4 of 4');
    click('[data-back]');
    expect(count()).toBe('Position 3 of 4');
  });

  it('plays through the positions a few seconds apart with reduced motion', () => {
    fakeTime();
    open('goblet-squat');
    click('[data-play]');
    expect($('[data-play]').getAttribute('aria-label')).toBe('Pause');
    vi.advanceTimersByTime(2600);
    expect(count()).toBe('Position 2 of 2');
    vi.advanceTimersByTime(2500);
    expect(count()).toBe('Position 1 of 2');
    click('[data-play]');
    vi.advanceTimersByTime(10_000);
    expect(count()).toBe('Position 1 of 2');
  });

  it('plays on a loop when motion is fine, and Next and Back move to a position and pause', () => {
    motion();
    open('goblet-squat');
    const [k0, k1] = exerciseById('goblet-squat')!.anim.keys;
    expect($('[data-play]').getAttribute('aria-label')).toBe('Pause');
    expect(count()).toBe('Position 1 of 2');
    // Into the move toward the bottom.
    vi.advanceTimersByTime((k0.hold + 0.3) * 1000);
    expect(count()).toBe('Position 2 of 2');
    const before = $('[data-art]').innerHTML;
    vi.advanceTimersByTime(300);
    expect($('[data-art]').innerHTML).not.toBe(before);
    // Back from partway returns to the position it came from.
    click('[data-back]');
    expect($('[data-play]').getAttribute('aria-label')).toBe('Play');
    vi.advanceTimersByTime(3000);
    expect(count()).toBe('Position 1 of 2');
    expect(caption()).toBe(k0.cue);
    click('[data-next]');
    vi.advanceTimersByTime(3000);
    expect(count()).toBe('Position 2 of 2');
    expect(caption()).toBe(k1.cue);
    const held = $('[data-art]').innerHTML;
    vi.advanceTimersByTime(3000);
    expect($('[data-art]').innerHTML).toBe(held);
    click('[data-back]');
    vi.advanceTimersByTime(3000);
    expect(count()).toBe('Position 1 of 2');
    click('[data-play]');
    expect($('[data-play]').getAttribute('aria-label')).toBe('Pause');
  });

  it('goes Back to the last position from partway into the first', () => {
    motion();
    open('goblet-squat');
    // Round the loop and partway into the move back up to the first position.
    vi.advanceTimersByTime(3000);
    expect(count()).toBe('Position 1 of 2');
    click('[data-back]');
    vi.advanceTimersByTime(3000);
    expect(count()).toBe('Position 2 of 2');
  });

  it('plays slowly when asked, and remembers the choice', () => {
    motion();
    open('goblet-squat');
    expect($('[data-speed="normal"]').getAttribute('aria-pressed')).toBe('true');
    click('[data-speed="slow"]');
    expect($('[data-speed="slow"]').getAttribute('aria-pressed')).toBe('true');
    expect(getSpeed()).toBe('slow');
    // At under half speed, the first second and a half is still in the first position.
    vi.advanceTimersByTime(1500);
    expect(count()).toBe('Position 1 of 2');
    go('#/x/rdl');
    expect($('[data-speed="slow"]').getAttribute('aria-pressed')).toBe('true');
    click('[data-speed="normal"]');
    expect(getSpeed()).toBe('normal');
  });

  it('still changes speed when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    open('plank');
    expect(getSpeed()).toBe('normal');
    click('[data-speed="slow"]');
    expect($('[data-speed="slow"]').getAttribute('aria-pressed')).toBe('true');
  });

  it('stops animating when you leave the page', () => {
    motion();
    open('pogo-hops');
    go('#/');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('Settings and About', () => {
  it('chooses light or dark, showing the choice', () => {
    stop = startApp(root());
    go('#/settings');
    expect($('h1').textContent).toBe('Settings');
    expect(document.title).toBe('Settings - Strength');
    expect($('[data-appearance="auto"]').getAttribute('aria-pressed')).toBe('true');
    click('[data-appearance="dark"]');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect($('[data-appearance="dark"]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-appearance="auto"]').getAttribute('aria-pressed')).toBe('false');
    click('[data-appearance="auto"]');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect($('.back-icon').getAttribute('href')).toBe('#/');
    go('#/exercises');
    go('#/settings');
    expect($('.back-icon').getAttribute('href')).toBe('#/exercises');
    expect($('.back-icon').getAttribute('aria-label')).toBe('Back to exercises');
  });

  it('shows the About page', () => {
    stop = startApp(root());
    go('#/about');
    expect($('h1').textContent).toBe('About');
    expect(document.title).toBe('About - Strength');
    expect($('.about').textContent).toContain('Made with AI');
  });
});
