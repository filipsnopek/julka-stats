import { syncDates } from './datefield.js';
import { shortDate } from './growth.js';
import { ic } from './icons.js';
import { render } from './render.js';
import { S } from './state.js';
import { applyState, mutate, refresh } from './sync.js';
import { toast } from './toast.js';
import type { Food, FoodInput, FoodReact } from './types.js';
import { $, cleanTxt, esc, todayKey, uid } from './util.js';

const REACT: Record<FoodReact, { n: string; cls: string }> = {
  ok: { n: 'V poriadku', cls: 'ok' }, no: { n: 'Nechutilo', cls: '' },
  tummy: { n: 'Bruško', cls: 'warn' }, rash: { n: 'Vyrážka', cls: 'warn' },
};
const SUG = ['Mrkva', 'Tekvica', 'Zemiak', 'Jablko', 'Hruška', 'Banán', 'Brokolica', 'Cuketa', 'Batát', 'Ryža', 'Kuracie mäso', 'Karfiol', 'Hrášok', 'Broskyňa', 'Ovsené vločky', 'Jogurt'];
const norm = (v: string): string => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const fDlg = (): HTMLDialogElement => $<HTMLDialogElement>('fDlg');


/** Riadky príkrmov z daného dňa (do zoznamu záznamov na Dnes a v Histórii). Príkrm nemá čas, preto ide navrch. */
export function foodRows(day: string): string {
  return S.foods.filter(f => f.d === day).map(f => {
    const r = REACT[f.r] || REACT.ok, meta = [esc(f.who || ''), esc(f.note)].filter(Boolean).join(' · ');
    return `<li><button type="button" class="row${String(f.id).startsWith('tmp') ? ' pending' : ''}" data-editf="${esc(f.id)}"><span class="ico o" style="background:var(--feed-soft)">${ic('g_kasa')}</span>
      <span class="rmain"><b>${esc(f.name)}</b><small>príkrm${meta ? ' · ' + meta : ''}</small></span><span class="pill fr ${r.cls}">${r.n}</span></button></li>`;
  }).join('');
}

/** Pohľad Príkrmy v Štatistikách. */
export function statsP(): string {
  const list = [...S.foods].sort((a, b) => (a.d === b.d ? (a.id < b.id ? 1 : -1) : a.d < b.d ? 1 : -1));
  const names = new Set(list.map(f => norm(f.name)));
  const bad = list.filter(f => f.r === 'tummy' || f.r === 'rash').length;
  const rows = list.map(f => {
    const r = REACT[f.r] || REACT.ok;
    return `<li><button type="button" class="row${String(f.id).startsWith('tmp') ? ' pending' : ''}" data-editf="${esc(f.id)}"><span class="ico o" style="background:var(--feed-soft)">${ic('g_kasa')}</span>
      <span class="rmain"><b>${esc(f.name)}</b><small>${shortDate(f.d)}${f.note ? ' · ' + esc(f.note) : ''}</small></span>
      <span class="pill fr ${r.cls}">${r.n}</span></button></li>`;
  }).join('');
  return `<h2 style="margin-top:12px">Príkrmy</h2>
    <button type="button" class="btn primary block" data-addf>＋ Nová potravina</button>
    <div class="grid5" style="margin-top:12px;grid-template-columns:1fr 1fr"><div class="card stat"><small>Vyskúšané</small><b>${names.size}</b><span>${names.size === 1 ? 'potravina' : names.size >= 2 && names.size <= 4 ? 'potraviny' : 'potravín'}</span></div>
    <div class="card stat"><small>S reakciou</small><b>${bad}</b><span>bruško alebo vyrážka</span></div></div>
    ${list.length ? `<div class="card" style="margin-top:12px"><ul class="list">${rows}</ul></div>`
      : '<p class="sub" style="margin:14px 4px">Zatiaľ nič. Príkrmy sa zvyčajne začínajú okolo 6. mesiaca. Zapíš sem každú novú potravinu a ako ju dieťatko prijalo.</p>'}`;
}

/** Karta príkrmov na obrazovke Dnes (zobrazuje sa od 6. mesiaca). */
export function solidsCard(): string {
  const tk = todayKey(), list = S.foods;
  const names = new Set(list.map(f => norm(f.name)));
  const today = list.filter(f => f.d === tk);
  const last = [...list].sort((a, b) => (a.d === b.d ? (a.id < b.id ? 1 : -1) : a.d < b.d ? 1 : -1))[0];
  const dd = last ? Math.round((+new Date(tk) - +new Date(last.d)) / 864e5) : 0;
  const when = !last ? '' : dd <= 0 ? 'dnes' : dd === 1 ? 'včera' : 'pred ' + dd + ' dňami';
  const sub = last ? `Vyskúšané: ${names.size} · naposledy ${esc(last.name)} (${when})` : 'Zatiaľ nič vyskúšané';
  const chips = today.length ? `<div class="sol-chips">${today.map(f => `<button type="button" class="sol-chip ${REACT[f.r]?.cls || ''}" data-editf="${esc(f.id)}">${esc(f.name)}</button>`).join('')}</div>` : '';
  return `<div class="card solids"><div class="sol-h"><span class="ico o" style="background:var(--feed-soft)">${ic('g_kasa')}</span>
    <span class="rmain"><b>Príkrmy</b><small>${sub}</small></span>
    <button type="button" class="btn primary sm" data-addf>＋ Príkrm</button></div>${chips}</div>`;
}

function paintReact(): void {
  $('fR').innerHTML = (Object.keys(REACT) as FoodReact[]).map(k => `<button type="button" role="radio" aria-checked="${S.fr === k}" data-r="${k}">${REACT[k].n}</button>`).join('');
}
function paintSug(): void {
  const have = new Set(S.foods.map(f => norm(f.name)));
  $('fSug').innerHTML = SUG.filter(n => !have.has(norm(n))).slice(0, 10).map(n => `<button type="button" data-n="${esc(n)}">${esc(n)}</button>`).join('');
}

export function openFood(init: Partial<FoodInput>): void {
  S.fedit = init.id || null;
  S.fr = init.r || 'ok';
  $('fTitle').textContent = init.id ? 'Upraviť potravinu' : 'Nová potravina';
  $<HTMLInputElement>('fN').value = init.name || '';
  $<HTMLInputElement>('fD').value = init.d || todayKey();
  $<HTMLInputElement>('fNote').value = init.note || '';
  $('fErr').textContent = '';
  syncDates(); paintReact(); paintSug();
  $('fSug').hidden = !!init.id;
  $('fDel').hidden = !init.id; $('fDel').textContent = 'Zmazať záznam'; $('fDel').dataset.sure = '';
  fDlg().showModal();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export async function saveFood(ev: Event): Promise<void> {
  ev.preventDefault();
  const name = cleanTxt($<HTMLInputElement>('fN').value, 40), d = $<HTMLInputElement>('fD').value;
  if (!name) { $('fErr').textContent = 'Napíš názov potraviny.'; return; }
  if (!d) { $('fErr').textContent = 'Vyplň dátum.'; return; }
  const f: FoodInput = { d, name, r: S.fr, note: cleanTxt($<HTMLInputElement>('fNote').value, 200), who: S.who };
  const id = S.fedit, reopen = (): void => openFood(Object.assign({ id }, f));
  fDlg().close();
  if (id) {
    const old = S.foods.find(x => x.id === id);
    S.foods = S.foods.map(x => (x.id === id ? Object.assign({}, x, f) : x)); render();
    const st = await mutate('updateFood', Object.assign({ id }, f), () => { if (old) S.foods = S.foods.map(x => (x.id === id ? old : x)); render(); reopen(); });
    if (st) { applyState(st); render(); }
  } else {
    const tmp: Food = Object.assign({ id: 'tmpf' + (++S.tmpN) }, f) as Food;
    S.foods = [...S.foods, tmp]; render();
    const st = await mutate('addFood', Object.assign({ id: uid() }, f), () => { S.foods = S.foods.filter(x => x !== tmp); render(); reopen(); });
    if (st) { applyState(st); render(); toast(name + ' zapísané'); }
  }
}

export async function deleteFood(): Promise<void> {
  const b = $('fDel');
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Naozaj zmazať? Klepni znova'; return; }
  const id = S.fedit; fDlg().close();
  S.foods = S.foods.filter(x => x.id !== id); render();
  const st = await mutate('deleteFood', id, () => { void refresh(); });
  if (st) { applyState(st); render(); }
}

export function initFoods(): void {
  $('fCancel').onclick = () => fDlg().close();
  $('fDel').onclick = () => { void deleteFood(); };
  $('fR').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-r]');
    if (b) { S.fr = b.dataset.r as FoodReact; paintReact(); }
  });
  $('fSug').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-n]');
    if (b) $<HTMLInputElement>('fN').value = b.dataset.n!;
  });
}
