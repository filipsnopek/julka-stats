import { markFresh } from './anim.js';
import { call } from './api.js';
import { getSess } from './auth.js';
import { API } from './config.js';
import { render } from './render.js';
import { S } from './state.js';
import { toast } from './toast.js';
import type { ApiFn, AppState } from './types.js';
import { $, errMsg, pad } from './util.js';

export function setSync(kind: '' | 'busy' | 'err', txt: string): void {$('dot').className='dot'+(kind?' '+kind:'');$('syncTxt').textContent=txt}
export function applyState(st: AppState): void {
  S.entries=st.entries||[];S.me=st.me||'';S.loaded=true;if(st.growth)S.growth=st.growth;if(st.ms)S.ms=st.ms;
  const d=new Date();setSync('',pad(d.getHours())+':'+pad(d.getMinutes()));
}
export async function refresh(manual?: boolean): Promise<void> {
  if(S.inflight>0)return;
  if(API&&!getSess())return;
  setSync('busy','synchronizujem…');
  try{const first=!S.loaded;applyState(await call<AppState>('getState'));S.fails=0;if(first)markFresh();render(true)}
  catch(e){
    S.fails=(S.fails||0)+1;setSync('err','offline');
    if(!S.loaded&&S.fails<3){setTimeout(()=>refresh(),2500);return} // pri štarte skúsime ešte raz-dvakrát potichu
    if(manual||!S.loaded)toast('Nepodarilo sa načítať: '+errMsg(e))
  }
}
/** Zapíše zmenu na server; pri chybe zobrazí toast a vráti null. */
export async function mutate(fn: ApiFn, payload: unknown, onFail?: () => void): Promise<AppState | null> {
  S.inflight++;setSync('busy','ukladám…');
  try{const st=await call<AppState>(fn,payload);S.inflight--;return st}
  catch(e){S.inflight--;setSync('err','chyba ukladania');toast('Uloženie zlyhalo: '+errMsg(e));if(onFail)onFail();return null}
}
