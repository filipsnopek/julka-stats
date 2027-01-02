import { SUPS } from './icons.js';
import { syncDates } from './datefield.js';
import { announceMs, milestones } from './milestones.js';
import { render } from './render.js';
import { S } from './state.js';
import type { AppState, Entry, EntryInput, EntryType, SupKey } from './types.js';
import { call } from './api.js';
import { applyState, mutate, refresh } from './sync.js';
import { toast } from './toast.js';
import { all, lastOf } from './today.js';
import { $, cleanTxt, errMsg, esc, nowTime, todayKey, uid } from './util.js';

/* ---------- formulár ---------- */
export const dlg=$<HTMLDialogElement>('dlg');
export function setType(t: EntryType): void {
  S.formType=t;
  const sl=$('supBox').querySelector('.lab,label,span');if(sl)sl.textContent=t==='o'?'Doplnok':'Pridané do kŕmenia';
  if(t!=='o')$<HTMLInputElement>(t==='s'?'ty-s':'ty-k').checked=true;
  $('form').querySelector<HTMLElement>('.seg')!.hidden=true; // typ určuje tlačidlo +, prepínač netreba
  $('mlBox').hidden=t!=='k';$('supBox').hidden=t==='s';
}
export function setMl(v: number|string|null): void {
  $<HTMLInputElement>('ml').value=v===''||v==null?'':String(v);
  document.querySelectorAll<HTMLElement>('#chips button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.v)===Number(v))));
}
export function setSup(arr: SupKey[]): void {
  $('sups').dataset.n=String(SUPS.length);
  $('sups').innerHTML=SUPS.map(x=>`<button type="button" class="sup" data-k="${x.k}" aria-pressed="${arr.includes(x.k)}"><span class="se">${x.e}</span>${esc(x.n)}</button>`).join('');
}
export function getSup(): SupKey[] {return[...document.querySelectorAll<HTMLElement>('#sups .sup[aria-pressed=true]')].map(b=>b.dataset.k as SupKey)}
/** Východzie hodnoty formulára (date = 'rrrr-mm-dd', time = 'hh:mm'). */
export interface FormInit { id?: string|null; type: EntryType; ml?: number|null; sup?: SupKey[]; date: string; time: string; note?: string }

export function openForm(init: FormInit): void {
  S.editing=init.id||null;
  $('dlgTitle').textContent=init.id?(init.type==='o'?'Upraviť doplnok':'Upraviť záznam'):init.type==='k'?'Nové kŕmenie':init.type==='s'?'Nová stolica':'Nový záznam';
  setType(init.type);
  const lf=lastOf(all(),'k');
  setMl(init.type==='k'||init.ml?(init.ml!=null?init.ml:(lf&&lf.ml)||80):'');
  setSup(init.sup||[]);
  $<HTMLInputElement>('date').value=init.date;$<HTMLInputElement>('time').value=init.time;$<HTMLInputElement>('note').value=init.note||'';syncDates();
  $('formErr').textContent='';$('del').hidden=!init.id;$('del').textContent='Zmazať záznam';$('del').dataset.sure='';
  $<HTMLButtonElement>('save').disabled=false;
  dlg.showModal();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
export function openAdd(type: EntryType): void {openForm({type,date:todayKey(),time:nowTime()})}
export function readForm(): EntryInput {
  const type=(S.formType==='o'?'o':document.querySelector<HTMLInputElement>('input[name=type]:checked')!.value) as EntryType;
  const date=$<HTMLInputElement>('date').value,time=$<HTMLInputElement>('time').value;
  if(!date||!time)throw new Error('Vyplň dátum a čas.');
  const e: EntryInput={type,t:date+' '+time,ml:null,note:cleanTxt($<HTMLInputElement>('note').value,200),who:cleanTxt(S.who,40),sup:[]};
  if(type==='k'){
    const ml=Math.round(Number($<HTMLInputElement>('ml').value));
    if(!ml||ml<1||ml>500)throw new Error('Množstvo musí byť 1 – 500 ml.');
    e.ml=ml;e.sup=getSup();
  }else if(type==='o'){
    e.sup=getSup();
    if(!e.sup.length)throw new Error('Vyber aspoň jeden doplnok.');
  }else e.sup=[];
  return e;
}
/* ---------- ochrana pred duplicitou (napr. zapísal aj druhý rodič) ---------- */
const DUP_MIN: Record<string, number> = { k: 20, s: 15 };
const minOf=(t: string)=>Math.round(+new Date(t.replace(' ','T'))/6e4);
function findDup(e: EntryInput): Entry | undefined {
  const lim=DUP_MIN[e.type];if(!lim)return undefined;
  return S.entries.find(x=>x.type===e.type&&Math.abs(minOf(x.t)-minOf(e.t))<=lim);
}
function confirmDup(d: Entry, e: EntryInput): Promise<'same' | 'add' | null> {
  return new Promise(res=>{
    const box=$<HTMLDialogElement>('dupDlg'),k=d.type==='k';
    const diff=Math.abs(minOf(d.t)-minOf(e.t));
    $('dupSub').textContent=`${k?'Kŕmenie':'Stolica'} – rozdiel je ${diff===0?'0 minút':diff+(diff===1?' minúta':diff<5?' minúty':' minút')}.`;
    $('dupOldW').textContent='Už zapísané'+(d.who?' · '+d.who:'');
    $('dupOldT').textContent=d.t.slice(11);$('dupOldM').textContent=k&&d.ml?d.ml+' ml':'\u00a0';
    $('dupNewT').textContent=e.t.slice(11);$('dupNewM').textContent=k&&e.ml?e.ml+' ml':'\u00a0';
    let done=false;const fin=(v: 'same' | 'add' | null)=>{if(done)return;done=true;if(box.open)box.close();res(v)};
    $('dupSame').onclick=()=>fin('same');$('dupAdd').onclick=()=>fin('add');
    box.oncancel=()=>fin(null);
    box.showModal();
  });
}
export async function saveForm(ev: Event): Promise<void> {
  ev.preventDefault();
  let e: EntryInput;try{e=readForm()}catch(x){$('formErr').textContent=errMsg(x);return}
  const editId=S.editing,msBefore=milestones();
  if(!editId&&DUP_MIN[e.type]){
    try{applyState(await call<AppState>('getState'))}catch{/* bez čerstvých dát skontrolujeme to, čo máme */}
    const d=findDup(e);
    if(d){
      const r=await confirmDup(d,e);
      if(r===null)return; // Esc: formulár ostáva otvorený na úpravu
      if(r==='same'){dlg.close();toast('Nezapísané – záznam už existuje');return}
    }
  }
  const reopen=()=>openForm({id:editId,type:e.type,ml:e.ml,sup:e.sup,date:e.t.slice(0,10),time:e.t.slice(11),note:e.note});
  dlg.close();
  if(editId){
    const old=S.entries.find(x=>x.id===editId);
    S.entries=S.entries.map(x=>x.id===editId?Object.assign({},x,e,{who:x.who,editedBy:e.who,editedAt:todayKey()+' '+nowTime()}):x);render();
    const st=await mutate('updateEntry',Object.assign({id:editId},e),()=>{if(old)S.entries=S.entries.map(x=>x.id===editId?old:x);render();reopen()});
    if(st){applyState(st);render();announceMs(msBefore)}
  }else{
    const tmp: Entry=Object.assign({id:'tmp'+(++S.tmpN)},e);S.temps.push(tmp);render();
    const st=await mutate('addEntry',Object.assign({id:uid()},e),()=>{reopen()});
    S.temps=S.temps.filter(x=>x!==tmp);
    if(st)applyState(st);
    render();
    if(st)announceMs(msBefore);
  }
}
export async function deleteCurrent(): Promise<void> {
  const b=$('del');
  if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Naozaj zmazať? Klepni znova';return}
  const id=S.editing;dlg.close();
  S.entries=S.entries.filter(x=>x.id!==id);render();
  const st=await mutate('deleteEntry',id,()=>{refresh()});
  if(st){applyState(st);render()}
}

/* ---------- doplnok mimo kŕmenia: klepnutie = hneď zapísať ---------- */
/** Doplnok sa nezapíše hneď: najprv sa pýtame na potvrdenie. */
export function askSup(k: SupKey): void {
  const x = SUPS.find(v => v.k === k);
  if (!x || S.supBusy.has(k)) return;
  $('supTxt').innerHTML = `<span class="se">${x.e}</span><span></span>`;
  $('supTxt').lastElementChild!.textContent = x.n;
  $<HTMLInputElement>('supDate').value = todayKey(); $<HTMLInputElement>('supTime').value = nowTime(); $('supErr').textContent = '';
  syncDates();
  $<HTMLInputElement>('supNote').value = '';
  $<HTMLDialogElement>('supDlg').dataset.k = k;
  $<HTMLDialogElement>('supDlg').showModal();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
export async function logSup(k: SupKey): Promise<void> {
  const x=SUPS.find(v=>v.k===k);if(!x||S.supBusy.has(k))return;
  S.supBusy.add(k);
  const d=$<HTMLInputElement>('supDate').value||todayKey(),tm=$<HTMLInputElement>('supTime').value||nowTime();
  const id=uid(),e: EntryInput={type:'o',t:d+' '+tm,ml:null,note:cleanTxt($<HTMLInputElement>('supNote').value,200),who:S.who,sup:[k]};
  const tmp: Entry=Object.assign({id:'tmp'+(++S.tmpN)},e);S.temps.push(tmp);render();
  const st=await mutate('addEntry',Object.assign({id},e));
  S.temps=S.temps.filter(t=>t!==tmp);S.supBusy.delete(k);
  if(st){applyState(st);render();toast(x.n+' zapísaný · '+e.t.slice(11),'Späť',()=>undoSup(id),x.e)}else render();
}
export async function undoSup(id: string): Promise<void> {
  S.entries=S.entries.filter(x=>x.id!==id);render();
  const st=await mutate('deleteEntry',id,()=>refresh());
  if(st){applyState(st);render();toast('Zápis bol vrátený späť')}
}
