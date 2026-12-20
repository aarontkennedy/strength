// The app: two tabs. Workout shows the plans, or once you've started one, your next workout
// (planPages.ts) and the workout in progress (workoutPage.ts). Exercises is the library: a list
// filtered by movement, and a page for each (exercisePage.ts). Plus Settings and About.
import { EQUIPMENT, EXERCISES, PATTERNS, exerciseById, type Equipment, type Pattern } from './exercises';
import { planById } from './plans';
import { keySvg } from './art';
import { ExercisePage } from './exercisePage';
import { WorkoutPage } from './workoutPage';
import {
  planHtml,
  plansHtml,
  programHtml,
  HOME_GEAR,
  setPlace,
  type Place,
  startAgain,
  startPlan,
  startWorkout,
  stopPlan,
  tick,
  todayNow,
  workoutHomeHtml,
} from './planPages';
import type { Pace, Unit } from './progress';
import { load, save, setUnit } from './store';
import { mountAbout } from './about';
import { clearHistory, historyHtml } from './history';
import { BACK_ICON, GEAR_ICON, INFO_ICON, LIST_ICON, SHARE_ICON, WORKOUT_ICON } from './icons';
import { CHEVRON, esc } from './html';
import { APP, openShareSheet, shareLinks } from './share';
import { getAppearance, setAppearance, type Appearance } from './theme';

/** The list's filter: kept while the app is open, so coming back from an exercise keeps it. */
let filter: Pattern | 'all' = 'all';

export type Tab = 'workout' | 'exercises';
const TABS: { id: Tab; href: string; label: string; icon: string }[] = [
  { id: 'workout', href: '#/', label: 'Workout', icon: WORKOUT_ICON },
  { id: 'exercises', href: '#/exercises', label: 'Exercises', icon: LIST_ICON },
];

/** The last tab shown, so Settings and About go back to it. */
let tab: Tab = 'workout';
/** Where an exercise's page goes back to: the page that linked to it. */
let back = { href: '#/exercises', label: 'All exercises' };

const tabBar = (current: Tab) =>
  `<nav class="tabbar" aria-label="Sections">${TABS.map(
    (t) => `<a href="${t.href}"${t.id === current ? ' aria-current="page"' : ''}>${t.icon}<span>${t.label}</span></a>`,
  ).join('')}</nav>`;

/** A tab's top bar: its title, then Share, Settings and About. */
function listTop(title: string): string {
  const links = shareLinks();
  return `<header class="topbar">
  <h1>${title}</h1>
  <button type="button" class="top-action top-icon" data-share aria-label="Share" aria-expanded="false">${SHARE_ICON}</button>
  <a class="top-action top-icon" href="#/settings" aria-label="Settings">${GEAR_ICON}</a>
  <a class="top-action top-icon" href="#/about" aria-label="About">${INFO_ICON}</a>
</header>
<div class="share-menu" data-share-menu hidden>
  <a class="btn" href="${links.text}">Send a text</a>
  <a class="btn secondary" href="${links.email}">Send an email</a>
</div>`;
}

function exercisesHtml(): string {
  return `${listTop('Exercises')}
<main class="page tabbed">
  <h2 class="filter-label" id="filter-label">Which kind of movement?</h2>
  <div class="chips" role="group" aria-labelledby="filter-label">${[{ id: 'all', label: 'All' }, ...PATTERNS]
    .map((p) => `<button type="button" class="chip" data-filter="${p.id}" aria-pressed="${p.id === filter}">${p.label}</button>`)
    .join('')}</div>
  <ul class="ex-list">${EXERCISES.map(
    (e) => `<li data-ex="${e.id}"><a class="ex-card" href="#/x/${e.id}">${keySvg(e, e.thumb ?? 0, false, '')}<span class="ex-card-text"><span class="ex-card-name">${esc(e.name)}</span><span class="ex-card-summary">${esc(e.summary)}</span></span></a></li>`,
  ).join('')}</ul>
</main>
${tabBar('exercises')}`;
}

function applyFilter(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  root.querySelectorAll<HTMLElement>('[data-ex]').forEach((li) => {
    li.hidden = filter !== 'all' && exerciseById(li.dataset.ex!)!.pattern !== filter;
  });
}

/** Share: the phone's share sheet, or text and email links where there isn't one. */
function setUpShare(root: HTMLElement): void {
  const button = root.querySelector<HTMLButtonElement>('[data-share]')!;
  const menu = root.querySelector<HTMLElement>('[data-share-menu]')!;
  button.addEventListener('click', async () => {
    if (await openShareSheet()) return;
    menu.hidden = !menu.hidden;
    button.setAttribute('aria-expanded', String(!menu.hidden));
  });
}

function setUpFilter(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      filter = b.dataset.filter as Pattern | 'all';
      applyFilter(root);
    }),
  );
  applyFilter(root);
}

/** A page under a tab (About, Settings): back arrow, centered title. */
const subHeader = (title: string) => {
  const t = TABS.find((x) => x.id === tab)!;
  return `<header class="topbar sub"><a class="back-icon top-icon" href="${t.href}" aria-label="Back to ${t.label.toLowerCase()}">${BACK_ICON}</a><h1>${title}</h1></header>`;
};

/** A page within the Workout tab: a back link, then the page with its own heading. */
const backBar = (href: string, label: string) =>
  `<header class="topbar"><a class="back" href="${href}">${CHEVRON}<span>${esc(label)}</span></a></header>`;

function showWorkoutTab(root: HTMLElement): void {
  root.innerHTML = `${listTop('Workout')}<main class="page tabbed">${workoutHomeHtml(todayNow())}</main>${tabBar('workout')}`;
  setUpShare(root);
  root.querySelector('[data-start-workout]')?.addEventListener('click', () => startWorkout(todayNow()));
  root.querySelectorAll<HTMLInputElement>('[name="place"]').forEach((radio) =>
    radio.addEventListener('change', () => {
      setPlace(radio.value as Place);
      showWorkoutTab(root);
      root.querySelector<HTMLElement>('[name="place"]:checked')!.focus();
    }),
  );
  root.querySelector('[data-again]')?.addEventListener('click', () => {
    startAgain(todayNow());
    showWorkoutTab(root);
  });
}

function showPlans(root: HTMLElement): void {
  root.innerHTML = `${backBar('#/', 'Workout')}<main class="page"><h1>Plans</h1>${plansHtml()}</main>`;
}

function showPlan(root: HTMLElement, id: string): void {
  const plan = planById(id)!;
  const on = !!load().program;
  root.innerHTML = `${backBar(on ? '#/plans' : '#/', on ? 'Plans' : 'Workout')}<main class="page plan"><h1>${esc(plan.name)}</h1>${planHtml(plan)}</main>`;
  root.querySelector('[data-start-plan]')?.addEventListener('click', () => {
    const pace = root.querySelector<HTMLInputElement>('[name="pace"]:checked')!.value as Pace;
    startPlan(plan, pace, todayNow());
    location.hash = '#/';
  });
}

function showProgram(root: HTMLElement): void {
  const plan = planById(load().program!.plan)!;
  root.innerHTML = `${backBar('#/', 'Workout')}<main class="page"><h1>${esc(plan.name)}</h1>${programHtml(todayNow())}</main>`;
  root.querySelectorAll<HTMLInputElement>('[data-tick]').forEach((box) =>
    box.addEventListener('change', () => {
      const y = document.documentElement.scrollTop;
      tick(Number(box.dataset.tick), box.checked);
      showProgram(root);
      document.documentElement.scrollTop = y;
      root.querySelector<HTMLElement>(`[data-tick="${box.dataset.tick}"]`)!.focus();
    }),
  );
  const stop = root.querySelector<HTMLButtonElement>('[data-stop]')!;
  stop.addEventListener('click', () => {
    if (stop.dataset.sure) {
      stopPlan();
      location.hash = '#/';
      return;
    }
    stop.dataset.sure = 'yes';
    stop.textContent = 'Tap again to stop this plan';
  });
}

function showHistory(root: HTMLElement): void {
  root.innerHTML = `${backBar('#/', 'Workout')}<main class="page"><h1>History</h1>${historyHtml()}</main>`;
  const clear = root.querySelector<HTMLButtonElement>('[data-clear]');
  clear?.addEventListener('click', () => {
    if (!clear.dataset.sure) {
      clear.dataset.sure = 'yes';
      clear.textContent = 'Tap again to clear all your history';
      return;
    }
    clearHistory();
    showHistory(root);
  });
}

function showAbout(root: HTMLElement): void {
  root.innerHTML = `${subHeader('About')}<main class="page prose about"></main>`;
  mountAbout(root.querySelector<HTMLElement>('.about')!);
}

function showSettings(root: HTMLElement): void {
  const choices: [Appearance, string][] = [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']];
  const now = getAppearance();
  const d = load();
  root.innerHTML = `${subHeader('Settings')}
<main class="page">
  <section class="setting">
    <h2>Weights in</h2>
    <div class="segmented" role="group" aria-label="Weights in">${(['lb', 'kg'] as Unit[])
      .map((u) => `<button type="button" data-unit="${u}" aria-pressed="${u === d.unit}">${u === 'lb' ? 'Pounds (lb)' : 'Kilos (kg)'}</button>`)
      .join('')}</div>
    <p class="setting-note">Changing this converts the weights you’ve saved.</p>
  </section>
  <section class="setting">
    <h2>Equipment at your gym</h2>
    <ul class="ticks">${(Object.keys(EQUIPMENT) as Equipment[])
      .map((e) => `<li><label class="tick"><input type="checkbox" data-gear="${e}"${d.missing.includes(e) ? '' : ' checked'}><span>${EQUIPMENT[e]}</span></label></li>`)
      .join('')}</ul>
    <p class="setting-note">Plans swap in another exercise for anything that needs equipment you don’t have.</p>
  </section>
  <section class="setting">
    <h2>Equipment at home</h2>
    <ul class="ticks">${HOME_GEAR.map(
      ([e, label]) => `<li><label class="tick"><input type="checkbox" data-home-gear="${e}"${d.homeGear.includes(e) ? ' checked' : ''}><span>${label}</span></label></li>`,
    ).join('')}</ul>
    <p class="setting-note">For days you train at home: each workout asks where you are, and swaps in what you can do with these.</p>
  </section>
  <section class="setting">
    <h2>Appearance</h2>
    <div class="segmented" role="group" aria-label="Appearance">${choices
      .map(([id, label]) => `<button type="button" data-appearance="${id}" aria-pressed="${id === now}">${label}</button>`)
      .join('')}</div>
    <p class="setting-note">Automatic follows your phone’s light or dark mode.</p>
  </section>
</main>`;
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-appearance]');
  buttons.forEach((btn) =>
    btn.addEventListener('click', () => {
      setAppearance(btn.dataset.appearance as Appearance);
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    }),
  );
  const units = root.querySelectorAll<HTMLButtonElement>('[data-unit]');
  units.forEach((btn) =>
    btn.addEventListener('click', () => {
      const data = load();
      setUnit(data, btn.dataset.unit as Unit);
      save(data);
      units.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    }),
  );
  root.querySelectorAll<HTMLInputElement>('[data-gear]').forEach((box) =>
    box.addEventListener('change', () => {
      const data = load();
      const gear = box.dataset.gear as Equipment;
      data.missing = box.checked ? data.missing.filter((g) => g !== gear) : [...data.missing, gear];
      save(data);
    }),
  );
  root.querySelectorAll<HTMLInputElement>('[data-home-gear]').forEach((box) =>
    box.addEventListener('change', () => {
      const data = load();
      const gear = box.dataset.homeGear as Equipment;
      data.homeGear = box.checked ? [...data.homeGear, gear] : data.homeGear.filter((g) => g !== gear);
      save(data);
    }),
  );
}

/** Shows the page for the current address, and follows changes to it. */
export function startApp(root: HTMLElement): () => void {
  let page: { destroy(): void } | null = null;
  const show = () => {
    page?.destroy();
    page = null;
    const hash = location.hash;
    const ex = exerciseById(/^#\/x\/([\w-]+)$/.exec(hash)?.[1] ?? '');
    const plan = planById(/^#\/plans\/([\w-]+)$/.exec(hash)?.[1] ?? '');
    const d = load();
    if (ex) {
      document.title = `${ex.name} - ${APP}`;
      page = new ExercisePage(root, ex, back);
    } else if (plan) {
      document.title = `${plan.name} - ${APP}`;
      back = { href: hash, label: plan.name };
      showPlan(root, plan.id);
    } else if (hash === '#/plans') {
      document.title = `Plans - ${APP}`;
      showPlans(root);
    } else if (hash === '#/program' && d.program) {
      document.title = `Your plan - ${APP}`;
      showProgram(root);
    } else if (hash === '#/workout' && d.current && d.program) {
      document.title = `Workout - ${APP}`;
      back = { href: '#/workout', label: 'Workout' };
      root.innerHTML = `${backBar('#/', 'Workout')}<main class="page workout"></main>`;
      page = new WorkoutPage(root, () => (location.hash = '#/'));
    } else if (hash === '#/history') {
      document.title = `History - ${APP}`;
      back = { href: '#/history', label: 'History' };
      showHistory(root);
    } else if (hash === '#/about') {
      document.title = `About - ${APP}`;
      showAbout(root);
    } else if (hash === '#/settings') {
      document.title = `Settings - ${APP}`;
      showSettings(root);
    } else if (hash === '#/exercises') {
      document.title = `Exercises - ${APP}`;
      tab = 'exercises';
      back = { href: '#/exercises', label: 'All exercises' };
      root.innerHTML = exercisesHtml();
      setUpShare(root);
      setUpFilter(root);
    } else {
      document.title = APP;
      tab = 'workout';
      back = { href: '#/', label: 'Workout' };
      showWorkoutTab(root);
    }
    document.documentElement.scrollTop = 0;
  };
  window.addEventListener('hashchange', show);
  show();
  return () => {
    window.removeEventListener('hashchange', show);
    page?.destroy();
  };
}
