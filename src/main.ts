import './events.js';
import { welcome } from './anim.js';
import { getSess, showLogin } from './auth.js';
import { ic } from './icons.js';
import { API } from './config.js';
import { S } from './state.js';
import { applyState, loadSnap, refresh, setSync } from './sync.js';
import { render } from './render.js';
import { store, todayKey } from './util.js';
import { applyTheme } from './theme.js';
import { initDateFields } from './datefield.js';
import { askName, emailName, showWho } from './who.js';

/* ---------- štart ---------- */
applyTheme();initDateFields();S.who=store('who')||'';showWho();
{const bn=store('babyName'),h1=document.querySelector('header h1');if(bn&&h1){h1.textContent=bn;document.title=bn}}
document.querySelectorAll<HTMLElement>('[data-ic]').forEach(el => { if (!el.querySelector('.ic')) el.insertAdjacentHTML('afterbegin', ic(el.dataset.ic!)); });

export function boot(): void {
  {const sn=loadSnap();if(sn){applyState(sn,true);render(true);setSync('busy','aktualizujem…')}}
  refresh().then(()=>{
    if(!S.who){S.who=emailName();showWho();if(!S.who)askName();else if(!store('who'))askName()}
    else if(S.loaded&&store('hi')!==todayKey()){store('hi',todayKey());welcome(S.who)}
  });
}
if(API&&!getSess())showLogin();else boot();

/** Service worker: lokálna cache ikoniek (pozri sw.js). Mimo https/localhost sa nič nedeje. */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* nevadí */ }); });
}
