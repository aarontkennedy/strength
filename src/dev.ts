// Development sheet (dev.html, not built): every exercise's key poses side by side, with
// ?x=<id> for one exercise, or ?theme=dark.
import './style.css';
import { EXERCISES } from './exercises';
import { keySvg } from './art';

const params = new URLSearchParams(location.search);
const only = params.get('x')?.split(',');
if (params.get('theme')) document.documentElement.dataset.theme = params.get('theme')!;
document.getElementById('app')!.innerHTML = EXERCISES.filter((e) => !only || only.includes(e.id))
  .map(
    (e) => `<section style="font:14px system-ui;margin:8px"><b>${e.name}</b><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${e.anim.keys
      .map((_, i) => `<figure style="margin:0">${keySvg(e, i, true)}<figcaption>${i}</figcaption></figure>`)
      .join('')}</div></section>`,
  )
  .join('');
