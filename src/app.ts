// The app: a list of exercises, filtered by movement, and a page for each (exercisePage.ts),
// plus Settings and About.
import { EXERCISES, PATTERNS, exerciseById, type Pattern } from './exercises';
import { keySvg } from './art';
import { ExercisePage } from './exercisePage';
import { mountAbout } from './about';
import { BACK_ICON, GEAR_ICON, INFO_ICON, SHARE_ICON } from './icons';
import { esc } from './html';
import { APP, openShareSheet, shareLinks } from './share';
import { getAppearance, setAppearance, type Appearance } from './theme';

/** The list's filter: kept while the app is open, so coming back from an exercise keeps it. */
let filter: Pattern | 'all' = 'all';

/** A list's top bar: its title, then Share, Settings and About. */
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

function homeHtml(): string {
  return `${listTop('Exercises')}
<main class="page">
  <h2 class="filter-label" id="filter-label">Which kind of movement?</h2>
  <div class="chips" role="group" aria-labelledby="filter-label">${[{ id: 'all', label: 'All' }, ...PATTERNS]
    .map((p) => `<button type="button" class="chip" data-filter="${p.id}" aria-pressed="${p.id === filter}">${p.label}</button>`)
    .join('')}</div>
  <ul class="ex-list">${EXERCISES.map(
    (e) => `<li data-ex="${e.id}"><a class="ex-card" href="#/x/${e.id}">${keySvg(e, e.thumb ?? 0, false, '')}<span class="ex-card-text"><span class="ex-card-name">${esc(e.name)}</span><span class="ex-card-summary">${esc(e.summary)}</span></span></a></li>`,
  ).join('')}</ul>
</main>`;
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

/** A page under the list (About, Settings): back arrow, centered title. */
const subHeader = (title: string) =>
  `<header class="topbar sub"><a class="back-icon top-icon" href="#/" aria-label="Back to exercises">${BACK_ICON}</a><h1>${title}</h1></header>`;

function showAbout(root: HTMLElement): void {
  root.innerHTML = `${subHeader('About')}<main class="page prose about"></main>`;
  mountAbout(root.querySelector<HTMLElement>('.about')!);
}

function showSettings(root: HTMLElement): void {
  const choices: [Appearance, string][] = [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']];
  const now = getAppearance();
  root.innerHTML = `${subHeader('Settings')}
<main class="page">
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
}

/** Shows the page for the current address, and follows changes to it. */
export function startApp(root: HTMLElement): () => void {
  let page: ExercisePage | null = null;
  const show = () => {
    page?.destroy();
    page = null;
    const ex = exerciseById(/^#\/x\/([\w-]+)$/.exec(location.hash)?.[1] ?? '');
    if (ex) {
      document.title = `${ex.name} - ${APP}`;
      page = new ExercisePage(root, ex);
    } else if (location.hash === '#/about') {
      document.title = `About - ${APP}`;
      showAbout(root);
    } else if (location.hash === '#/settings') {
      document.title = `Settings - ${APP}`;
      showSettings(root);
    } else {
      document.title = APP;
      root.innerHTML = homeHtml();
      setUpShare(root);
      setUpFilter(root);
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
