import { nf, shortDate, viewSw } from './growth.js';
import { SUPS } from './icons.js';
import { S } from './state.js';
import { stage } from './stage.js';
import { foodIc } from './foods.js';
import { ic } from './icons.js';
import type { DayGroup, Entry } from './types.js';
import { all, groupByDay, lastOf, recordsHtml } from './today.js';
import { stepBtns, syncDates } from './datefield.js';
import { $, MONTHS, dayKey, esc, pad, parseT, store, sum, todayKey } from './util.js';

/* grafy */
export function niceStep(x: number): number {const p=10**Math.floor(Math.log10(x)),f=x/p;return[1,2,2.5,5,10].find(c=>f<=c+1e-9&&(c!==2.5||p>=10))!*p}

export interface BarSeries { values: number[]; cls: string; name: string; unit?: string }
export interface BarOpts {
  W: number; H?: number; labels: string[]; series: BarSeries[];
  /** zobraziť hodnoty nad stĺpcami */ vals?: boolean;
  /** priemerná čiara */ avg?: number;
  /** index čiastočného (dnešného) stĺpca */ partial?: number;
  labelW?: number; aria: string; avgUnit?: string;
}
export function barChart(o: BarOpts): string {
  const W=o.W,H=o.H||220,m={l:36,r:6,t:o.vals?20:10,b:26};
  const pw=W-m.l-m.r,ph=H-m.t-m.b,n=o.labels.length,ns=o.series.length;
  const mx=Math.max(1,...o.series.flatMap(s=>s.values),o.avg||0);
  const step=niceStep(mx/4),top=Math.ceil(mx/step)*step;
  const y=(v: number)=>m.t+ph-v/top*ph;
  let s=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.aria)}">`;
  for(let v=0;v<=top+1e-9;v+=step)s+=`<line class="grid" x1="${m.l}" x2="${W-m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
  const band=pw/n,gap=band*(ns>1?.2:.25),bw=(band-gap)/ns;
  const every=Math.max(1,Math.ceil(n/Math.max(1,Math.floor(pw/(o.labelW||34)))));
  o.series.forEach((se,si)=>se.values.forEach((v,i)=>{
    const x=m.l+i*band+gap/2+si*bw,h=v/top*ph;
    const part=o.partial===i?' style="opacity:.55"':'';
    s+=`<rect class="${se.cls}" x="${x}" y="${y(v)}" width="${Math.max(1,bw-(ns>1?1:0))}" height="${h}" rx="${Math.min(3,bw/3)}"${part}><title>${esc(o.labels[i])}: ${v}${se.unit||''}${ns>1?' ('+se.name+')':''}</title></rect>`;
    if(o.vals&&v>0)s+=`<text class="val" x="${x+bw/2}" y="${y(v)-4}" text-anchor="middle">${v}</text>`;
  }));
  o.labels.forEach((l,i)=>{if(i%every===0)s+=`<text x="${m.l+i*band+band/2}" y="${H-8}" text-anchor="middle">${esc(l)}</text>`});
  if(o.avg){s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y(o.avg)}" y2="${y(o.avg)}" stroke="var(--ink)" stroke-opacity=".6" stroke-width="1.5" stroke-dasharray="5 4"/>
    <text x="${W-m.r}" y="${y(o.avg)-5}" text-anchor="end" style="fill:var(--ink);font-weight:650">Ø ${nf(o.avg,1)}${o.avgUnit??' ml'}</text>`}
  return s+'</svg>';
}
export function monthsAvailable(): string[] {
  const set=new Set(all().map(e=>e.t.slice(0,7)));set.add(todayKey().slice(0,7));
  return[...set].sort().reverse();
}
export function weekAvg(list: Entry[], from: number, to: number) { // dni od 'from' do 'to' dní dozadu (1 = včera), len dni so záznamom kŕmenia
  const g=groupByDay(list.filter(e=>e.type==='k')),v: number[]=[],c: number[]=[];
  for(let i=from;i<=to;i++){const d=new Date();d.setDate(d.getDate()-i);const x=g.get(dayKey(d));if(x&&x.feeds.length){v.push(x.ml);c.push(x.feeds.length)}}
  return{n:v.length,ml:v.length?Math.round(sum(v)/v.length):0,cnt:c.length?Math.round(sum(c)/c.length*10)/10:0,tot:sum(v)};
}
export function weekCard(list: Entry[]): string {
  const w=weekAvg(list,1,7),p=weekAvg(list,8,14);
  if(!w.n)return emptyCard('Zatiaľ málo dát.','Prehľad sa objaví po pár dňoch zápisov.');
  const df=p.n?w.ml-p.ml:null;
  return`<div class="grid5"><div class="card stat"><small>Priemer za deň</small><b>${w.ml} ml</b>
      <span>${df==null?'bez porovnania s predošlým týždňom':'<span class="'+(df>=0?'up':'down')+'" style="font-weight:800">'+(df>=0?'+':'−')+Math.abs(df)+' ml</span> oproti predošlým 7 dňom ('+p.ml+' ml)'}</span></div>
    <div class="card stat"><small>Kŕmení za deň</small><b>${String(w.cnt).replace('.',',')}</b><span>priemer</span></div>
    <div class="card stat"><small>Spolu za týždeň</small><b>${w.tot.toLocaleString('sk-SK')} ml</b><span>${w.n} ${w.n===1?'deň':w.n<5?'dni':'dní'} bez dneška</span></div></div>`;
}
export function periodSelHtml(months: string[],withWeek: boolean): string {
  const sel=`<div class="stp"><select id="monthSel" aria-label="Mesiac">${months.map(m=>`<option value="${m}"${m===S.month?' selected':''}>${MONTHS[+m.slice(5)-1]} ${m.slice(0,4)}</option>`).join('')}</select>${stepBtns()}</div>`;
  if(!withWeek)return sel;
  const sw=`<div class="ctabs" role="group" aria-label="Obdobie">${([['w','Posledných 7 dní'],['m','Mesiac']] as [string,string][]).map(([k,l])=>`<button type="button" data-per="${k}" aria-pressed="${S.per===k}">${l}</button>`).join('')}</div>`;
  return sw+(S.per==='m'?`<div style="margin-top:8px">${sel}</div>`:'')}
export function daysCount(ym: string): number { // koľko dní mesiaca už „bežalo“ (od prvého záznamu po dnes / koniec mesiaca)
  const [y,m]=ym.split('-').map(Number),dim=new Date(y,m,0).getDate(),tk=todayKey();
  const first=all().filter(e=>e.t.startsWith(ym)).map(e=>+e.t.slice(8,10)).sort((a,b)=>a-b)[0]||1;
  const last=tk.startsWith(ym)?+tk.slice(8):dim;
  return Math.max(1,last-first+1)}
export function fmtGap(min: number): string {const h=Math.floor(min/60);return h>=48?Math.floor(h/24)+' d '+(h%24)+' h':h>=1?h+' h '+(min%60?min%60+' min':''):min+' min'}
/** Pauzy medzi kŕmeniami (mlieko) v období – počíta sa pauza, ktorej koniec (ďalšie kŕmenie) padol do obdobia. */
/** Obdobie štatistík mlieka: posledných 7 dní (vrátane dneška) alebo vybraný mesiac. */
export function weekStartKey(): string {const d=new Date();d.setDate(d.getDate()-6);return dayKey(d)}
export function inPeriod(t: string): boolean {return S.per==='m'?t.startsWith(S.month):t.slice(0,10)>=weekStartKey()&&t.slice(0,10)<=todayKey()}
function periodStats(list: Entry[]) {
  const L=list.filter(e=>inPeriod(e.t)),feeds=L.filter(e=>e.type==='k'),total=sum(feeds,e=>e.ml||0);
  const g=groupByDay(feeds);let days=[...g.keys()].filter(k=>k!==todayKey());if(!days.length)days=[...g.keys()];
  const ml=days.length?sum(days,k=>g.get(k)!.ml):0,cnt=days.length?sum(days,k=>g.get(k)!.feeds.length):0;
  return{total,avgDay:days.length?Math.round(ml/days.length):0,perDay:days.length?cnt/days.length:0,feeds:feeds.length,avgDose:feeds.length?Math.round(total/feeds.length):0,poops:L.filter(e=>e.type==='s').length};
}
export function feedGaps(list: Entry[], inP: (t: string) => boolean, type: 'k' | 's' = 'k'): {longest: {m: number; from: string; to: string} | null; avg: number | null} {
  const ff=list.filter(e=>e.type===type).sort((a,b)=>a.t<b.t?-1:a.t>b.t?1:0);
  let longest: {m: number; from: string; to: string} | null=null,sum=0,n=0;
  for(let i=1;i<ff.length;i++){
    if(!inP(ff[i].t))continue;
    const m=Math.round((+parseT(ff[i].t)-+parseT(ff[i-1].t))/60000);
    if(m<=0)continue;
    sum+=m;n++;if(!longest||m>longest.m)longest={m,from:ff[i-1].t,to:ff[i].t};
  }
  return{longest,avg:n?Math.round(sum/n):null};
}
export function stoolStats(list: Entry[]) {
  const g=groupByDay(list),cnt=(k: string)=>g.get(k)?g.get(k)!.poops.length:0;
  const wk=(from: number,to: number)=>{let t=0;for(let i=from;i<=to;i++){const d=new Date();d.setDate(d.getDate()-i);t+=cnt(dayKey(d))}return t};
  const a=wk(1,7),p=wk(8,14);
  const ss=list.filter(e=>e.type==='s');
  const mm=ss.filter(e=>e.t.startsWith(S.month));
  const per: Record<string,number>={};mm.forEach(e=>{per[e.t.slice(0,10)]=(per[e.t.slice(0,10)]||0)+1});
  const best=Object.keys(per).sort((x,y)=>per[y]-per[x]||(x<y?1:-1))[0];
  let gap: {m:number;t:string}|null=null,sumGap=0,ng=0;
  for(let i=1;i<ss.length;i++){if(!ss[i].t.startsWith(S.month))continue;const m=Math.round((+parseT(ss[i].t)-+parseT(ss[i-1].t))/60000);sumGap+=m;ng++;if(!gap||m>gap.m)gap={m,t:ss[i].t}}
  return{a,p,hasPrev:p>0,month:mm.length,perDay:mm.length/daysCount(S.month),best:best?{d:best,n:per[best]}:null,gap,avgGap:ng?Math.round(sumGap/ng):null}
}
export function statsS(list: Entry[], months: string[]): string {
  const wk=S.per!=='m',q=stoolStats(list),lbl=wk?'7 dní':'mesiac';
  const df=q.hasPrev?Math.round((q.a-q.p)/7*10)/10:null;
  const ss=list.filter(e=>e.type==='s'&&inPeriod(e.t)),g=feedGaps(list,inPeriod,'s');
  const days=wk?7:Math.max(1,daysCount(S.month)),perDay=ss.length/days;
  const perD=new Map<string,number>();ss.forEach(e=>perD.set(e.t.slice(0,10),(perD.get(e.t.slice(0,10))||0)+1));
  let best: {k: string; n: number}|null=null;perD.forEach((n,k)=>{if(!best||n>best.n)best={k,n}});
  const last=lastOf(list,'s');
  const tabs=([['d','Za deň'],['t','Kedy počas dňa']] as [string,string][]).map(([k,l])=>`<button type="button" data-st="${k}" aria-pressed="${S.stab===k}">${l}</button>`).join('');
  const nm=S.growth.settings?.name||'Dieťatko',had=/a$/.test(nm)?'mala':'mal',tot=wk?q.a:ss.length,pd=wk?q.a/7:perDay;
  const cmp=wk&&df!=null&&df!==0?` To je o <b class="cs">${nf(Math.abs(df),1)}</b> ${df>0?'viac':'menej'} stolíc denne ako minulý týždeň.`:'';
  const info=tot?`<div class="card info"><div class="ihead">${ic('g_ui_ig_kalendar')}<span>${wk?'Posledných 7 dní':'Mesiac'}</span>${recBadge(list,'s')}</div><p class="isent">${esc(nm)} ${had} <b class="cs">${tot} ${tot===1?'stolicu':tot<5?'stolice':'stolíc'}</b>, v priemere <b class="cs">${nf(pd,1)}</b> denne.${last?` Posledná bola pred <b class="cs">${fmtGap(Math.max(0,Math.round((Date.now()-+parseT(last.t))/60000)))}</b>.`:''}${cmp}</p>${ringSvg(list,'s',g.longest)}<p class="rtip" id="rtip">${store('rtSeen')?'':'Ťukni na bodku alebo fialový oblúk pre detail.'}</p>${nightRow(list,'s')}</div>`:emptyCard('V tomto období nie sú zapísané stolice.');
  return`<div style="margin-top:12px">${periodSelHtml(months,true)}</div>
    ${info}
    <div class="card" style="margin-top:10px"><div class="ctabs" role="group" aria-label="Graf">${tabs}</div>
      <div${S.stab==='d'?'':' hidden'}><div id="sc1"></div></div>
      <div${S.stab==='t'?'':' hidden'}><p class="ctp">Počet stolíc podľa času počas dňa.</p><div id="sc2"></div></div></div>
    <div class="card slist" style="margin-top:10px">${row('Priemerná pauza',g.avg!=null?fmtGap(g.avg):'–','g_ui_ig_hodiny')}${row('Najdlhšia pauza',g.longest?fmtGap(g.longest.m):'–','g_ui_ig_mesiac',g.longest?pauseAt(g.longest):'')}${row('Najviac za deň',best?(best as {k: string; n: number}).n+'×':'–','g_ui_ig_medaila',best?relDay((best as {k: string; n: number}).k):'')}${peakRow(list,'s')}</div>`;
}
export function drawStoolCharts(): void {
  const c1=$('sc1');if(!c1)return;
  const g=groupByDay(all()),W=Math.max(280,c1.clientWidth||320),tk=todayKey();
  const keys=[...g.keys()].filter(k=>inPeriod(k)&&g.get(k)!.poops.length).sort();
  if(!keys.length){c1.innerHTML=$('sc2').innerHTML='<div class="empty">V tomto období nie sú zapísané stolice.</div>';return}
  const ds: string[]=[];
  if(S.per!=='m'){for(let d=new Date(+weekStartKey().slice(0,4),+weekStartKey().slice(5,7)-1,+weekStartKey().slice(8));dayKey(d)<=tk;d.setDate(d.getDate()+1))ds.push(dayKey(d))}
  else{const [y,m]=S.month.split('-').map(Number),dim=new Date(y,m,0).getDate();
    const first=+keys[0].slice(8),last=tk.startsWith(S.month)?Math.max(+tk.slice(8),+keys[keys.length-1].slice(8)):dim;
    for(let d=first;d<=last;d++)ds.push(S.month+'-'+pad(d))}
  c1.innerHTML=barChart({W,labels:ds.map(k=>(+k.slice(8))+'.'+(+k.slice(5,7))+'.'),series:[{values:ds.map(k=>g.get(k)?g.get(k)!.poops.length:0),cls:'cpoop',name:'stolice'}],vals:ds.length<=12,partial:ds.indexOf(tk),aria:'Počet stolíc za deň'});
  const bins=Array(8).fill(0);all().filter(e=>e.type==='s'&&inPeriod(e.t)).forEach(e=>{bins[Math.floor(+e.t.slice(11,13)/3)]++});
  $('sc2').innerHTML=barChart({W,labels:bins.map((_,i)=>i*3+'–'+(i*3+3)),series:[{values:bins,cls:'cpoop',name:'stolice'}],vals:true,labelW:40,aria:'Stolice podľa času počas dňa'});
}
export function statsD(list: Entry[], months: string[]): string {
  const wk=S.per==='w',tk=todayKey(),[y,m]=S.month.split('-').map(Number),dim=new Date(y,m,0).getDate(),off=(new Date(y,m-1,1).getDay()+6)%7;
  const keys: string[]=[];
  if(wk){for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);keys.push(dayKey(d))}}
  else for(let d=1;d<=dim;d++)keys.push(S.month+'-'+pad(d));
  const wdl=['Ne','Po','Ut','St','Št','Pi','So'],hdr=wk?keys.map(k=>`<i>${wdl[new Date(+k.slice(0,4),+k.slice(5,7)-1,+k.slice(8)).getDay()]}</i>`).join(''):'<i>Po</i><i>Ut</i><i>St</i><i>Št</i><i>Pi</i><i>So</i><i>Ne</i>'+'<u></u>'.repeat(off);
  const dn=wk?7:daysCount(S.month),inP=(t: string): boolean=>wk?t.slice(0,10)>=keys[0]&&t.slice(0,10)<=tk:t.startsWith(S.month);
  const cards=SUPS.map(sp=>{
    const per: Record<string,number>={};let lastT='';
    list.forEach(e=>{if((e.sup||[]).includes(sp.k)){if(inP(e.t))per[e.t.slice(0,10)]=(per[e.t.slice(0,10)]||0)+1;if(e.t>lastT)lastT=e.t}});
    const days=Object.keys(per).length,total=Object.values(per).reduce((a,b)=>a+b,0);
    let cells=hdr;
    keys.forEach(k=>{const n=per[k]||0,fut=k>tk;
      cells+=`<b class="${n?'on':''}${k===tk?' today':''}${fut?' fut':''}">${+k.slice(8)}${n>1?`<sup>${n}×</sup>`:''}</b>`});
    return`<div class="card supcal sp-${sp.k}"><div class="sch"><span class="sci">${sp.e}</span><span><b>${esc(sp.n)}</b><small>podané v ${days} z ${dn} dní${total>days?' · spolu '+total+'×':''}</small></span></div>
      <div class="cal">${cells}</div>
      <p class="sub" style="margin:0 14px 12px">${lastT?'Naposledy: '+shortDate(lastT.slice(0,10))+' o '+lastT.slice(11):'Zatiaľ nepodané.'}</p></div>`}).join('');
  const nm=S.growth.settings?.name||'Dieťatko';
  const lines=SUPS.map(sp=>{let ds=new Set<string>(),tot=0;list.forEach(e=>{if((e.sup||[]).includes(sp.k)&&inP(e.t)){ds.add(e.t.slice(0,10));tot++}});
    const full=ds.size>=dn&&dn>=3;return`<p class="isent sp-${sp.k}">${sp.e} ${esc(sp.n)}: <b class="cp">${ds.size} z ${dn} dní</b>${tot>ds.size?` (spolu ${tot}×)`:''}.${full?` ${ic('g_ui_ig_medaila')} Bez vynechania!`:''}</p>`}).join('');
  const sum=SUPS.length?`<div class="card info"><div class="ihead">${ic('g_ui_ig_kalendar')}<span>${wk?'Doplnky za 7 dní':'Doplnky v mesiaci'}</span></div>${lines}</div>`:'';
  return`<div style="margin-top:12px">${periodSelHtml(months,true)}</div>${sum}${cards}`;
}
export function drawStatsCharts(): void {if(S.sview==='j'&&stage()==='toddler')drawFoodCharts();else if(S.sview==='s')drawStoolCharts();else if(!S.sview||S.sview==='k')drawCharts()}
/** Jedlo (od 12 mesiacov): jedlá v mesiaci podľa dní, najčastejšie a nové potraviny. */
const foodsOf=()=>S.foods.filter(f=>inPeriod(f.d+' 00:00'));
export function statsJ(months: string[]): string {
  const fs=foodsOf(),tk=todayKey(),dayN=new Set(fs.map(f=>f.d)).size,wk=S.per==='w';
  const before=new Set(S.foods.filter(f=>f.d<(wk?weekStartKey():S.month+'-01')).map(f=>f.name.trim().toLowerCase()));
  const fresh=new Set(fs.map(f=>f.name.trim().toLowerCase()).filter(n=>!before.has(n))).size;
  const cnt=new Map<string,{n: string;c: number}>();fs.forEach(f=>{const k=f.name.trim().toLowerCase(),e=cnt.get(k)||{n:f.name,c:0};e.c++;cnt.set(k,e)});
  const topAll=[...cnt.values()].sort((a,b)=>b.c-a.c||(a.n<b.n?-1:1)),TLIM=10,tAll=!!S.gAll?.j,top=tAll?topAll:topAll.slice(0,TLIM);
  const avg=dayN?Math.round(fs.length/dayN*10)/10:0;
  const rows=top.map(e=>`<li><div class="row"><span class="ico o" style="background:var(--feed-soft)">${ic(foodIc(e.n))}</span><span class="rmain"><b>${esc(e.n)}</b></span><span class="pill fr">${e.c}×</span></div></li>`).join('');
  const nm=S.growth.settings?.name||'Dieťatko',ate=/a$/.test(nm)?'zjedla':'zjedol';
  const info=fs.length?`<div class="card info"><div class="ihead">${ic('g_ui_ig_kalendar')}<span>${wk?'Posledných 7 dní':'Mesiac'}</span></div><p class="isent">${esc(nm)} ${ate} <b class="cf">${fs.length} jedál</b> v <b class="cf">${dayN} ${dayN===1?'dni':'dňoch'}</b>, v priemere <b class="cf">${nf(avg,1)}</b> denne.${fresh?` Nových potravín: <b class="cf">${fresh}</b>.`:''}${top[0]?` Najčastejšie: ${ic(foodIc(top[0].n))} <b>${esc(top[0].n)}</b> (${top[0].c}×).`:''}</p></div>`:emptyCard('V tomto období nie sú zapísané jedlá.');
  return`<div style="margin-top:12px">${periodSelHtml(months,true)}</div>${info}
    <h2>Grafy</h2>
    <div class="charts"><div class="card"><h3>Jedál za deň</h3><p class="sub">Čiarkovaná čiara je priemer.</p><div id="fch1"></div></div></div>
    <h2>Najčastejšie jedlá</h2>
    ${rows?`<div class="card"><ul class="list">${rows}</ul>${topAll.length>TLIM?`<button type="button" class="more" data-gall="j">${tAll?'Zobraziť menej':'Zobraziť všetky ('+topAll.length+')'}</button>`:''}</div>`:emptyCard('Zatiaľ žiadne jedlá.')}`;
}
export function drawFoodCharts(): void {
  const c=$('fch1');if(!c)return;
  const W=Math.max(280,c.clientWidth||320),[y,m]=S.month.split('-').map(Number),dim=new Date(y,m,0).getDate(),tk=todayKey();
  const fs=foodsOf();
  if(!fs.length){c.innerHTML='<div class="empty">V tomto období nie sú zapísané jedlá.</div>';return}
  const last=tk.startsWith(S.month)?+tk.slice(8):dim,ds: string[]=[];
  if(S.per==='w'){for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);ds.push(dayKey(d))}}else for(let d=1;d<=last;d++)ds.push(S.month+'-'+pad(d));
  const vals=ds.map(k=>fs.filter(f=>f.d===k).length),act=vals.filter(v=>v>0);
  c.innerHTML=barChart({W,labels:ds.map(k=>(+k.slice(8))+'.'+(+k.slice(5,7))+'.'),series:[{values:vals,cls:'cfood',name:'jedlá'}],avg:act.length?sum(act)/act.length:0,avgUnit:'',vals:ds.length<=12,partial:ds.indexOf(tk)>=0?ds.indexOf(tk):undefined,aria:'Počet jedál za deň'});
}
let svTouched=false;
export function setSv(v: 'k'|'s'|'d'|'j'): void {svTouched=true;S.sview=v}
function milkRecords(list: Entry[]): {dose: {ml: number; t: string} | null; day: {k: string; ml: number} | null} {
  const L=list.filter(e=>e.type==='k'&&inPeriod(e.t));
  let dose: {ml: number; t: string} | null=null;
  L.forEach(e=>{if((e.ml||0)>(dose?dose.ml:0))dose={ml:e.ml||0,t:e.t}});
  const per=new Map<string,number>();L.forEach(e=>per.set(e.t.slice(0,10),(per.get(e.t.slice(0,10))||0)+(e.ml||0)));
  let day: {k: string; ml: number} | null=null;
  per.forEach((ml,k)=>{if(!day||ml>day.ml)day={k,ml}});
  return{dose,day};
}
const row=(l: string,v: string,i?: string,sub?: string): string=>`<div class="srow"><span>${i?ic(i):''}${l}</span><b>${v}${sub?`<small>${sub}</small>`:''}</b></div>`;
/** 24-hodinový kruh: bodky = kŕmenia v období (väčšia = viac ml), oblúk = najdlhšia pauza. */
const relDay=(k: string): string=>{const d=Math.round((+parseT(todayKey()+' 00:00')-+parseT(k+' 00:00'))/864e5);return d===0?'dnes':d===1?'včera':shortDate(k)};
const pauseAt=(l: {m: number; from: string; to: string}): string=>relDay(l.from.slice(0,10))+' '+l.from.slice(11,16)+' → '+(l.m<1440?'':relDay(l.to.slice(0,10))+' ')+l.to.slice(11,16);
function peakRow(list: Entry[],type: 'k'|'s'): string {
  const L=list.filter(e=>e.type===type&&inPeriod(e.t)),hs=new Array(24).fill(0);L.forEach(e=>hs[+e.t.slice(11,13)]++);
  const mx=Math.max(...hs);if(!mx)return'';const h=hs.indexOf(mx);
  return row('Najčastejší čas',pad(h)+':00–'+pad((h+1)%24)+':00','g_ui_ig_hodiny',mx+'× v období')}
function nightRow(list: Entry[],type: 'k'|'s'): string {
  const ns=list.filter(e=>e.type===type&&inPeriod(e.t)&&(+e.t.slice(11,13)>=21||+e.t.slice(11,13)<6));
  const nights=S.per==='m'?Math.max(1,daysCount(S.month)):7,ml=ns.reduce((a,e)=>a+(e.ml||0),0);
  return`<div class="nrow">${ic('g_ui_ig_mesiac')}<span>Cez noc <small>21–6 h</small></span><b>${ns.length} ${type==='k'?'kŕmení'+(ml?' · '+ml+' ml':''):'stolíc'}</b><small>Ø ${nf(ns.length/nights,1)}/noc</small></div>`}
function recBadge(list: Entry[],type: 'k'|'s'): string {
  const m=new Map<string,number>();list.filter(e=>e.type===type&&inPeriod(e.t)).forEach(e=>{const k=e.t.slice(0,10);m.set(k,(m.get(k)||0)+(type==='k'?(e.ml||0):1))});
  const tk=todayKey(),v=m.get(tk)||0;if(!v||m.size<4)return'';
  let others=0;m.forEach((x,k)=>{if(k!==tk&&x>others)others=x});
  return v>others?`<span class="rbadge">${ic('g_ui_ig_trofej')}dnešný rekord</span>`:'';}
const emptyCard=(msg: string,sub=''): string=>`<div class="card empty">${ic('g_ui_ig_mesiac')}<br>${msg}${sub?`<br><small>${sub}</small>`:''}</div>`;
function ringSvg(list: Entry[], type: 'k'|'s', longest: {m: number; from: string; to: string} | null): string {
  const cx=150,cy=142,R=82,SW=26,col=type==='k'?'var(--feed)':'var(--poop)',hr=(t: string): number=>+t.slice(11,13)+(+t.slice(14,16))/60;
  const pt=(h: number,r: number): [number,number]=>{const a=h/24*2*Math.PI-Math.PI/2;return[cx+r*Math.cos(a),cy+r*Math.sin(a)]};
  const f=(n: number): string=>n.toFixed(1);
  const arc=(h1: number,h2: number,st: string,w: number,op: number,cap='butt'): string=>{const span=((h2-h1)+24)%24,a=pt(h1,R),b=pt(h2,R);
    return`<path d="M${f(a[0])} ${f(a[1])} A${R} ${R} 0 ${span>12?1:0} 1 ${f(b[0])} ${f(b[1])}" fill="none" stroke="${st}" stroke-width="${w}" stroke-linecap="${cap}" opacity="${op}"/>`};
  let g=arc(6,21,'var(--rday)',SW,1)+arc(21,6,'var(--rnight)',SW,1);
  const tm=(t: string): string=>shortDate(t.slice(0,10))+' '+t.slice(11,16);
  const lt=longest?`Pauza ${fmtGap(longest.m)}: ${tm(longest.from)} → ${tm(longest.to)}`:'';
  const full=!!longest&&longest.m>=1380;
  if(longest&&!full){g+=arc(hr(longest.from),hr(longest.to),'#8f7ae0',SW-8,.9,'round');
    g=g.replace(/(<path d="[^"]*" fill="none" stroke="#8f7ae0")/,`$1 data-rt="${esc(lt)}" style="cursor:pointer"`)}
  const sv=(n: string,x: number,y: number,z: number): string=>ic(n).replace('<svg class="ic ic-img"',`<svg x="${f(x-z/2)}" y="${f(y-z/2)}" width="${z}" height="${z}" style="width:${z}px;height:${z}px"`);
  const m=pt(0,R+34),u=pt(12,R+34);g+=sv('g_ui_ig_mesiac',m[0],m[1],46)+sv('g_ui_ig_slnko',u[0],u[1],46);
  [6,18].forEach(h=>{const p=pt(h,R+30),x=h===6?cx+R+28:cx-R-28;g+=`<text x="${f(x)}" y="${f(p[1]+4)}" text-anchor="${h===6?'start':'end'}" fill="var(--muted)" style="font-size:12px;font-weight:700">${pad(h)}:00</text>`});
  const fe=list.filter(e=>e.type===type&&inPeriod(e.t)).map(e=>({h:hr(e.t),ml:e.ml||0,t:e.t})).sort((x,y)=>x.h-y.h),seen: number[]=[];
  fe.forEach(e=>{const near=seen.filter(h=>Math.abs(h-e.h)<.6||Math.abs(h-e.h)>23.4).length;seen.push(e.h);
    const p=pt(e.h,R+[0,-8,8][near%3]),r=type==='k'?3+Math.min(3,e.ml/45):4.5;
    g+=`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r)}" fill="${col}" stroke="var(--card)" stroke-width="1.6" data-rt="${esc(tm(e.t)+(type==='k'&&e.ml?' · '+e.ml+' ml':''))}" data-d="1"/>`});
  g+=sv('g_ui_ig_trofej',cx,cy-34,34)+`<text x="${cx}" y="${cy+14}" text-anchor="middle" fill="var(--ink)" style="font-size:24px;font-weight:800">${longest?fmtGap(longest.m):'–'}</text><text x="${cx}" y="${cy+33}" text-anchor="middle" fill="var(--muted)" style="font-size:12px">najdlhšia pauza</text>`;
  return`<svg class="ringsvg" viewBox="-30 0 360 300" width="100%" role="img" aria-label="24-hodinový kruh s časmi ${type==='k'?'kŕmení':'stolíc'}${longest?' a najdlhšou pauzou '+fmtGap(longest.m):''}">${g}<circle cx="34" cy="288" r="5" fill="${col}"/><text x="44" y="292" fill="var(--muted)" style="font-size:12px">${type==='k'?'kŕmenie':'stolica'}</text>${longest&&!full?'<rect x="214" y="283" width="14" height="10" rx="5" fill="#8f7ae0"/><text x="234" y="292" fill="var(--muted)" style="font-size:12px">pauza</text>':''}</svg>`;
}
function milkStats(list: Entry[], months: string[]): string {
  const days=[...groupByDay(list).keys()].sort();
  if(!S.chartDay)S.chartDay=days.includes(todayKey())?todayKey():(days[days.length-1]||todayKey());
  const wk=S.per!=='m',w=weekAvg(list,1,7),p=weekAvg(list,8,14),st=periodStats(list),g=feedGaps(list,inPeriod),rec=milkRecords(list);
  const df=p.n?w.ml-p.ml:null,lbl=wk?'7 dní':'mesiac';
  const nm=S.growth.settings?.name||'Dieťatko',who=/a$/.test(nm)?'vypila':'vypil';
  const perDay=wk?w.cnt:Math.round(st.perDay*10)/10,avg=wk?w.ml:st.avgDay,tot=wk?w.tot:st.total;
  const ds=wk&&df!=null?df:null;
  const cmp=ds==null?'':ds===0?' To je rovnako ako minulý týždeň.':` To je o <b class="ck">${Math.abs(ds)} ml</b> ${ds>0?'viac':'menej'} ako minulý týždeň.`;
  
  const info=(wk?w.n:st.feeds)?`<div class="card info"><div class="ihead">${ic('g_ui_ig_kalendar')}<span>${wk?'Posledných 7 dní':'Mesiac'}</span>${recBadge(list,'k')}</div><p class="isent">${esc(nm)} ${who} <b class="ck">${tot.toLocaleString('sk-SK')} ml</b>, v priemere <b class="ck">${avg} ml</b> denne, rozdelených na <b class="ck">${String(perDay).replace('.',',')} kŕmení</b>.${cmp}</p>${ringSvg(list,'k',g.longest)}<p class="rtip" id="rtip">${store('rtSeen')?'':'Ťukni na bodku alebo fialový oblúk pre detail.'}</p>${nightRow(list,'k')}</div>`
    :emptyCard('Zatiaľ málo dát.','Prehľad sa objaví po pár dňoch zápisov.');
  const tabs=([['p','Príjem'],['k','Kŕmenia'],['d','Dávky']] as [string,string][]).map(([k,l])=>`<button type="button" data-ct="${k}" aria-pressed="${S.ctab===k}">${l}</button>`).join('');
  const hid=(k: string)=>S.ctab===k?'':' hidden';
  return`<div style="margin-top:12px">${periodSelHtml(months,true)}</div>${info}
    <div class="card" style="margin-top:10px"><div class="ctabs" role="group" aria-label="Graf">${tabs}</div>
      <div${hid('p')}><p class="ctp">Čiarkovaná čiara je denný priemer.</p><div id="ch1"></div></div>
      <div${hid('k')}><div id="ch2"></div></div>
      <div${hid('d')}><p class="ctp"><b>Dávky za deň</b></p><div class="f stp" style="margin:6px 4px 8px"><span class="dwrap"><input type="date" id="chDay" value="${S.chartDay}" max="${todayKey()}" aria-label="Deň pre graf dávok"><span class="dfmt" aria-hidden="true"></span></span>${stepBtns()}</div><div id="ch3"></div></div></div>
    <div class="card slist" style="margin-top:10px">${row('Počet kŕmení',String(st.feeds),'g_ui_ig_flasa')}${row('Priemerná dávka',st.avgDose+' ml','g_ui_ig_kvapka')}${row('Najdlhšia pauza',g.longest?fmtGap(g.longest.m):'–','g_ui_ig_mesiac',g.longest?pauseAt(g.longest):'')}${row('Najväčšia dávka',rec.dose?rec.dose.ml+' ml':'–','g_ui_ig_trofej',rec.dose?relDay(rec.dose.t.slice(0,10))+' o '+rec.dose.t.slice(11):'')}${rec.day?row('Najsilnejší deň',rec.day.ml+' ml','g_ui_ig_kalendar',relDay(rec.day.k)):''}${peakRow(list,'k')}</div>`;
}
export function renderStats(): void {
  const td=stage()==='toddler',list=all(),months=monthsAvailable();let V=S.sview||'k';if(td&&!svTouched)V='j';if(V==='j'&&!td)V='k';S.sview=V;
  if(!S.month||!months.includes(S.month))S.month=months[0];
  const sw=viewSw('data-sv',[...(td?[['j','Jedlo','spoon'] as [string,string,string]]:[]),['k',td?'Mlieko':'Kŕmenie','bottle'],['s','Stolica','poop'],['d','Doplnky','pill']],V);
  let body: string;
  if(V==='j')body=statsJ(months);
  else if(V==='s')body=statsS(list,months);
  else if(V==='d')body=statsD(list,months);
  else body=milkStats(list,months);
  $('p-stats').innerHTML=sw+body+recordsHtml(V);
  drawStatsCharts();
  syncDates();
}
export function drawCharts(): void {
  const c1=$('ch1');if(!c1)return;
  const list=all(),g=groupByDay(list);
  const W=Math.max(280,c1.clientWidth||320);
  // graf 1 + 2: dni mesiaca od prvého záznamu po posledný (alebo dnes)
  const keys=[...g.keys()].filter(k=>inPeriod(k)).sort();
  if(!keys.length){c1.innerHTML=$('ch2').innerHTML='<div class="empty">V tomto období nie sú záznamy.</div>'}
  else{
    let first=keys[0],last=keys[keys.length-1];
    if(S.per!=='m'){first=weekStartKey();last=todayKey()}
    else if(todayKey().startsWith(S.month)&&todayKey()>last)last=todayKey();
    const ds: string[]=[];for(let d=new Date(+first.slice(0,4),+first.slice(5,7)-1,+first.slice(8)),e=new Date(+last.slice(0,4),+last.slice(5,7)-1,+last.slice(8));d<=e;d.setDate(d.getDate()+1))ds.push(dayKey(d));
    const labels=ds.map(k=>(+k.slice(8))+'.'+(+k.slice(5,7))+'.');
    const val=(k: string,f: (x: DayGroup)=>number)=>g.get(k)?f(g.get(k)!):0;
    const mls=ds.map(k=>val(k,x=>x.ml));
    const st=periodStats(list);
    const pi=ds.indexOf(todayKey());
    c1.innerHTML=barChart({W,labels,series:[{values:mls,cls:'cfeed',unit:' ml',name:'ml'}],avg:st.avgDay||0,vals:ds.length<=12,partial:pi,
      aria:'Denný príjem mlieka v ml, priemer '+st.avgDay+' ml'});
    $('ch2').innerHTML=barChart({W,labels,series:[{values:ds.map(k=>val(k,x=>x.feeds.length)),cls:'cfeed',name:'kŕmenia'}],
      vals:ds.length<=10,aria:'Počet kŕmení za deň'});
  }
  const day=g.get(S.chartDay),feeds=day?day.feeds:[];
  $('ch3').innerHTML=feeds.length?barChart({W,labels:feeds.map(f=>f.t.slice(11)),series:[{values:feeds.map(f=>f.ml||0),cls:'cfeed',unit:' ml',name:'ml'}],vals:true,labelW:40,
      aria:'Dávky mlieka počas dňa '+S.chartDay}):'<div class="empty">V tento deň nie sú zapísané žiadne kŕmenia.</div>';
}
