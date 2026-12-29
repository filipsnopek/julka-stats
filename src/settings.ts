import { call } from './api.js';
import { render } from './render.js';
import { S } from './state.js';
import { applyState, mutate, refresh } from './sync.js';
import { paintSups } from './supmgr.js';
import { toast } from './toast.js';
import { $, errMsg } from './util.js';
import { askName, markTheme } from './who.js';
import { getStageMode, setStageMode, type StageMode } from './stage.js';
import type { AppState } from './types.js';
import { syncDates } from './datefield.js';
import { paintPerf, perfClear, perfText } from './perf.js';

function fillBaby(): void {
  const st = S.growth.settings || {};
  $<HTMLInputElement>('setName').value = st.name || '';
  $<HTMLInputElement>('setBirth').value = st.birth || '';
  $<HTMLInputElement>('setBw').value = st.bw != null ? String(st.bw) : '';
  $<HTMLInputElement>('setBl').value = st.bl != null ? String(st.bl) : '';
  syncDates();
}
function markStage(): void { document.querySelectorAll<HTMLElement>('#stageSel button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.st === getStageMode()))); }

export function openSettings(): void {
  markStage();
  fillBaby();
  paintSups();
  markTheme();
  $('setWho').textContent = (S.who || '?') + ' · zmeniť meno';
  $<HTMLDialogElement>('setDlg').showModal();
  paintPerf();
}

export function initSettings(): void {
  document.querySelectorAll<HTMLElement>('#stageSel button').forEach(b => b.onclick = () => { setStageMode(b.dataset.st as StageMode); markStage(); render(); });
  $('perfSec').addEventListener('toggle', paintPerf);
  $('perfClear').onclick = () => { perfClear(); paintPerf(); };
  $('perfCopy').onclick = () => { void navigator.clipboard?.writeText(perfText()).then(() => toast('Skopírované'), () => toast('Kopírovanie sa nepodarilo')); };
  $('setClose').onclick = () => $<HTMLDialogElement>('setDlg').close();
  $('setWho').onclick = () => { $<HTMLDialogElement>('setDlg').close(); askName(); };
  $('setBaby').addEventListener('submit', ev => {
    ev.preventDefault();
    const num = (id: string): number | null => { const v = $<HTMLInputElement>(id).value.trim(); return v === '' ? null : Number(v.replace(',', '.')); };
    const bw = num('setBw'), bl = num('setBl');
    if (bw !== null && (!isFinite(bw) || bw < 500 || bw > 8000)) { toast('Pôrodná hmotnosť musí byť 500 – 8000 g'); return; }
    if (bl !== null && (!isFinite(bl) || bl < 20 || bl > 80)) { toast('Pôrodná dĺžka musí byť 20 – 80 cm'); return; }
    const btn = $<HTMLButtonElement>('setBabyOk');
    btn.disabled = true;
    const payload = { name: $<HTMLInputElement>('setName').value.trim(), birth: $<HTMLInputElement>('setBirth').value, bw, bl };
    void mutate('updateSettings', payload, () => refresh()).then(st => {
      btn.disabled = false;
      if (st) { applyState(st); render(); toast('Údaje uložené'); }
    });
  });
  $('bkNow').onclick = async () => {
    const b = $<HTMLButtonElement>('bkNow');
    b.disabled = true; b.textContent = 'Pripravujem…';
    try {
      const st = await call<Record<string, unknown>>('getState', undefined);
      delete st.me;
      const d = new Date(), p2 = (n: number): string => String(n).padStart(2, '0');
      const day = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
      const blob = new Blob([JSON.stringify({ app: 'julkine-statistiky', saved: day, state: st }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'julkine-statistiky-' + day + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Záloha stiahnutá');
    } catch (e) { toast('Záloha zlyhala: ' + errMsg(e)); }
    b.disabled = false; b.textContent = 'Stiahnuť zálohu';
  };
  $('bkRestore').onclick = () => $<HTMLInputElement>('bkFile').click();
  $<HTMLInputElement>('bkFile').onchange = async () => {
    const inp = $<HTMLInputElement>('bkFile');
    const f = inp.files?.[0];
    inp.value = '';
    if (!f) return;
    try {
      const o = JSON.parse(await f.text()) as { state?: { entries?: unknown[] } };
      const st = o.state || (o as { entries?: unknown[] });
      if (!st || !Array.isArray((st as { entries?: unknown[] }).entries)) { toast('Toto nie je záloha z tejto appky'); return; }
      const n = (st as { entries: unknown[] }).entries.length;
      if (!window.confirm('Obnoviť zo zálohy? Všetky terajšie údaje sa NAHRADIA údajmi zo súboru (' + n + ' záznamov kŕmenia a stolice).')) return;
      const b = $<HTMLButtonElement>('bkRestore');
      b.disabled = true; b.textContent = 'Obnovujem…';
      try {
        const res = await call<AppState>('restoreState', { confirm: true, state: st });
        applyState(res); render(); toast('Obnovené: ' + res.entries.length + ' záznamov');
      } finally { b.disabled = false; b.textContent = 'Obnoviť zo zálohy…'; }
    } catch (e) { toast('Obnova zlyhala: ' + errMsg(e)); }
  };
}
