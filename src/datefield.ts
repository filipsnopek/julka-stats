/** Dátumové polia ukazujú vždy DD.MM.RRRR (natívny výber ostáva, mení sa len zobrazený text). */
const fmt = (v: string): string => /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8)}.${v.slice(5, 7)}.${v.slice(0, 4)}` : '';

export function syncDates(): void {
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
  });
  document.addEventListener('input', syncDates);
  document.addEventListener('change', syncDates);
  syncDates();
}
