import { countUp, growBars, isFresh } from './anim.js';
import { renderGrowth } from './growth.js';
import { renderMs } from './milestones.js';
import { S } from './state.js';
import { renderStats } from './stats.js';
import { renderHist, renderToday } from './today.js';
import { $, ago } from './util.js';

export function render(keepScroll?: boolean): void {
  $('loading').hidden=true;
  for(const t of['today','hist','growth','ms','stats']){
    $('p-'+t).hidden=S.tab!==t;
    const b=$('t-'+t);b.setAttribute('aria-selected',String(S.tab===t));
  }
  if(S.tab==='today')renderToday();else if(S.tab==='hist')renderHist();else if(S.tab==='growth')renderGrowth();else if(S.tab==='ms')renderMs();else renderStats();
  if(isFresh()){const p=$('p-'+S.tab);growBars(p);countUp(p)}
}
export function tickAgo(){document.querySelectorAll<HTMLElement>('[data-ago]').forEach(el=>el.textContent=ago(Date.now()-(+el.dataset.ago!)))}
