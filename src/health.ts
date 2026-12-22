import { syncDates } from './datefield.js';
import { statsP } from './foods.js';
import { viewSw } from './growth.js';
import { stage } from './stage.js';
import { ic } from './icons.js';
import { render } from './render.js';
import { S } from './state.js';
import { applyState, mutate, refresh } from './sync.js';
import { toast } from './toast.js';
import type { Health, HealthInput, HealthType, Tooth } from './types.js';
import { $, cleanTxt, dayKey, esc, todayKey, uid } from './util.js';

/* ===================== zuby ===================== */
/** Mliečne zuby, označenie FDI: 5x = horná pravá strana, 6x = horná ľavá, 7x = dolná ľavá, 8x = dolná pravá (pohľad zo strany dieťaťa). */
const T_KIND: Record<string, { n: string; up: string; lo: string }> = {
  '1': { n: 'stredný rezák', up: '8 – 12 mes.', lo: '6 – 10 mes.' },
  '2': { n: 'bočný rezák', up: '9 – 13 mes.', lo: '10 – 16 mes.' },
  '3': { n: 'špičák', up: '16 – 23 mes.', lo: '16 – 23 mes.' },
  '4': { n: 'prvá stolička', up: '13 – 19 mes.', lo: '14 – 18 mes.' },
  '5': { n: 'druhá stolička', up: '25 – 33 mes.', lo: '23 – 31 mes.' },
};
const T_SIDE: Record<string, string> = { '5': 'horný pravý', '6': 'horný ľavý', '7': 'dolný ľavý', '8': 'dolný pravý' };
const UP = ['55', '54', '53', '52', '51', '61', '62', '63', '64', '65'];
const LO = ['85', '84', '83', '82', '81', '71', '72', '73', '74', '75'];
export const toothLabel = (c: string): string => toothName(c);
const toothName = (c: string): string => `${T_SIDE[c[0]]} ${T_KIND[c[1]].n}`;
const toothTyp = (c: string): string => (c[0] === '5' || c[0] === '6' ? T_KIND[c[1]].up : T_KIND[c[1]].lo);
const tDlg = (): HTMLDialogElement => $<HTMLDialogElement>('tDlg');
const dmShort = (d: string): string => `${+d.slice(8, 10)}.${+d.slice(5, 7)}.`;
const dmy = (d: string): string => `${+d.slice(8, 10)}. ${+d.slice(5, 7)}. ${d.slice(0, 4)}`;

function toothBtn(c: string): string {
  const t = S.teeth.find(x => x.code === c);
  return `<button type="button" class="tt${t ? ' on' : ''}" data-tooth="${c}" aria-label="${esc(toothName(c))}${t ? ', prerezaný ' + dmy(t.d) : ''}">
    <span class="ti">${ic('g_zubok')}</span><b>${t ? dmShort(t.d) : '·'}</b></button>`;
}

/** Pohľad Zuby v Štatistikách. */
export function statsZ(): string {
  const n = S.teeth.length;
  const sorted = [...S.teeth].sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  const rows = sorted.map(t => `<li><button type="button" class="row" data-tooth="${t.code}"><span class="ico o" style="background:var(--feed-soft)">${ic('g_zubok')}</span>
    <span class="rmain"><b>${esc(toothName(t.code))}</b><small>${dmy(t.d)}${t.note ? ' · ' + esc(t.note) : ''}</small></span></button></li>`).join('');
  return `<h2 style="margin-top:12px">Zuby</h2>
    <div class="card stat"><small>Prerezané</small><b>${n} z 20</b><span>mliečnych zubov</span></div>
    <div class="card teeth" style="margin-top:12px">
      <p class="tlab">Horné zuby</p><div class="trow">${UP.map(toothBtn).join('')}</div>
      <p class="tlab">Dolné zuby</p><div class="trow">${LO.map(toothBtn).join('')}</div>
      <p class="sub" style="margin:10px 4px 0">Klepni na zub a zapíš, kedy sa prerezal.</p>
      <p class="fine" style="margin:6px 4px 0">Prerezávanie je veľmi individuálne, rozdiely o niekoľko mesiacov sú bežné. Veky v dialógu sú orientačné.</p>
    </div>
    ${rows ? `<h2>Poradie prerezania</h2><div class="card"><ul class="list">${rows}</ul></div>` : ''}`;
}

export function openTooth(code: string): void {
  if (!T_KIND[code[1]] || !T_SIDE[code[0]]) return;
  const t = S.teeth.find(x => x.code === code);
  S.tedit = code;
  $('tTitle').textContent = toothName(code);
  $('tSub').textContent = 'Zvyčajne sa prerezáva v ' + toothTyp(code) + ' života (orientačne).';
  $<HTMLInputElement>('tD').value = t ? t.d : todayKey();
  $<HTMLInputElement>('tNote').value = t ? t.note : '';
  $('tErr').textContent = '';
  $('tDel').hidden = !t; $('tDel').textContent = 'Odstrániť záznam'; $('tDel').dataset.sure = '';
  syncDates(); tDlg().showModal();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export async function saveTooth(ev: Event): Promise<void> {
  ev.preventDefault();
  const code = S.tedit, d = $<HTMLInputElement>('tD').value;
  if (!code) return;
  if (!d) { $('tErr').textContent = 'Vyplň dátum.'; return; }
  const t: Tooth = { code, d, note: cleanTxt($<HTMLInputElement>('tNote').value, 200) };
  const old = S.teeth;
  tDlg().close();
  S.teeth = [...old.filter(x => x.code !== code), t]; render();
  const st = await mutate('setTooth', t, () => { S.teeth = old; render(); openTooth(code); });
  if (st) { applyState(st); render(); toast(toothName(code) + ' zapísaný'); }
}

async function clearToothDlg(): Promise<void> {
  const b = $('tDel');
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Naozaj odstrániť? Klepni znova'; return; }
  const code = S.tedit; tDlg().close();
  if (!code) return;
  S.teeth = S.teeth.filter(x => x.code !== code); render();
  const st = await mutate('clearTooth', code, () => { void refresh(); });
  if (st) { applyState(st); render(); }
}

/* ===================== očkovania a prehliadky ===================== */
/** Odporúčané termíny: [od, do] vo vekových mesiacoch dieťaťa. Zdroj: očkovací kalendár ÚVZ SR 2025 a vyhláška o preventívnych prehliadkach. */
interface Rec { key: string; name: string; t: HealthType; from: number; to: number; when: string }
const RECS: Rec[] = [
  { key: 'hexa1', name: 'Hexavakcína + pneumokok, 1. dávka', t: 'v', from: 2, to: 3, when: '2. mesiac života' },
  { key: 'hexa2', name: 'Hexavakcína + pneumokok, 2. dávka', t: 'v', from: 3, to: 4, when: '3. mesiac života' },
  { key: 'hexa3', name: 'Hexavakcína + pneumokok, 3. dávka', t: 'v', from: 5, to: 6, when: '5. mesiac života' },
  { key: 'hexa4', name: 'Hexavakcína + pneumokok, 4. dávka', t: 'v', from: 12, to: 13, when: '12. mesiac života' },
  { key: 'mmr1', name: 'MMR (osýpky, mumps, ružienka), 1. dávka', t: 'v', from: 14, to: 18, when: '15. – 18. mesiac života' },
  { key: 'mmr2', name: 'MMR, 2. dávka', t: 'v', from: 48, to: 60, when: '5. rok života' },
  { key: 'p9', name: '9. preventívna prehliadka', t: 'p', from: 10, to: 12, when: '11. – 12. mesiac života' },
  { key: 'p10', name: 'Prehliadka v 15. mesiaci', t: 'p', from: 14, to: 18, when: '15. mesiac života' },
];
const REC_MAP = new Map(RECS.map(r => [r.key, r]));
const hDlg = (): HTMLDialogElement => $<HTMLDialogElement>('hDlg');
const H_ICON: Record<HealthType, string> = { v: 'g_ui_srdce', p: 'g_ui_srdce', o: 'g_ui_srdce' };

function addMonths(b: string, n: number): string {
  const y = +b.slice(0, 4), m = +b.slice(5, 7) - 1, d = +b.slice(8, 10);
  const t = new Date(y, m + n, 1), last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return dayKey(new Date(t.getFullYear(), t.getMonth(), Math.min(d, last)));
}
const dDiff = (a: string, b: string): number => Math.round((+new Date(a) - +new Date(b)) / 864e5);

type HSt = 'done' | 'now' | 'soon' | 'later' | 'late';
const H_LAB: Record<HSt, string> = { done: 'Hotové', now: 'Teraz', soon: 'Čoskoro', later: 'Neskôr', late: 'Po termíne' };
function recState(r: Rec, rec?: Health): HSt {
  if (rec) return 'done';
  const b = S.growth.settings?.birth;
  if (!b) return 'later';
  const tk = todayKey(), from = addMonths(b, r.from), to = addMonths(b, r.to);
  if (tk > to) return 'late';
  if (tk >= from) return 'now';
  return dDiff(from, tk) <= 7 ? 'soon' : 'later';
}
function recRow(r: Rec): string {
  const rec = S.health.find(h => h.key === r.key);
  const st = recState(r, rec);
  const attr = rec ? `data-edith="${esc(rec.id)}"` : `data-keyh="${r.key}"`;
  const sub = rec ? dmy(rec.d) + (rec.note ? ' · ' + esc(rec.note) : '') : r.when;
  return `<li><button type="button" class="row${rec && String(rec.id).startsWith('tmp') ? ' pending' : ''}" ${attr}><span class="ico o" style="background:var(--feed-soft)">${ic(H_ICON[r.t])}</span>
    <span class="rmain"><b>${esc(r.name)}</b><small>${sub}</small></span><span class="pill hst ${st}">${H_LAB[st]}</span></button></li>`;
}
function freeRow(h: Health): string {
  return `<li><button type="button" class="row${String(h.id).startsWith('tmp') ? ' pending' : ''}" data-edith="${esc(h.id)}"><span class="ico o" style="background:var(--feed-soft)">${ic(H_ICON[h.t])}</span>
    <span class="rmain"><b>${esc(h.name)}</b><small>${dmy(h.d)}${h.note ? ' · ' + esc(h.note) : ''}</small></span></button></li>`;
}
const byDate = (a: Health, b: Health): number => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0);

/** Pohľad Zdravie v Štatistikách. */
export function statsH(): string {
  const vac = RECS.filter(r => r.t === 'v').map(recRow).join('');
  const pre = RECS.filter(r => r.t === 'p').map(recRow).join('');
  const b = S.growth.settings?.birth;
  const p1 = S.health.filter(h => h.t === 'p' && (!b || h.d < addMonths(b, 12))).length;
  const freeP = S.health.filter(h => h.t === 'p' && !REC_MAP.has(h.key)).sort(byDate).map(freeRow).join('');
  const freeV = S.health.filter(h => h.t === 'v' && !REC_MAP.has(h.key)).sort(byDate).map(freeRow).join('');
  const other = S.health.filter(h => h.t === 'o').sort(byDate).map(freeRow).join('');
  return `<h2 style="margin-top:12px">Očkovanie</h2>
    <div class="card"><ul class="list">${vac}${freeV}</ul></div>
    <button type="button" class="btn block" data-addh="o" style="margin-top:10px">＋ Iné očkovanie alebo záznam</button>
    <h2>Preventívne prehliadky</h2>
    <p class="sub" style="margin:0 4px 8px">Zapísané v 1. roku: <b>${p1} z 9</b></p>
    <div class="card"><ul class="list">${pre}${freeP}</ul></div>
    <button type="button" class="btn primary block" data-addh="p" style="margin-top:10px">＋ Prehliadka</button>
    ${other ? `<h2>Ostatné záznamy</h2><div class="card"><ul class="list">${other}</ul></div>` : ''}
    <p class="fine">Odporúčania sú orientačné: hexavakcína je nastavená na 4 dávky (2., 3., 5. a 12. mesiac) podľa pediatra, ostatné podľa očkovacieho kalendára ÚVZ SR (2025) a zákona o preventívnych prehliadkach. V 1. roku má dieťa nárok na 9 prehliadok (aspoň 3 v prvých troch mesiacoch). Presné termíny určí pediater, môžu sa líšiť a menia sa.</p>`;
}

export function openHealth(init: Partial<HealthInput>): void {
  const key = init.key || '', r = REC_MAP.get(key);
  S.hedit = init.id || null; S.hkey = key; S.ht = init.t || 'o';
  $('hTitle').textContent = r ? r.name : init.id ? 'Upraviť záznam' : S.ht === 'p' ? 'Nová prehliadka' : 'Nový záznam';
  $('hSub').textContent = r ? 'Odporúčaný termín: ' + r.when + '.' : '';
  $('hSub').hidden = !r;
  $<HTMLInputElement>('hN').value = r ? r.name : init.name || '';
  $('hNf').hidden = !!r;
  $<HTMLInputElement>('hD').value = init.d || todayKey();
  $<HTMLInputElement>('hNote').value = init.note || '';
  $('hErr').textContent = '';
  $('hDel').hidden = !init.id; $('hDel').textContent = 'Zmazať záznam'; $('hDel').dataset.sure = '';
  syncDates(); hDlg().showModal();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export async function saveHealth(ev: Event): Promise<void> {
  ev.preventDefault();
  const r = REC_MAP.get(S.hkey), d = $<HTMLInputElement>('hD').value;
  const name = r ? r.name : cleanTxt($<HTMLInputElement>('hN').value, 60);
  if (!name) { $('hErr').textContent = 'Napíš názov.'; return; }
  if (!d) { $('hErr').textContent = 'Vyplň dátum.'; return; }
  const h: HealthInput = { d, t: S.ht, key: S.hkey, name, note: cleanTxt($<HTMLInputElement>('hNote').value, 200) };
  const id = S.hedit, reopen = (): void => openHealth(Object.assign({ id: id || undefined }, h));
  hDlg().close();
  if (id) {
    const old = S.health.find(x => x.id === id);
    S.health = S.health.map(x => (x.id === id ? Object.assign({}, x, h) : x)); render();
    const st = await mutate('updateHealth', Object.assign({ id }, h), () => { if (old) S.health = S.health.map(x => (x.id === id ? old : x)); render(); reopen(); });
    if (st) { applyState(st); render(); }
  } else {
    const tmp: Health = Object.assign({ id: 'tmph' + (++S.tmpN) }, h) as Health;
    S.health = [...S.health, tmp]; render();
    const st = await mutate('addHealth', Object.assign({ id: uid() }, h), () => { S.health = S.health.filter(x => x !== tmp); render(); reopen(); });
    if (st) { applyState(st); render(); toast('Zapísané'); }
  }
}

async function deleteHealthDlg(): Promise<void> {
  const b = $('hDel');
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Naozaj zmazať? Klepni znova'; return; }
  const id = S.hedit; hDlg().close();
  S.health = S.health.filter(x => x.id !== id); render();
  const st = await mutate('deleteHealth', id, () => { void refresh(); });
  if (st) { applyState(st); render(); }
}

export function initHealth(): void {
  $('tCancel').onclick = () => tDlg().close();
  $('tDel').onclick = () => { void clearToothDlg(); };
  $('hCancel').onclick = () => hDlg().close();
  $('hDel').onclick = () => { void deleteHealthDlg(); };
}

export const showSolids = (): boolean => stage() !== 'baby' || S.foods.length > 0;
export const showTeeth = (): boolean => showSolids() || S.teeth.length > 0;

/** Pripomienka na Dnes: najbližšie očkovania a prehliadky (teraz, do 7 dní vopred alebo po termíne). */
export function healthReminder(): string {
  const due = RECS.filter(r => !S.health.some(h => h.key === r.key)).map(r => ({ r, s: recState(r) })).filter(x => x.s === 'now' || x.s === 'soon' || x.s === 'late');
  if (!due.length) return '';
  due.sort((a, b) => a.r.from - b.r.from);
  const rows = due.slice(0, 2).map(({ r, s }) => `<button type="button" class="remrow" data-gohv="h"><span class="ico o" style="background:var(--feed-soft)">${ic('g_ui_srdce')}</span>
    <span class="rmain"><b>${esc(r.name)}</b><small>odporúčané: ${r.when}</small></span><span class="pill hst ${s}">${H_LAB[s]}</span></button>`).join('');
  return `<div class="card reminder"><div class="remh">Zdravie</div>${rows}</div>`;
}

/** Prepínač pohľadov záložky Vývoj. */
export function devSw(): string {
  const opts: [string, string, string][] = [['r', 'Rast', 'ruler'], ['m', 'Míľniky', 'g_ui_milniky']];
  if (showSolids()) opts.push(['p', stage() === 'toddler' ? 'Jedlo' : 'Príkrmy', 'spoon']);
  if (showTeeth()) opts.push(['z', 'Zuby', 'g_zubok']);
  const ok = opts.some(o => o[0] === S.dview);
  return viewSw('data-dv', opts, ok ? S.dview : 'r', 4);
}
/** Záložka Vývoj: pohľady Príkrmy a Zuby (Rast a Míľniky majú vlastné moduly). */
export function renderDev(): void {
  const ok = (S.dview === 'p' && showSolids()) || (S.dview === 'z' && showTeeth());
  if (!ok) S.dview = 'r';
  $('p-dev').innerHTML = devSw() + (S.dview === 'p' ? statsP() : statsZ());
}
/** Záložka Zdravie: očkovanie a prehliadky. */
export function renderHealth(): void { $('p-health').innerHTML = statsH(); }
