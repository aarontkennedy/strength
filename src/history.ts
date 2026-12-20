// Past workouts: every one, newest first, and each exercise's own on its page.
import { exerciseById } from './exercises';
import { planById } from './plans';
import { RATINGS, fmtWeight, sayDay } from './progress';
import { load, save, type Done } from './store';
import { esc } from './html';

type Line = Done['entries'][number];

/** "3 × 8 at 35 lb · Just right", or "8, 8, 6" when the sets differ, or "3 × 30 s" for holds. */
export function lineText(e: Line, unit: Done['unit']): string {
  const s = e.secs ? ' s' : '';
  const sets = e.sets.every((n) => n === e.sets[0]) ? `${e.sets.length} × ${e.sets[0]}${s}` : e.sets.map((n) => `${n}${s}`).join(', ');
  const at = e.weight !== undefined ? ` at ${fmtWeight(e.weight, unit)}` : '';
  const felt = e.rating ? ` · ${RATINGS.find((r) => r.id === e.rating)!.label}` : '';
  return `${sets}${at}${felt}`;
}

export function historyHtml(): string {
  const d = load();
  if (!d.history.length) return '<p class="summary">No workouts yet. Each one you finish shows up here.</p>';
  return `<ul class="history">${d.history
    .map(
      (h) => `<li class="card"><h2>${esc(h.title)}</h2><p class="card-note">${esc(sayDay(h.date))} · ${esc(planById(h.plan)?.name ?? '')}${h.home ? ' · At home' : ''}</p>
<ul class="changes">${h.entries.map((e) => `<li><a href="#/x/${e.ex}">${esc(exerciseById(e.ex)!.name)}</a> ${esc(lineText(e, h.unit))}</li>`).join('')}</ul></li>`,
    )
    .join('')}</ul>
<button type="button" class="btn secondary wide" data-clear>Clear history</button>`;
}

export function clearHistory(): void {
  const d = load();
  d.history = [];
  save(d);
}

/** The last few times you did an exercise, for its page. */
export function exerciseHistoryHtml(id: string, most = 5): string {
  const rows = load()
    .history.flatMap((h) => h.entries.filter((e) => e.ex === id).map((e) => ({ h, e })))
    .slice(0, most);
  if (!rows.length) return '';
  return `<section><h2>Your last workouts</h2><ul class="how">${rows
    .map(({ h, e }) => `<li>${esc(sayDay(h.date))}: ${esc(lineText(e, h.unit))}</li>`)
    .join('')}</ul></section>`;
}
