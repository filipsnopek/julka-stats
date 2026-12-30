import { setSups } from './icons.js';
import { clearNew, newSummary, trackNew } from './fresh.js';
import { markFresh } from './anim.js';
import { call } from './api.js';
import { getSess } from './auth.js';
import { API } from './config.js';
import { render } from './render.js';
import { S } from './state.js';
import { toast } from './toast.js';
import type { ApiFn, AppState } from './types.js';
import { $, errMsg, pad } from './util.js';

export function setSync(kind: '' | 'busy' | 'err', txt: string): void {$('dot').className='dot'+(kind?' '+kind:'');$('syncTxt').textContent=txt;$('sync').title=txt}
export function applyState(st: AppState, fromSnap?: boolean): void {
  if(!fromSnap)saveSnap(st);
  S.entries=st.entries||[];trackNew(S.entries);S.me=st.me||'';S.loaded=true;if(st.growth)S.growth=st.growth;if(st.ms)S.ms=st.ms;if(st.sups)setSups(st.sups);if(st.foods)S.foods=st.foods;if(st.teeth)S.teeth=st.teeth;if(st.health)S.health=st.health;
  const d=new Date();setSync('',pad(d.getHours())+':'+pad(d.getMinutes()));
}
/* Posledný stav sa ukladá do zariadenia, aby sa appka po otvorení zobrazila hneď a nové dáta sa dotiahli na pozadí. */
const SNAP_KEY='jk_snap',SNAP_MAX_AGE=14*864e5;
let snapTimer=0;
function saveSnap(st: AppState): void {
  window.clearTimeout(snapTimer);
  snapTimer=window.setTimeout(()=>{try{localStorage.setItem(SNAP_KEY,JSON.stringify({v:1,t:Date.now(),e:getSess()?.email||'',st}))}catch{/* plné úložisko – nevadí */}},400);
}
/** Vráti uložený stav, ak patrí tomuto prihlásenému používateľovi a nie je príliš starý. */
export function loadSnap(): AppState | null {
  try{
    const o=JSON.parse(localStorage.getItem(SNAP_KEY)||'null') as {v:number;t:number;e:string;st:AppState}|null;
    if(!o||o.v!==1||!o.st||!Array.isArray(o.st.entries)||Date.now()-o.t>SNAP_MAX_AGE||(o.e||'')!==(getSess()?.email||''))return null;
    return o.st;
  }catch{return null}
}
/** Krátka vibrácia po zápise (Android); inde sa nič nestane. */
function buzz(p: number | number[]): void {try{navigator.vibrate?.(p)}catch{/* nič */}}
/** Pri zlyhanom prvom načítaní ukáže vysvetlenie a tlačidlo namiesto večného „Načítavam“. */
let loadingHtml='';
function showLoadErr(msg: string): void {
  const el=$('loading');if(!loadingHtml)loadingHtml=el.innerHTML;
  el.innerHTML='<div class="lerrbox"><b>Nepodarilo sa načítať údaje</b><span></span><button type="button" class="btn primary" id="retryLoad">Skúsiť znova</button></div>';
  el.querySelector('span')!.textContent=msg==='Failed to fetch'?'Skontroluj pripojenie k internetu.':msg;
  $('retryLoad').onclick=()=>{el.innerHTML=loadingHtml;S.fails=0;refresh(true)};
}
/* Poradie zápisov: pomalá odpoveď getState nesmie prepísať novší stav (inak by čerstvo pridaný záznam na chvíľu zmizol). */
let mutStarted=0,mutDone=0,refStarted=0,mutLast:AppState|null=null;
export async function refresh(manual?: boolean): Promise<void> {
  if(S.inflight>0)return;
  if(API&&!getSess())return;
  setSync('busy','synchronizujem…');
  const m0=mutStarted,r0=++refStarted;
  try{const first=!S.loaded;const st=await call<AppState>('getState');
    if(S.inflight>0||mutStarted!==m0||r0!==refStarted)return; // zastaraná odpoveď (zápis alebo novšia obnova) // medzitým prebehol zápis – tento stav je už zastaraný
    applyState(st);S.fails=0;if(first)markFresh();render(true);if(newSummary())window.setTimeout(()=>{clearNew();render()},60000);else if(manual&&!first)toast('Aktualizované')}
  catch(e){
    S.fails=(S.fails||0)+1;setSync('err','offline');
    if(!S.loaded&&S.fails<3){setTimeout(()=>refresh(),2500);return} // pri štarte skúsime ešte raz-dvakrát potichu
    if(!S.loaded)showLoadErr(errMsg(e));
    else if(manual)toast('Nepodarilo sa načítať: '+errMsg(e))
  }
}
/** Zapíše zmenu na server; pri chybe zobrazí toast a vráti null. */
export async function mutate(fn: ApiFn, payload: unknown, onFail?: () => void): Promise<AppState | null> {
  S.inflight++;mutStarted++;const my=mutStarted;setSync('busy','ukladám…');
  try{
    let st=await call<AppState>(fn,payload);S.inflight--;buzz(12);
    // odpovede sa môžu predbehnúť: staršia odpoveď nesmie prepísať novší stav
    if(my>mutDone){mutDone=my;mutLast=st}else if(mutLast)st=mutLast;
    return st}
  catch(e){S.inflight--;setSync('err','chyba ukladania');buzz([40,60,40]);toast('Uloženie zlyhalo: '+errMsg(e));if(onFail)onFail();return null}
}
