import { nf, shortDate, viewSw } from './growth.js';
import { SUPS } from './icons.js';
import { S } from './state.js';
import { stage } from './stage.js';
import { foodIc } from './foods.js';
import { ic } from './icons.js';
import type { DayGroup, Entry } from './types.js';
import { all, groupByDay, lastOf, monthStats } from './today.js';
import { $, MONTHS, dayKey, esc, pad, parseT, sum, todayKey } from './util.js';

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
  if(o.avg){s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y(o.avg)}" y2="${y(o.avg)}" stroke="var(--poop)" stroke-width="1.5" stroke-dasharray="5 4"/>
    <text x="${W-m.r}" y="${y(o.avg)-5}" text-anchor="end" style="fill:var(--poop);font-weight:650">Ø ${nf(o.avg,1)}${o.avgUnit??' ml'}</text>`}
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
  if(!w.n)return'<div class="card empty">Zatiaľ málo dát.<br><small>Prehľad sa objaví po pár dňoch zápisov.</small></div>';
  const df=p.n?w.ml-p.ml:null;
  return`<div class="grid5"><div class="card stat"><small>Priemer za deň</small><b>${w.ml} ml</b>
      <span>${df==null?'bez porovnania s predošlým týždňom':'<span class="'+(df>=0?'up':'down')+'" style="font-weight:800">'+(df>=0?'+':'−')+Math.abs(df)+' ml</span> oproti predošlým 7 dňom ('+p.ml+' ml)'}</span></div>
    <div class="card stat"><small>Kŕmení za deň</small><b>${String(w.cnt).replace('.',',')}</b><span>priemer</span></div>
    <div class="card stat"><small>Spolu za týždeň</small><b>${w.tot.toLocaleString('sk-SK')} ml</b><span>${w.n} ${w.n===1?'deň':w.n<5?'dni':'dní'} bez dneška</span></div></div>`;
}
export function monthSelHtml(months: string[]): string {return`<select id="monthSel" aria-label="Mesiac">${months.map(m=>`<option value="${m}"${m===S.month?' selected':''}>${MONTHS[+m.slice(5)-1]} ${m.slice(0,4)}</option>`).join('')}</select>`}
export function daysCount(ym: string): number { // koľko dní mesiaca už „bežalo“ (od prvého záznamu po dnes / koniec mesiaca)
  const [y,m]=ym.split('-').map(Number),dim=new Date(y,m,0).getDate(),tk=todayKey();
  const first=all().filter(e=>e.t.startsWith(ym)).map(e=>+e.t.slice(8,10)).sort((a,b)=>a-b)[0]||1;
  const last=tk.startsWith(ym)?+tk.slice(8):dim;
  return Math.max(1,last-first+1)}
export function fmtGap(min: number): string {const h=Math.floor(min/60);return h>=48?Math.floor(h/24)+' d '+(h%24)+' h':h>=1?h+' h '+(min%60?min%60+' min':''):min+' min'}
/** Pauzy medzi kŕmeniami (mlieko) v mesiaci – počíta sa pauza, ktorej koniec (ďalšie kŕmenie) padol do mesiaca. */
export function feedGaps(list: Entry[], ym: string): {longest: {m: number; from: string; to: string} | null; avg: number | null} {
  const ff=list.filter(e=>e.type==='k').sort((a,b)=>a.t<b.t?-1:a.t>b.t?1:0);
  let longest: {m: number; from: string; to: string} | null=null,sum=0,n=0;
  for(let i=1;i<ff.length;i++){
    if(!ff[i].t.startsWith(ym))continue;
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
  const q=stoolStats(list),w=q.a;
  const df=q.hasPrev?Math.round((q.a-q.p)/7*10)/10:null;
  return`<h2 style="margin-top:12px">Posledných 7 dní</h2>
    <div class="grid5"><div class="card stat"><small>Stolíc za deň</small><b>${nf(w/7,1)}</b><span>${df==null?'bez porovnania s predošlým týždňom':df===0?'rovnako ako predošlých 7 dní':'<span class="'+(df>=0?'up':'down')+'" style="font-weight:800">'+(df>=0?'+':'−')+nf(Math.abs(df),1)+'</span> oproti predošlým 7 dňom'}</span></div>
    <div class="card stat"><small>Spolu za týždeň</small><b>${w}</b><span>stolíc za 7 dní</span></div>
    <div class="card stat"><small>Posledná stolica</small>${(()=>{const l=lastOf(list,'s');return l?`<b>${fmtGap(Math.max(0,Math.round((Date.now()-+parseT(l.t))/60000)))}</b><span>naposledy o ${l.t.slice(11)}</span>`:'<b>–</b><span>&nbsp;</span>'})()}</div></div>
    <h2>Súhrn mesiaca</h2>${monthSelHtml(months)}
    <div class="grid5">
      <div class="card stat"><small>Počet stolíc</small><b>${q.month}</b><span>spolu za mesiac</span></div>
      <div class="card stat"><small>Denný priemer</small><b>${nf(q.perDay,1)}</b><span>stolíc za deň</span></div>
      <div class="card stat"><small>Najviac za deň</small><b>${q.best?q.best.n+'×':'–'}</b><span>${q.best?shortDate(q.best.d):'&nbsp;'}</span></div>
      <div class="card stat"><small>Priemerná pauza</small><b>${q.avgGap!=null?fmtGap(q.avgGap):'–'}</b><span>medzi stolicami</span></div>
      <div class="card stat" style="grid-column:1/-1"><small>Najdlhšia pauza</small><b>${q.gap?fmtGap(q.gap.m):'–'}</b><span>${q.gap?'do '+shortDate(q.gap.t.slice(0,10))+' o '+q.gap.t.slice(11):'&nbsp;'}</span></div>
    </div>
    <h2>Grafy</h2>
    <div class="charts">
      <div class="card"><h3>Stolice za deň</h3><div id="sc1"></div></div>
      <div class="card"><h3>Kedy počas dňa</h3><p class="sub">Počet stolíc v tomto mesiaci podľa času.</p><div id="sc2"></div></div>
    </div>`;
}
export function drawStoolCharts(): void {
  const c1=$('sc1');if(!c1)return;
  const g=groupByDay(all()),W=Math.max(280,c1.clientWidth||320);
  const [y,m]=S.month.split('-').map(Number),dim=new Date(y,m,0).getDate(),tk=todayKey();
  const keys=[...g.keys()].filter(k=>k.startsWith(S.month)&&g.get(k)!.poops.length).sort();
  if(!keys.length){c1.innerHTML=$('sc2').innerHTML='<div class="empty">V tomto mesiaci nie sú zapísané stolice.</div>';return}
  const first=+keys[0].slice(8),last=tk.startsWith(S.month)?Math.max(+tk.slice(8),+keys[keys.length-1].slice(8)):dim;
  const ds: string[]=[];for(let d=first;d<=last;d++)ds.push(S.month+'-'+pad(d));
  c1.innerHTML=barChart({W,labels:ds.map(k=>(+k.slice(8))+'.'+(+k.slice(5,7))+'.'),series:[{values:ds.map(k=>g.get(k)?g.get(k)!.poops.length:0),cls:'cpoop',name:'stolice'}],vals:ds.length<=12,partial:ds.indexOf(tk),aria:'Počet stolíc za deň'});
  const bins=Array(8).fill(0);all().filter(e=>e.type==='s'&&e.t.startsWith(S.month)).forEach(e=>{bins[Math.floor(+e.t.slice(11,13)/3)]++});
  $('sc2').innerHTML=barChart({W,labels:bins.map((_,i)=>i*3+'–'+(i*3+3)),series:[{values:bins,cls:'cpoop',name:'stolice'}],vals:true,labelW:40,aria:'Stolice podľa času počas dňa'});
}
export function statsD(list: Entry[], months: string[]): string {
  const [y,m]=S.month.split('-').map(Number),dim=new Date(y,m,0).getDate(),tk=todayKey(),off=(new Date(y,m-1,1).getDay()+6)%7;
  const dn=daysCount(S.month);
  const cards=SUPS.map(sp=>{
    const per: Record<number,number>={};let lastT='';
    list.forEach(e=>{if((e.sup||[]).includes(sp.k)){if(e.t.startsWith(S.month))per[+e.t.slice(8,10)]=(per[+e.t.slice(8,10)]||0)+1;if(e.t>lastT)lastT=e.t}});
    const days=Object.keys(per).length,total=Object.values(per).reduce((a,b)=>a+b,0);
    let cells='<i>Po</i><i>Ut</i><i>St</i><i>Št</i><i>Pi</i><i>So</i><i>Ne</i>'+'<u></u>'.repeat(off);
    for(let d=1;d<=dim;d++){const k=S.month+'-'+pad(d),n=per[d]||0,fut=k>tk;
      cells+=`<b class="${n?'on':''}${k===tk?' today':''}${fut?' fut':''}">${d}${n>1?`<sup>${n}×</sup>`:''}</b>`}
    return`<div class="card supcal sp-${sp.k}"><div class="sch"><span class="sci">${sp.e}</span><span><b>${esc(sp.n)}</b><small>podané v ${days} z ${dn} dní${total>days?' · spolu '+total+'×':''}</small></span></div>
      <div class="cal">${cells}</div>
      <p class="sub" style="margin:0 14px 12px">${lastT?'Naposledy: '+shortDate(lastT.slice(0,10))+' o '+lastT.slice(11):'Zatiaľ nepodané.'}</p></div>`}).join('');
  return`<h2 style="margin-top:12px">Doplnky v mesiaci</h2>${monthSelHtml(months)}${cards}`;
}
export function drawStatsCharts(): void {if(S.sview==='j'&&stage()==='toddler')drawFoodCharts();else if(S.sview==='s')drawStoolCharts();else if(!S.sview||S.sview==='k')drawCharts()}
/** Jedlo (od 12 mesiacov): jedlá v mesiaci podľa dní, najčastejšie a nové potraviny. */
const foodsOf=(ym: string)=>S.foods.filter(f=>f.d.startsWith(ym));
export function statsJ(months: string[]): string {
  const fs=foodsOf(S.month),tk=todayKey(),dayN=new Set(fs.map(f=>f.d)).size;
  const before=new Set(S.foods.filter(f=>f.d<S.month+'-01').map(f=>f.name.trim().toLowerCase()));
  const fresh=new Set(fs.map(f=>f.name.trim().toLowerCase()).filter(n=>!before.has(n))).size;
  const cnt=new Map<string,{n: string;c: number}>();fs.forEach(f=>{const k=f.name.trim().toLowerCase(),e=cnt.get(k)||{n:f.name,c:0};e.c++;cnt.set(k,e)});
  const top=[...cnt.values()].sort((a,b)=>b.c-a.c||(a.n<b.n?-1:1)).slice(0,6);
  const avg=dayN?Math.round(fs.length/dayN*10)/10:0;
  const rows=top.map(e=>`<li><div class="row"><span class="ico o" style="background:var(--feed-soft)">${ic(foodIc(e.n))}</span><span class="rmain"><b>${esc(e.n)}</b></span><span class="pill fr">${e.c}×</span></div></li>`).join('');
  return`<h2 style="margin-top:12px">Súhrn mesiaca</h2>${monthSelHtml(months)}
    <div class="grid5">
      <div class="card stat"><small>Počet jedál</small><b>${fs.length}</b><span>zapísaných za mesiac</span></div>
      <div class="card stat"><small>Jedál denne</small><b>${nf(avg,1)}</b><span>v dňoch so záznamom</span></div>
      <div class="card stat"><small>Nové potraviny</small><b>${fresh}</b><span>prvýkrát v mesiaci</span></div>
      <div class="card stat"><small>Dní so záznamom</small><b>${dayN}</b><span>${tk.startsWith(S.month)?'do dnes':'v mesiaci'}</span></div>
    </div>
    <h2>Grafy</h2>
    <div class="charts"><div class="card"><h3>Jedál za deň</h3><p class="sub">Čiarkovaná čiara je priemer.</p><div id="fch1"></div></div></div>
    <h2>Najčastejšie jedlá</h2>
    ${rows?`<div class="card"><ul class="list">${rows}</ul></div>`:'<div class="card"><div class="empty">V tomto mesiaci nie sú zapísané jedlá.</div></div>'}`;
}
export function drawFoodCharts(): void {
  const c=$('fch1');if(!c)return;
  const W=Math.max(280,c.clientWidth||320),[y,m]=S.month.split('-').map(Number),dim=new Date(y,m,0).getDate(),tk=todayKey();
  const fs=foodsOf(S.month);
  if(!fs.length){c.innerHTML='<div class="empty">V tomto mesiaci nie sú zapísané jedlá.</div>';return}
  const last=tk.startsWith(S.month)?+tk.slice(8):dim,ds: string[]=[];for(let d=1;d<=last;d++)ds.push(S.month+'-'+pad(d));
  const vals=ds.map(k=>fs.filter(f=>f.d===k).length),act=vals.filter(v=>v>0);
  c.innerHTML=barChart({W,labels:ds.map(k=>(+k.slice(8))+'.'+(+k.slice(5,7))+'.'),series:[{values:vals,cls:'cfeed',name:'jedlá'}],avg:act.length?sum(act)/act.length:0,avgUnit:'',vals:ds.length<=12,partial:tk.startsWith(S.month)?ds.indexOf(tk):undefined,aria:'Počet jedál za deň'});
}
export function histSw(): string {return viewSw('data-hs',[['l','Záznamy','cal'],['s','Štatistiky','chart']],S.hsview)}
let svTouched=false;
export function setSv(v: 'k'|'s'|'d'|'j'): void {svTouched=true;S.sview=v}
export function renderStats(): void {
  const td=stage()==='toddler',list=all(),months=monthsAvailable();let V=S.sview||'k';if(td&&!svTouched)V='j';if(V==='j'&&!td)V='k';S.sview=V;
  if(!S.month||!months.includes(S.month))S.month=months[0];
  const sw=viewSw('data-sv',[...(td?[['j','Jedlo','spoon'] as [string,string,string]]:[]),['k',td?'Mlieko':'Kŕmenie','bottle'],['s','Stolica','poop'],['d','Doplnky','pill']],V);
  let body: string;
  if(V==='j')body=statsJ(months);
  else if(V==='s')body=statsS(list,months);
  else if(V==='d')body=statsD(list,months);
  else{
    const st=monthStats(list,S.month);
    const days=[...groupByDay(list).keys()].sort();
    if(!S.chartDay)S.chartDay=days.includes(todayKey())?todayKey():(days[days.length-1]||todayKey());
    body=`    <h2 style="margin-top:12px">Posledných 7 dní</h2>
    ${weekCard(list)}
    <h2>Súhrn mesiaca</h2>
    ${monthSelHtml(months)}
    <div class="grid5">
      <div class="card stat"><small>Celkový objem</small><b>${st.total.toLocaleString('sk-SK')} ml</b><span>spolu za mesiac</span></div>
      <div class="card stat"><small>Denný priemer</small><b>${st.avgDay} ml</b><span>bez dnešného dňa</span></div>
      <div class="card stat"><small>Počet kŕmení</small><b>${st.feeds}</b><span>celkovo zapísaných</span></div>
      <div class="card stat"><small>Priemerná dávka</small><b>${st.avgDose} ml</b><span>na 1 kŕmenie</span></div>
      <div class="card stat"><small>Počet stolíc</small><b>${st.poops}</b><span>celkovo za mesiac</span></div>
      ${(()=>{const g=feedGaps(list,S.month),L=g.longest;
        const when=L?(L.from.slice(0,10)===L.to.slice(0,10)?shortDate(L.to.slice(0,10))+' '+L.from.slice(11)+' → '+L.to.slice(11):shortDate(L.from.slice(0,10))+' '+L.from.slice(11)+' → '+shortDate(L.to.slice(0,10))+' '+L.to.slice(11)):'&nbsp;';
        return`<div class="card stat" style="grid-column:1/-1"><small>Najdlhšia pauza medzi kŕmeniami</small><b>${L?fmtGap(L.m):'–'}</b><span>${when}${g.avg!=null?'<br>priemerná pauza '+fmtGap(g.avg):''}</span></div>`})()}
    </div>
    <h2>Grafy</h2>
    <div class="charts">
      <div class="card"><h3>Denný príjem mlieka</h3><p class="sub">Čiarkovaná čiara je denný priemer.</p><div id="ch1"></div></div>
      <div class="card"><h3>Počet kŕmení a stolíc za deň</h3>
        <div class="legend"><span><i style="background:var(--feed)"></i>Kŕmenia</span><span><i style="background:var(--poop)"></i>Stolice</span></div><div id="ch2"></div></div>
      <div class="card"><h3>Dávky počas dňa</h3><div class="f" style="margin:6px 4px 8px"><input type="date" id="chDay" value="${S.chartDay}" aria-label="Deň pre graf dávok"></div><div id="ch3"></div></div>
    </div>`;
  }
  $('p-stats').innerHTML=histSw()+sw+body;
  drawStatsCharts();
}
export function drawCharts(): void {
  const c1=$('ch1');if(!c1)return;
  const list=all(),g=groupByDay(list);
  const W=Math.max(280,c1.clientWidth||320);
  // graf 1 + 2: dni mesiaca od prvého záznamu po posledný (alebo dnes)
  const keys=[...g.keys()].filter(k=>k.startsWith(S.month)).sort();
  if(!keys.length){c1.innerHTML=$('ch2').innerHTML='<div class="empty">V tomto mesiaci nie sú záznamy.</div>'}
  else{
    const first=keys[0];let last=keys[keys.length-1];
    if(todayKey().startsWith(S.month)&&todayKey()>last)last=todayKey();
    const ds: string[]=[];for(let d=new Date(+first.slice(0,4),+first.slice(5,7)-1,+first.slice(8)),e=new Date(+last.slice(0,4),+last.slice(5,7)-1,+last.slice(8));d<=e;d.setDate(d.getDate()+1))ds.push(dayKey(d));
    const labels=ds.map(k=>(+k.slice(8))+'.'+(+k.slice(5,7))+'.');
    const val=(k: string,f: (x: DayGroup)=>number)=>g.get(k)?f(g.get(k)!):0;
    const mls=ds.map(k=>val(k,x=>x.ml));
    const st=monthStats(list,S.month);
    const pi=ds.indexOf(todayKey());
    c1.innerHTML=barChart({W,labels,series:[{values:mls,cls:'cfeed',unit:' ml',name:'ml'}],avg:st.avgDay||0,vals:ds.length<=12,partial:pi,
      aria:'Denný príjem mlieka v ml, priemer '+st.avgDay+' ml'});
    $('ch2').innerHTML=barChart({W,labels,series:[{values:ds.map(k=>val(k,x=>x.feeds.length)),cls:'cfeed',name:'kŕmenia'},{values:ds.map(k=>val(k,x=>x.poops.length)),cls:'cpoop',name:'stolice'}],
      vals:ds.length<=10,aria:'Počet kŕmení a stolíc za deň'});
  }
  const day=g.get(S.chartDay),feeds=day?day.feeds:[];
  $('ch3').innerHTML=feeds.length?barChart({W,labels:feeds.map(f=>f.t.slice(11)),series:[{values:feeds.map(f=>f.ml||0),cls:'cfeed',unit:' ml',name:'ml'}],vals:true,labelW:40,
      aria:'Dávky mlieka počas dňa '+S.chartDay}):'<div class="empty">V tento deň nie sú zapísané žiadne kŕmenia.</div>';
}
