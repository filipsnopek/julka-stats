/** Dátumové polia ukazujú vždy DD.MM.RRRR (natívny výber ostáva, mení sa len zobrazený text). */
const fmt = (v: string): string => /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8)}.${v.slice(5, 7)}.${v.slice(0, 4)}` : '';

const dkey = (d: Date): string => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const stepBtns = (): string => '<button type="button" class="sbtn" data-step="-1" aria-label="Predchádzajúci">‹</button><button type="button" class="sbtn" data-step="1" aria-label="Nasledujúci">›</button>';
/** Cieľová hodnota po kroku o dir (−1/+1), alebo null, ak už ďalej nejde. */
function stepTarget(el: HTMLInputElement | HTMLSelectElement, dir: number): string | null {
  if (el instanceof HTMLSelectElement) {
    const vs = [...el.options].map(o => o.value).sort(), i = vs.indexOf(el.value), j = i + dir;
    return i >= 0 && j >= 0 && j < vs.length ? vs[j] : null;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(el.value);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3] + dir) : new Date();
  const v = dkey(d);
  return (el.min && v < el.min) || (el.max && v > el.max) ? null : v;
}
export function syncSteppers(): void {
  document.querySelectorAll<HTMLElement>('.stp').forEach(w => {
    const el = w.querySelector<HTMLInputElement | HTMLSelectElement>('input,select');
    if (!el) return;
    w.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(b => { b.disabled = stepTarget(el, +b.dataset.step!) === null; });
  });
}
export function stepField(btn: HTMLElement): void {
  const el = btn.closest('.stp')?.querySelector<HTMLInputElement | HTMLSelectElement>('input,select');
  if (!el) return;
  const v = stepTarget(el, +btn.dataset.step!);
  if (v === null) return;
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  syncSteppers();
}

export function syncDates(): void {
  syncSteppers();
  document.querySelectorAll<HTMLInputElement>('input[type=date]').forEach(i => {
    const span = i.parentElement?.querySelector<HTMLElement>('.dfmt');
    if (!span) return;
    const t = fmt(i.value);
    span.textContent = t || 'DD.MM.RRRR';
    span.classList.toggle('empty', !t);
  });
}

export function initDateFields(): void {
  document.querySelectorAll<HTMLInputElement>('input[type=date]').forEach(i => {
    if (i.parentElement?.classList.contains('dwrap')) return;
    const w = document.createElement('span');
    w.className = 'dwrap';
    i.replaceWith(w);
    w.append(i);
    const s = document.createElement('span');
    s.className = 'dfmt';
    s.setAttribute('aria-hidden', 'true');
    w.append(s);
    if (i.hasAttribute('data-nostep')) return;
    const stp = document.createElement('div');
    stp.className = 'stp';
    w.replaceWith(stp);
    stp.append(w);
    stp.insertAdjacentHTML('beforeend', stepBtns());
  });
  document.addEventListener('input', syncDates);
  document.addEventListener('change', syncDates);
  syncDates();
}
