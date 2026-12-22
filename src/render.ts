import { countUp, growBars, isFresh } from './anim.js';
import { ageText, renderGrowth } from './growth.js';
import { renderDev, renderHealth, showSolids } from './health.js';
import { renderMs } from './milestones.js';
import { stage } from './stage.js';
import { S } from './state.js';
import { fmtGap, renderStats } from './stats.js';
import { renderHist, renderToday } from './today.js';
import { $, ago, store, todayKey } from './util.js';

/** Panel, ktorý sa pre aktuálnu záložku a jej pohľad zobrazuje. */
export function paneId(): string {
  if(S.tab==='hist')return S.hsview==='s'?'stats':'hist';
  if(S.tab==='dev')return S.dview==='r'?'growth':S.dview==='m'?'ms':'dev';
  return S.tab;
}
/** Zavrie rozbalené plávajúce tlačidlo. */
export function closeFab(): void {const f=document.getElementById('fab');if(f){f.classList.remove('open');document.getElementById('fabBtn')?.setAttribute('aria-expanded','false')}}
export function render(keepScroll?: boolean): void {
  $('loading').hidden=true;
  {const nm=S.growth.settings?.name,h1=document.querySelector('header h1');if(h1)h1.textContent=nm||'Bábätko';document.title=nm||'Bábätko';if(nm)store('babyName',nm)}
  {const b=S.growth.settings?.birth,el=$('hage'),t=b?ageText(b,todayKey()):'';el.hidden=!t;el.textContent=t}
  const pid=paneId();
  $('fab').hidden=S.tab!=='today';$('fabFood').hidden=!showSolids();$('fabFoodT').textContent=stage()==='toddler'?'Jedlo':'Príkrm';if(S.tab!=='today')closeFab();
  for(const t of['today','hist','growth','ms','stats','dev','health'])$('p-'+t).hidden=pid!==t;
  for(const t of['today','hist','dev','health'])$('t-'+t).setAttribute('aria-selected',String(S.tab===t));
  if(pid==='today')renderToday();else if(pid==='hist')renderHist();else if(pid==='stats')renderStats();else if(pid==='growth')renderGrowth();else if(pid==='ms')renderMs();else if(pid==='dev')renderDev();else renderHealth();
  if(isFresh()){const p=$('p-'+pid);growBars(p);countUp(p)}
}
export function tickAgo(){document.querySelectorAll<HTMLElement>('[data-gap]').forEach(el=>el.textContent=fmtGap(Math.max(0,Math.round((Date.now()-(+el.dataset.gap!))/60000))));document.querySelectorAll<HTMLElement>('[data-ago]').forEach(el=>el.textContent=ago(Date.now()-(+el.dataset.ago!)))}
