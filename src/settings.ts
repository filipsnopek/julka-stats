import { call } from './api.js';
import { render } from './render.js';
import { S } from './state.js';
import { applyState, mutate, refresh } from './sync.js';
import { paintSups } from './supmgr.js';
import { toast } from './toast.js';
import { $, errMsg } from './util.js';
import { askName, markTheme } from './who.js';
import { getStageMode, setStageMode, type StageMode } from './stage.js';
import { syncDates } from './datefield.js';
import { paintPerf, perfClear, perfText } from './perf.js';

interface BackupInfo { ok: boolean; last?: string; count?: number; error?: string }

function fillBaby(): void {
  const st = S.growth.settings || {};
  $<HTMLInputElement>('setName').value = st.name || '';
  $<HTMLInputElement>('setBirth').value = st.birth || '';
  $<HTMLInputElement>('setBw').value = st.bw != null ? String(st.bw) : '';
  $<HTMLInputElement>('setBl').value = st.bl != null ? String(st.bl) : '';
  syncDates();
}
function paintBackup(b: BackupInfo | null): void {
  const t = $('bkTxt');
  if (!b) { t.textContent = 'Stav zálohy sa nepodarilo načítať.'; return; }
  if (!b.ok) { t.textContent = 'Záloha: ' + (b.error || 'chyba') + '. Spusti v Apps Script funkciu installBackup.'; return; }
  if (!b.last) { t.textContent = 'Zatiaľ nie je žiadna záloha. Spusti v Apps Script funkciu installBackup alebo klikni nižšie.'; return; }
  const d = b.last.slice(8, 10) + '. ' + b.last.slice(5, 7) + '. ' + b.last.slice(0, 4);
  t.textContent = 'Posledná záloha: ' + d + ' · uložených kópií: ' + (b.count || 0) + '. Robí sa automaticky každú noc.';
}
async function loadBackup(): Promise<void> {
  $('bkTxt').textContent = 'Načítavam…';
  try { paintBackup(await call<BackupInfo>('backupStatus', undefined)); } catch { paintBackup(null); }
}

function markStage(): void { document.querySelectorAll<HTMLElement>('#stageSel button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.st === getStageMode()))); }

export function openSettings(): void {
  markStage();
  fillBaby();
  paintSups();
  markTheme();
  $('setWho').textContent = (S.who || '?') + ' · zmeniť meno';
  $<HTMLDialogElement>('setDlg').showModal();
  void loadBackup();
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
    b.disabled = true; b.textContent = 'Zálohujem…';
    try { paintBackup(await call<BackupInfo>('backupRun', undefined)); toast('Záloha hotová'); }
    catch (e) { toast('Záloha zlyhala: ' + errMsg(e)); }
    b.disabled = false; b.textContent = 'Zálohovať teraz';
  };
}
