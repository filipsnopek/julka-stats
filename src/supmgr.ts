import { SUPS, SUPS_ALL } from './icons.js';
import { ic } from './icons.js';
import { render } from './render.js';
import { applyState, mutate, refresh } from './sync.js';
import { toast } from './toast.js';
import { $, esc } from './util.js';

/** Ikony na výber pre nový doplnok alebo liek. */
const PICK = ['pill', 'g_ui_vitamind', 'g_ui_probiotika', 'g_ui_simetikon', 'g_ui_vitaminc', 'g_ui_sirup', 'g_ui_capik', 'g_ui_sprej', 'g_ui_krem', 'g_ui_caj', 'g_ui_ocnekvapky', 'g_ui_kvapky', 'g_ui_lyzicka', 'g_ui_mlieko', 'g_ui_srdce', 'g_ui_hviezdicka', 'g_ockovanie', 'g_lekar'];
let picked = 'pill';

function listHtml(): string {
  return SUPS.map(x => `<div class="suprow"><span aria-hidden="true">${x.e}</span><span class="nm">${esc(x.n)}</span><button type="button" data-rm="${esc(x.k)}" aria-label="Skryť ${esc(x.n)}">Skryť</button></div>`).join('')
    || '<p class="sub" style="margin:0">Zatiaľ žiadne doplnky.</p>';
}
function iconsHtml(): string {
  return PICK.map(k => `<button type="button" role="radio" aria-checked="${k === picked}" data-i="${k}">${ic(k)}</button>`).join('');
}
function paint(): void { $('supList').innerHTML = listHtml(); $('supIcons').innerHTML = iconsHtml(); }

export function paintSups(): void { picked = 'pill'; $<HTMLInputElement>('supNew').value = ''; paint(); }

export function initSupMgr(): void {
  $('supIcons').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-i]');
    if (b) { picked = b.dataset.i!; paint(); }
  });
  $('supList').addEventListener('click', async ev => {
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
