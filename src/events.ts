import { growBars, markFresh } from './anim.js';
import { stepField } from './datefield.js';
import { askSup, deleteCurrent, dlg, logSup, openAdd, openForm, saveForm, setMl, setType } from './form.js';
import { clearTip, deleteG, gDlg, growthRows, openG, renderGrowth, saveG, selectPoint } from './growth.js';
import { ic } from './icons.js';
import { initSupMgr } from './supmgr.js';
import { initSettings, openSettings } from './settings.js';
import { copyYesterday, initFoods, openFood, saveFood } from './foods.js';
import { initHealth, openHealth, openTooth, saveHealth, saveTooth } from './health.js';
import { M_CATS, showCat, M_ICONS, M_ICON_NAME, deleteM, mDlg, openM, pickIcon, renderMs, saveM } from './milestones.js';
import { closeFab, render, tickAgo } from './render.js';
import { S } from './state.js';
import { dismissStageNotice, stage } from './stage.js';
import type { Tab } from './state.js';
import { drawCharts, drawStatsCharts, renderStats, setSv } from './stats.js';
import { refresh } from './sync.js';
import { runToastAction } from './toast.js';
import { all, lastOf } from './today.js';
import type { EntryType, SupKey } from './types.js';
import { $, CHIPS, cleanTxt, store, todayKey } from './util.js';
import { askName, showWho } from './who.js';

/* ---------- udalosti ---------- */
/** Element, na ktorý sa kliklo (null, ak cieľ nie je element). */
const targetEl = (ev: Event): Element | null => (ev.target instanceof Element ? ev.target : null);

document.addEventListener('click', ev => {
  const sb = targetEl(ev)?.closest<HTMLElement>('[data-step]');
  if (sb) { ev.preventDefault(); stepField(sb); return; }
  const fb = targetEl(ev)?.closest('[data-fab]');
  if (fb) { const f = $('fab'), open = !f.classList.contains('open'); f.classList.toggle('open', open); fb.setAttribute('aria-expanded', String(open)); return; }
  closeFab();
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeFab(); });

document.addEventListener('click', ev => {
  const t = targetEl(ev)?.closest<HTMLElement>('[data-tab],[data-add],[data-edit],[data-day],[data-addg],[data-editg],[data-gall],[data-addm],[data-editm],[data-gv],[data-sv],[data-ct],[data-per],[data-st],[data-dv],[data-gohv],[data-hs],[data-addf],[data-editf],[data-copyf],[data-tooth],[data-addh],[data-edith],[data-keyh],[data-sup],[data-setsup],[data-msall],[data-hmore],[data-stset],[data-stok],[data-rt],#toastAct,#more');
  if (!t) return;
  if (t.id === 'toastAct') { runToastAction(); return; }
  if (t.dataset.rt !== undefined) {
    let txt = t.dataset.rt || '';
    const svg = t.closest<SVGSVGElement>('svg.ringsvg'), m = svg?.getScreenCTM();
    if (svg && m) { // najbližšia bodka k ťuknutiu (väčšia dotyková plocha)
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const q = pt.matrixTransform(m.inverse());
      let best = t.tagName === 'path' ? 9 : 22;
      svg.querySelectorAll<SVGCircleElement>('circle[data-d]').forEach(c => { const d = Math.hypot(+c.getAttribute('cx')! - q.x, +c.getAttribute('cy')! - q.y); if (d < best) { best = d; txt = c.dataset.rt || ''; } });
    }
    const p = $('rtip'); if (p) p.textContent = txt; store('rtSeen', '1'); return;
  }
  if (t.dataset.stok !== undefined) { dismissStageNotice(); render(); return; }
  if (t.dataset.stset !== undefined) { dismissStageNotice(); render(); openSettings(); return; }
  if (t.dataset.hmore !== undefined) { ev.preventDefault(); const m = t.closest('.hero')?.querySelector<HTMLElement>('.h2more'); if (m) { const closed = m.classList.toggle('closed'); m.toggleAttribute('inert', closed); t.setAttribute('aria-expanded', String(!closed)); store('heroMore', closed ? '0' : '1'); } return; }
  if (t.dataset.gall) { const k = t.dataset.gall; S.gAll = Object.assign({}, S.gAll, { [k]: !S.gAll?.[k] }); render(); return; }
  if (t.dataset.msall) { S.msAll = !S.msAll; renderMs(); }
  else if (t.dataset.setsup !== undefined) { openSettings(); document.querySelectorAll('#setSheet details.setsec').forEach(d => { (d as HTMLDetailsElement).open = d.id === 'setSupSec'; }); $('setSupSec').scrollIntoView({ block: 'nearest' }); }
  else if (t.dataset.sup) { askSup(t.dataset.sup as SupKey); }
  else if (t.dataset.tab) { markFresh(); S.tab = t.dataset.tab as Tab; render(); window.scrollTo(0, 0); }
  else if (t.dataset.add) { openAdd(t.dataset.add as EntryType); }
  else if (t.dataset.edit) {
    const e = all().find(x => x.id === t.dataset.edit);
    if (!e || String(e.id).startsWith('tmp')) return;
    openForm({ id: e.id, type: e.type, ml: e.ml, sup: e.sup, date: e.t.slice(0, 10), time: e.t.slice(11), note: e.note });
  }
  else if (t.dataset.gv) { markFresh(); S.gview = t.dataset.gv as 'w' | 'l'; S.gsel = null; renderGrowth(); }
  else if (t.dataset.st) { S.stab = t.dataset.st as 'd' | 't'; renderStats(); }
  else if (t.dataset.per) { S.per = t.dataset.per as 'w' | 'm'; renderStats(); }
  else if (t.dataset.ct) { S.ctab = t.dataset.ct as 'p' | 'k' | 'd'; renderStats(); }
  else if (t.dataset.sv) { markFresh(); setSv(t.dataset.sv as 'k' | 's' | 'd' | 'j'); renderStats(); }
  else if (t.dataset.gohv) { markFresh(); if (t.dataset.gohv === 'p') { S.tab = 'dev'; S.dview = 'p'; } else S.tab = 'health'; render(); window.scrollTo(0, 0); }
  else if (t.dataset.dv) { markFresh(); S.dview = t.dataset.dv as 'r' | 'm' | 'p' | 'z'; render(); }
  else if (t.dataset.copyf !== undefined) { void copyYesterday(+t.dataset.copyf); }
  else if (t.dataset.addf !== undefined) { openFood(t.dataset.addf ? { d: todayKey(), t: t.dataset.addf } : { d: todayKey() }); }
  else if (t.dataset.editf) { const f = S.foods.find(x => x.id === t.dataset.editf); if (f) openFood(f); }
  else if (t.dataset.tooth) { openTooth(t.dataset.tooth); }
  else if (t.dataset.keyh) { openHealth({ key: t.dataset.keyh, t: t.dataset.keyh.startsWith('p') ? 'p' : 'v' }); }
  else if (t.dataset.addh) { openHealth({ t: t.dataset.addh as 'p' | 'o' }); }
  else if (t.dataset.edith) { const h = S.health.find(x => x.id === t.dataset.edith); if (h) openHealth(h); }
  else if (t.dataset.addm) { openM({ d: todayKey() }); }
  else if (t.dataset.editm) { const m = S.ms.find(x => x.id === t.dataset.editm); if (m) openM(m); }
  else if (t.dataset.addg) { openG({ d: todayKey() }); }
  else if (t.dataset.editg) {
    const r = growthRows().find(x => x.id === t.dataset.editg);
    if (!r || String(r.id).startsWith('tmp')) return;
    openG({ id: r.id, d: r.d, w: r.w, l: r.l, note: r.note });
  }
  else if (t.dataset.day) { const k = t.dataset.day; if (S.open.has(k)) S.open.delete(k); else S.open.add(k); renderStats(); }
});

document.addEventListener('click', ev => {
  const box = targetEl(ev)?.closest<HTMLElement>('.charts [id^=gc]');
  const svg = box && box.querySelector('svg');
  if (box && svg) { // vyberie najbližší bod k miestu klepnutia (body v grafe sú husto vedľa seba)
    const r = svg.getBoundingClientRect(), x = (ev as MouseEvent).clientX - r.left, y = (ev as MouseEvent).clientY - r.top;
    let best: SVGElement | null = null, bd = 28;
    box.querySelectorAll<SVGElement>('.hit').forEach(h => {
      const d = Math.hypot(+h.getAttribute('cx')! - x, +h.getAttribute('cy')! - y);
      if (d < bd) { bd = d; best = h; }
    });
    if (best) { selectPoint(best); return; }
  }
  if (S.gsel && !targetEl(ev)?.closest('.gtip')) clearTip();
});

document.addEventListener('keydown', ev => {
  const t = ev.target;
  if ((ev.key === 'Enter' || ev.key === ' ') && t instanceof SVGElement && t.classList.contains('hit')) { ev.preventDefault(); selectPoint(t); }
});

document.addEventListener('change', ev => {
  const t = ev.target as HTMLInputElement | HTMLSelectElement;
  if (t.id === 'monthSel') { markFresh(); S.month = t.value; S.per = 'm'; renderStats(); }
  if (t.id === 'chDay' && t.value) { markFresh(); S.chartDay = t.value; drawCharts(); growBars($('ch3')); }
});

/** Odosielanie formulára: tlačidlo je počas ukladania neaktívne a točí sa v ňom kolieska (žiadne dvojité záznamy). */
function guarded(formId: string, fn: (ev: Event) => Promise<void> | void): void {
  const form = $<HTMLFormElement>(formId), dlgEl = form.closest('dialog');
  let running = false;
  form.addEventListener('submit', ev => {
    if (running) { ev.preventDefault(); return; }
    const btn = (ev as SubmitEvent).submitter as HTMLButtonElement | null ?? form.querySelector<HTMLButtonElement>('button[type=submit]');
    running = true; btn?.classList.add('busy'); if (btn) btn.disabled = true;
    const release = (): void => {
      if (!running) return;
      running = false; btn?.classList.remove('busy'); if (btn) btn.disabled = false;
      dlgEl?.removeEventListener('close', release);
    };
    dlgEl?.addEventListener('close', release);   // formulár sa zavrel (zápis ide na pozadí) → uvoľni
    Promise.resolve(fn(ev)).finally(release);
  });
}
guarded('form', saveForm);
guarded('gForm', saveG);
guarded('mForm', saveM);
$('mCancel').onclick = () => mDlg.close();
$('mDel').onclick = deleteM;
mDlg.addEventListener('click', ev => { if (ev.target === mDlg) mDlg.close(); });
$('mIcons').innerHTML = M_ICONS.map(k => `<button type="button" role="radio" aria-checked="false" data-ic="${k}" aria-label="${M_ICON_NAME[k]||k}" title="${M_ICON_NAME[k]||k}">${ic(k)}</button>`).join('');
$('mCats').innerHTML = M_CATS.map(c => `<button type="button" role="tab" aria-selected="false" data-c="${c[0]}">${c[0]}</button>`).join('');
$('mCats').addEventListener('click', ev => { const b = targetEl(ev)?.closest<HTMLButtonElement>('button'); if (b) showCat(b.dataset.c!); });
$('mIcons').addEventListener('click', ev => { const b = targetEl(ev)?.closest<HTMLButtonElement>('button'); if (b) pickIcon(b.dataset.ic!); });
$('mSug').addEventListener('click', ev => {
  const b = targetEl(ev)?.closest<HTMLButtonElement>('button');
  if (b) { $<HTMLInputElement>('mT').value = b.dataset.t!; pickIcon(b.dataset.k!); }
});
$('gCancel').onclick = () => gDlg.close();
$('gDel').onclick = deleteG;
gDlg.addEventListener('click', ev => { if (ev.target === gDlg) gDlg.close(); });
$('cancel').onclick = () => dlg.close();
$('del').onclick = deleteCurrent;
document.querySelectorAll<HTMLInputElement>('input[name=type]').forEach(r => r.addEventListener('change', () => {
  setType(r.value as EntryType);
  if (r.value === 'k' && !$<HTMLInputElement>('ml').value) { const lf = lastOf(all(), 'k'); setMl((lf && lf.ml) || 80); }
}));
$('chips').innerHTML = CHIPS.map(v => `<button type="button" data-v="${v}" aria-pressed="false">${v}</button>`).join('');
$('sups').addEventListener('click', ev => {
  const b = targetEl(ev)?.closest<HTMLElement>('.sup');
  if (b) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
});
$('chips').addEventListener('click', ev => { const b = targetEl(ev)?.closest<HTMLButtonElement>('button'); if (b) setMl(+b.dataset.v!); });
const mlIn = $<HTMLInputElement>('ml');
mlIn.addEventListener('input', () => setMl(mlIn.value));
$('mlMinus').onclick = () => setMl(Math.max(1, Math.round(+mlIn.value || 0) - 1));
$('mlPlus').onclick = () => setMl(Math.min(500, Math.round(+mlIn.value || 0) + 1));
dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
const supDlg = $<HTMLDialogElement>('supDlg');
initSupMgr();
initSettings();
initFoods();
initHealth();
guarded('fForm', saveFood);
guarded('tForm', saveTooth);
guarded('hForm', saveHealth);
$('supCancel').onclick = () => supDlg.close();
supDlg.addEventListener('click', ev => { if (ev.target === supDlg) supDlg.close(); });
$('supForm').addEventListener('submit', () => { void logSup(supDlg.dataset.k as SupKey); });
$('sync').onclick = () => void refresh(true);
$('who').onclick = askName;
$('gear').onclick = openSettings;
$('nameCancel').onclick = () => $<HTMLDialogElement>('nameDlg').close();
$('nameForm').addEventListener('submit', () => {
  const v = cleanTxt($<HTMLInputElement>('nameIn').value, 30);
  if (!v) return;
  S.who = v; store('who', v); showWho();
});
window.addEventListener('resize', () => {
  clearTimeout(window._rz);
  window._rz = window.setTimeout(() => {
    if (S.loaded) { if (S.tab === 'hist') drawStatsCharts(); else if (S.tab === 'dev' && S.dview === 'r') renderGrowth(); }
  }, 150);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { void refresh(); tickAgo(); } });
setInterval(() => {
  if (!document.hidden) { tickAgo(); if (!dlg.open && !gDlg.open && !mDlg.open) void refresh(); }
}, 30000);

/* Potiahnutie doľava/doprava prepína kategóriu v Histórii (Jedlo, Mlieko/Kŕmenie, Stolica, Doplnky). */
{
  let sx = 0, sy = 0, ok = false;
  document.addEventListener('touchstart', ev => {
    const t = ev.target instanceof Element ? ev.target : null, p = ev.touches[0];
    ok = ev.touches.length === 1 && S.tab === 'hist' && !!t?.closest('#p-stats') && !t.closest('input,select,textarea,.gtip,svg [data-rt],.ctabs,.vsw');
    sx = p.clientX; sy = p.clientY;
  }, { passive: true });
  document.addEventListener('touchend', ev => {
    if (!ok) return; ok = false;
    const p = ev.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    const order: ('j' | 'k' | 's' | 'd')[] = stage() === 'toddler' ? ['j', 'k', 's', 'd'] : ['k', 's', 'd'];
    const i = order.indexOf(S.sview), j = i + (dx < 0 ? 1 : -1);
    if (i < 0 || j < 0 || j >= order.length) return;
    markFresh(); setSv(order[j]); renderStats(); window.scrollTo(0, 0);
  }, { passive: true });
}
