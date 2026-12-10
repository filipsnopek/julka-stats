import { $ } from './util.js';

let toastT: number | undefined;
let toastFn: (() => void) | null = null;

/** iconHtml: voliteľná SVG ikonka pred textom (je to HTML, text správy sa vkladá bezpečne ako text). */
export function toast(msg: string, act?: string, fn?: () => void, iconHtml?: string): void {
  const t = $('toast');
  t.textContent = '';
  if (iconHtml) t.insertAdjacentHTML('beforeend', iconHtml);
  t.append(document.createTextNode((iconHtml ? ' ' : '') + msg));
  toastFn = fn || null;
  if (act) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'toastAct'; b.textContent = act;
    t.appendChild(b);
  }
  t.hidden = false;
  clearTimeout(toastT);
  toastT = window.setTimeout(() => (t.hidden = true), act ? 7000 : 5000);
}

/** Klepnutie na tlačidlo v toaste (napr. „Vrátiť späť“): skryje toast a spustí jeho akciu. */
export function runToastAction(): void {
  const f = toastFn;
  toastFn = null;
  $('toast').hidden = true;
  if (f) f();
}
