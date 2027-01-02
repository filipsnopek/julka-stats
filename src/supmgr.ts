import { SUPS, SUPS_ALL } from './icons.js';
import { ic } from './icons.js';
import { render } from './render.js';
import { applyState, mutate, refresh } from './sync.js';
import { toast } from './toast.js';
import { $, esc } from './util.js';

/** Ikony na výber pre nový doplnok alebo liek. */
const PICK = ['pill', 'g_ui_vitamind', 'g_ui_probiotika', 'g_ui_simetikon', 'g_ui_vitaminc', 'g_ui_sirup', 'g_ui_capik', 'g_ui_sprej', 'g_ui_krem', 'g_ui_caj', 'g_ui_kvapky', 'g_ui_lyzicka', 'g_ui_mlieko', 'g_ui_srdce', 'g_ui_hviezdicka', 'g_ockovanie', 'g_lekar'];
let picked = 'pill';

function listHtml(): string {
  return activeHtml() + hiddenHtml();
}
function hiddenHtml(): string {
  const hid = SUPS_ALL.filter(x => !SUPS.some(a => a.k === x.k));
  if (!hid.length) return '';
  return `<p class="sub suphidh">Skryté doplnky (${hid.length})</p>` + hid.map(x => `<div class="suphid"><span aria-hidden="true">${x.e}</span><span class="nm">${esc(x.n)}</span><button type="button" data-show="${esc(x.k)}" aria-label="Obnoviť ${esc(x.n)}">Obnoviť</button></div>`).join('');
}
function activeHtml(): string {
  return SUPS.map(x => `<div class="suprow" data-k="${esc(x.k)}"><button type="button" class="grab" data-grab="${esc(x.k)}" aria-label="Presunúť ${esc(x.n)}: potiahni, alebo použi šípky hore a dole">⠿</button><span aria-hidden="true">${x.e}</span><span class="nm">${esc(x.n)}</span><button type="button" data-rm="${esc(x.k)}" aria-label="Skryť ${esc(x.n)}">Skryť</button></div>`).join('')
    || '<p class="sub" style="margin:0">Zatiaľ žiadne doplnky.</p>';
}
function iconsHtml(): string {
  return PICK.map(k => `<button type="button" role="radio" aria-checked="${k === picked}" data-i="${k}">${ic(k)}</button>`).join('');
}
function paint(): void { $('supList').innerHTML = listHtml(); $('supIcons').innerHTML = iconsHtml(); }

export function paintSups(): void { picked = 'pill'; $<HTMLInputElement>('supNew').value = ''; paint(); }

function rowsOf(): HTMLElement[] { return [...$('supList').querySelectorAll<HTMLElement>('.suprow')]; }
function orderKeys(): string[] { return rowsOf().map(r => r.dataset.k!); }

/** Uloží nové poradie: najprv hneď v appke, potom na serveri. */
async function saveOrder(keys: string[], focusKey?: string): Promise<void> {
  if (keys.join() === SUPS.map(x => x.k).join()) return;
  SUPS.sort((a, b) => keys.indexOf(a.k) - keys.indexOf(b.k));
  render();
  const st = await mutate('orderSups', keys, () => refresh());
  if (st) { applyState(st); render(); }
  paint();
  if (focusKey) $('supList').querySelector<HTMLElement>(`[data-grab="${focusKey}"]`)?.focus();
}

function initDrag(): void {
  const list = $('supList');
  let row: HTMLElement | null = null;
  list.addEventListener('pointerdown', ev => {
    const g = (ev.target as HTMLElement).closest<HTMLElement>('.grab');
    if (!g) return;
    ev.preventDefault();
    row = g.closest<HTMLElement>('.suprow');
    if (!row) return;
    g.setPointerCapture(ev.pointerId);
    row.classList.add('drag');
  });
  list.addEventListener('pointermove', ev => {
    if (!row) return;
    row.style.transform = '';
    let moved = true;
    while (moved) {
      moved = false;
      const prev = row.previousElementSibling as HTMLElement | null, next = row.nextElementSibling as HTMLElement | null;
      if (prev?.classList.contains('suprow')) { const r = prev.getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { prev.before(row); moved = true; continue; } }
      if (next?.classList.contains('suprow')) { const r = next.getBoundingClientRect(); if (ev.clientY > r.top + r.height / 2) { next.after(row); moved = true; } }
    }
    const rr = row.getBoundingClientRect();
    row.style.transform = `translateY(${Math.round(ev.clientY - (rr.top + rr.height / 2))}px)`;
  });
  const end = (): void => {
    if (!row) return;
    row.style.transform = ''; row.classList.remove('drag'); row = null;
    void saveOrder(orderKeys());
  };
  list.addEventListener('pointerup', end);
  list.addEventListener('pointercancel', end);
  list.addEventListener('keydown', ev => {
    const g = (ev.target as HTMLElement).closest<HTMLElement>('.grab');
    if (!g || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
    ev.preventDefault();
    const r = g.closest<HTMLElement>('.suprow')!;
    if (ev.key === 'ArrowUp') { const p = r.previousElementSibling; if (p) p.before(r); else return; }
    else { const n = r.nextElementSibling; if (n) n.after(r); else return; }
    g.focus();
    void saveOrder(orderKeys(), g.dataset.grab);
  });
}

export function initSupMgr(): void {
  initDrag();
  $('supIcons').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-i]');
    if (b) { picked = b.dataset.i!; paint(); }
  });
  $('supList').addEventListener('click', async ev => {
    const sh = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-show]');
    if (sh) {
      const x = SUPS_ALL.find(v => v.k === sh.dataset.show);
      if (!x) return;
      sh.disabled = true;
      const st = await mutate('addSup', { name: x.n, icon: x.i }, () => refresh());
      if (st) { applyState(st); render(); paint(); toast('„' + x.n + '“ znova v ponuke'); } else sh.disabled = false;
      return;
    }
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-rm]');
    if (!b) return;
    b.disabled = true;
    const st = await mutate('removeSup', b.dataset.rm!, () => refresh());
    if (st) { applyState(st); render(); paint(); toast('Doplnok skrytý (história ostáva)'); } else b.disabled = false;
  });
  $('supMgrForm').addEventListener('submit', ev => {
    ev.preventDefault();
    const inp = $<HTMLInputElement>('supNew'), name = inp.value.trim();
    if (!name) { inp.focus(); return; }
    const norm = (v: string): string => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const low = norm(name.replace(/,/g, ' '));
    if (SUPS.some(x => norm(x.n) === low)) { toast('„' + name + '“ už v ponuke je'); inp.select(); return; }
    const back = SUPS_ALL.some(x => norm(x.n) === low);
    const btn = $<HTMLButtonElement>('supMgrAdd');
    btn.disabled = true;
    void mutate('addSup', { name, icon: picked }, () => refresh()).then(st => {
      btn.disabled = false;
      if (st) { applyState(st); render(); inp.value = ''; paint(); toast(back ? '„' + name + '“ už existoval, zapnutý znova' : name + ' pridaný'); }
    });
  });
}
