import { foodRows, solidsCard } from './foods.js';
import { stage } from './stage.js';
import { animateBottle } from './anim.js';
import { ageD, fmtAge } from './growth.js';
import { SUPS, SUPS_ALL, ic } from './icons.js';
import { fmtGap } from './stats.js';
import { S } from './state.js';
import type { DayGroup, Entry, EntryType } from './types.js';
import { $, ago, dayKey, dayLabel, esc, nowTime, pad, parseT, sum, todayKey } from './util.js';

/* ---------- odvodené dáta ---------- */
export function all(): Entry[] {return S.entries.concat(S.temps).sort((a,b)=>a.t<b.t?-1:a.t>b.t?1:a.id<b.id?-1:1)}
export function groupByDay(list: Entry[]): Map<string, DayGroup> {
  const m=new Map<string, DayGroup>();
  for(const e of list){
    const k=e.t.slice(0,10);let g=m.get(k);
    if(!g){g={key:k,feeds:[],poops:[],ml:0,items:[]};m.set(k,g)}
    g.items.push(e);
    if(e.type==='k'){g.feeds.push(e);g.ml+=e.ml||0}else if(e.type==='s')g.poops.push(e);
  }
  return m;
}
export function monthStats(list: Entry[], ym: string) {
  const L=list.filter(e=>e.t.startsWith(ym));
  const feeds=L.filter(e=>e.type==='k');
  const total=sum(feeds,e=>e.ml||0);
  const g=groupByDay(feeds);
  let days=[...g.keys()].filter(k=>k!==todayKey());
  if(!days.length)days=[...g.keys()];
  const avgDay=days.length?Math.round(sum(days,k=>g.get(k)!.ml)/days.length):0;
  return{total,avgDay,feeds:feeds.length,avgDose:feeds.length?Math.round(total/feeds.length):0,poops:L.filter(e=>e.type==='s').length};
}

/* ---------- vykresľovanie ---------- */
const supsOf=(e: Entry)=>(e.sup||[]).map(k=>SUPS_ALL.find(x=>x.k===k)).filter((x): x is (typeof SUPS)[number]=>!!x);
export function supIcons(e: Entry): string {
  const l=supsOf(e);
  return l.length?` <span class="supic" title="${esc(l.map(x=>x.n).join(', '))}" aria-label="${esc(l.map(x=>x.n).join(', '))}">${l.map(x=>x.e).join('')}</span>`:'';
}
export function supBar(items: Entry[]): string {
  return`<div class="supbar">${SUPS.map(x=>{
    const g=items.filter(e=>(e.sup||[]).includes(x.k));
    const st=g.length?`✓ ${g[g.length-1].t.slice(11)}${g.length>1?' · '+g.length+'×':''}`:'ešte nie';
    return`<button type="button" class="sc${g.length?' on':''}" data-sup="${x.k}" aria-label="Zapísať ${esc(x.n)} teraz${g.length?' (dnes '+g.length+'×)':''}"><span class="sp" aria-hidden="true">＋</span><b><span class="se">${x.e}</span>${esc(x.n)}</b><small>${st}</small></button>`}).join('')}</div>`;
}
const PEN='<svg class="pen" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16.500 4.500a2 2 0 0 1 3 3L8 19z" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round"/></svg>';
/** Malá značka „upravil …“ (kto a kedy). */
function editedTag(e: Entry): string {
  if(!e.editedAt&&!e.editedBy)return'';
  const d=(e.editedAt||'').slice(0,10),same=d===todayKey();
  const when=e.editedAt?(same?e.editedAt.slice(11):d.slice(8)+'. '+d.slice(5,7)+'. '+e.editedAt.slice(11)):'';
  const txt=[e.editedBy&&e.editedBy!==e.who?e.editedBy:'',when].filter(Boolean).join(' · ')||e.editedBy||'';
  return`<span class="edt" title="Upravil: ${esc([e.editedBy,when].filter(Boolean).join(', '))}">${PEN}${esc(txt)}</span>`;
}
export function rowHtml(e: Entry): string {
  const meta=[esc(e.who),esc(e.note)].filter(Boolean).join(' · ')+(e.editedAt||e.editedBy?(e.who||e.note?' · ':'')+editedTag(e):'');
  const pend=String(e.id).startsWith('tmp')?' pending':'';
  if(e.type==='o'){
    const l=supsOf(e);
    return `<li><button class="row${pend}" data-edit="${esc(e.id)}">
    <span class="ico o">${l.map(x=>x.e).join('')||ic('pill')}</span>
    <span class="rmain"><b>${esc(l.map(x=>x.n).join(', ')||'Doplnok')}</b><small>${[ 'doplnok mimo kŕmenia',esc(e.who),esc(e.note)].filter(Boolean).join(' · ')}${e.editedAt||e.editedBy?' · '+editedTag(e):''}</small></span>
    <span class="rtime">${e.t.slice(11)}</span></button></li>`;
  }
  return `<li><button class="row${pend}" data-edit="${esc(e.id)}">
    <span class="ico ${e.type}">${ic(e.type==='k'?'bottle':'poop')}</span>
    <span class="rmain"><b>${e.type==='k'?(e.ml||'?')+' ml':'Stolica'}</b>${supIcons(e)}${meta?`<small>${meta}</small>`:''}</span>
    <span class="rtime">${(+e.t.slice(11,13)>=22||+e.t.slice(11,13)<6)?`<span class="moon" aria-label="v noci">${ic('moon')}</span>`:''}${e.t.slice(11)}</span></button></li>`;
}
export function lastOf(list: Entry[], type: EntryType): Entry | null {for(let i=list.length-1;i>=0;i--)if(list[i].type===type&&+parseT(list[i].t)<=Date.now()+60000)return list[i];return null}

export function avgInterval(list: Entry[]): number {
  const f=list.filter(e=>e.type==='k'&&!String(e.id).startsWith('tmp')).slice(-40),iv: number[]=[];
  for(let i=1;i<f.length;i++){const d=(+parseT(f[i].t)-+parseT(f[i-1].t))/60000;if(d>20&&d<420)iv.push(d)}
  return iv.length?Math.round(sum(iv)/iv.length/5)*5:180;
}
export function fmtElapsed(ms: number): {big:string;unit:string} {
  const m=Math.max(0,Math.floor(ms/60000));
  if(m<60)return{big:String(m),unit:'min'};
  if(m<1440)return{big:Math.floor(m/60)+':'+pad(m%60),unit:'hod'};
  return{big:Math.floor(m/1440)+' d',unit:Math.floor(m%1440/60)+' hod'};
}
export function timeOfDay(): {c:string;sky:string;g:string} {const h=new Date().getHours();
  return h>=5&&h<10?{c:'morning',sky:ic('sunrise'),g:'Dobré ráno'}:h>=10&&h<18?{c:'day',sky:ic('g_ui_den'),g:'Dobrý deň'}:h>=18&&h<22?{c:'evening',sky:ic('sunset'),g:'Dobrý večer'}:{c:'night',sky:ic('moon'),g:'Dobrú noc'}}
export function bottleSvg(frac: number, cid = 'bc'): string {
  const f=Math.max(.04,Math.min(1,frac)),top=34,bot=100,h=(bot-top)*f,y=bot-h;
  const marks=[0,1,2,3].map(i=>`<line x1="38" x2="${i%2?44:48}" y1="${top+(bot-top)*i/4+(bot-top)/8}" y2="${top+(bot-top)*i/4+(bot-top)/8}" stroke="var(--feed)" stroke-width="1.4" opacity=".55"/>`).join('');
  return `<svg class="bottle" viewBox="0 0 60 110" aria-hidden="true">
    <defs><clipPath id="${cid}"><rect x="10" y="${top}" width="40" height="${bot-top}" rx="9"/></clipPath></defs>
    <path d="M24 6c0-3 2-5 6-5s6 2 6 5v8H24z" fill="var(--poop)" opacity=".85"/>
    <rect x="17" y="13" width="26" height="9" rx="3" fill="var(--feed)"/>
    <rect x="13" y="21" width="34" height="14" rx="5" fill="var(--feed)" opacity=".85"/>
    <rect x="10" y="${top}" width="40" height="${bot-top}" rx="9" fill="var(--feed-soft)" stroke="var(--feed)" stroke-width="2"/>
    <g clip-path="url(#${cid})"><g class="milk"><rect x="10" y="${y}" width="40" height="${h+2}" fill="var(--milk)"/>
      <path d="M10 ${y}q5-4 10 0t10 0t10 0t10 0v3H10z" fill="var(--milk)"/></g></g>${marks}</svg>`;
}
export function ageLine(): string {
  const st=S.growth.settings||{};if(!st.birth)return'';
  const d=ageD(todayKey(),st.birth);if(!(d>=0))return'';
  const nm=st.name?esc(st.name):'Bábätko';
  return`<span class="agel"><i class="dotsep"> · </i>${nm} ${fmtAge(d)}</span>`}
export function dayStrip(t: DayGroup): string {
  const pos=(s: string)=>((+s.slice(11,13))*60+(+s.slice(14,16)))/1440*100,n=new Date(),np=(n.getHours()*60+n.getMinutes())/1440*100;
  const dots=t.items.filter(e=>e.type==='k'||e.type==='s').map(e=>`<i class="sd ${e.type==='k'?'f':'p'}" style="left:${pos(e.t).toFixed(1)}%">${ic(e.type==='k'?'bottle':'poop')}</i>`).join('');
  return`<div class="strip" aria-label="Dnešný deň"><div class="sbar">${[3,6,9,12,15,18,21].map(h=>`<u class="stk" style="left:${h/24*100}%"></u>`).join('')}<span class="sfill" style="width:${np.toFixed(1)}%"></span>${dots}</div>
    <div class="sax">${[0,3,6,9,12,15,18,21,24].map(h=>`<span style="left:${h/24*100}%">${h}</span>`).join('')}</div></div>`}
export function renderToday(): void {
  const list=all(),g=groupByDay(list),tk=todayKey();
  const t: DayGroup=g.get(tk)||{key:tk,feeds:[],poops:[],ml:0,items:[]};
  const y=new Date();y.setDate(y.getDate()-1);const yk=dayKey(y),yg=g.get(yk);
  const lf=lastOf(list,'k'),ls=lastOf(list,'s'),tod=timeOfDay(),iv=avgInterval(list);
  // hero: fľaška sa vyprázdňuje podľa času od posledného kŕmenia; pod časom len dva stručné riadky
  let botHtml: string,txt: string,late=false;
  if(lf){
    const el=Date.now()-+parseT(lf.t),frac=el/(iv*60000),fe=fmtElapsed(el);
    late=frac>=1;
    botHtml=bottleSvg(1-Math.min(1,frac),'bh');
    const nx=new Date(+parseT(lf.t)+iv*60000);
    const nextLine=late?`<div class="hl2 late">${ic('bottle')}<span>Už je čas na kŕmenie</span></div>`
      :`<div class="hl2"><span class="npill"><svg class="ic nclk" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 7 4 10M25 7l3 3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="16" cy="17" r="9.5" fill="#fff" stroke="currentColor" stroke-width="2.6"/><path d="M16 11.5V17l3.6 2.4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><span>~<b>${pad(nx.getHours())}:${pad(nx.getMinutes())}</b></span></span></div>`;
    txt=`<div class="hbig">${fe.big}<small>${fe.unit}</small></div>
      <div class="hero-main">${lf.t.slice(11)} · ${lf.ml} ml</div>
      ${lf.t.slice(0,10)!==tk?`<div class="hero-sub">${dayLabel(lf.t.slice(0,10)).big}</div>`:''}
      ${nextLine}`;
  }else{
    botHtml=bottleSvg(0,'bh');
    txt=`<div class="hero-main">zatiaľ nič</div>`;
  }
  // porovnanie: koľko bolo celkovo včera o tomto čase
  const nt=nowTime(),ySoFar=yg?sum(yg.feeds.filter(f=>f.t.slice(11)<=nt),f=>f.ml||0):0,dY=t.ml-ySoFar;
  const cmp=yg&&yg.ml>0?`<span class="ypill"><svg class="ic yclk" viewBox="0 0 32 32" aria-hidden="true"><path d="M5.5 16a10.5 10.5 0 1 0 3.2-7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M5 4.5v5h5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M16 10.5V16l3.4 2.2" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><span>včera <strong>${ySoFar} ml</strong></span> <span class="${dY>=0?'up':'down'}" style="font-weight:800;display:inline">${dY>=0?'+':'−'}${Math.abs(dY)}</span></span>`:'zatiaľ bez porovnania';
  const ref=yg&&yg.ml>0?yg.ml:700;
  $('p-today').innerHTML=`
    <div class="card hero ${tod.c}"><div class="sky" aria-hidden="true">${tod.sky}</div>
      <div class="hero-flex"><div class="hbot${late?' late':''}">${botHtml}</div><div class="hero-txt"><div class="greet">${tod.g}${S.who?', '+esc(S.who):''}${ageLine()}</div>${txt}</div>
        <div class="hero-side"><div class="bc-main"><small>Dnes · ${t.feeds.length}× kŕmenie</small><b>${t.ml} ml</b><span>${cmp}</span></div></div></div>
      ${dayStrip(t)}
      </div>
    <div class="actions">
      <button class="act feed" data-add="k"><span class="plus" aria-hidden="true">+</span><span class="e">${ic('bottle')}</span><span class="lbl"><small>Pridať</small>kŕmenie</span></button>
      <button class="act poop" data-add="s"><span class="plus" aria-hidden="true">+</span><span class="e">${ic('poop')}</span><span class="lbl"><small>Pridať</small>stolicu</span></button>
    </div>
    ${stage()==='solids'?solidsCard():''}
    ${supBar(t.items)}
    <h2>Dnešné záznamy</h2>
    <div class="card">${t.items.length||foodRows(tk)?`<ul class="list">${foodRows(tk)}${t.items.slice().reverse().map(rowHtml).join('')}</ul>`:`<div class="empty"><span class="big">${ic('teddy')}</span>Dnes zatiaľ nič nezapísané.<br><small>Prvé kŕmenie pridáš tlačidlom hore.</small></div>`}</div>`;
  animateBottle(t.ml,lf?1-Math.min(1,(Date.now()-+parseT(lf.t))/(iv*60000)):0);
}

export function daySup(d: DayGroup): string {
  return`<span class="daysup" aria-label="Doplnky v ten deň">${SUPS.map(x=>{
    const n=d.items.filter(e=>(e.sup||[]).includes(x.k)).length;
    return`<span class="ds${n?' on':''}" title="${esc(x.n)}${n?'':' – nepodané'}"><span aria-hidden="true">${x.e}</span>${n?'✓'+(n>1?' '+n+'×':''):'–'}<span class="sr"> ${esc(x.n)}${n?' podané':' nepodané'}</span></span>`}).join('')}</span>`;
}
export function renderHist(): void {
  const g=groupByDay(all());
  const keys=[...g.keys()].sort().reverse();
  const maxMl=Math.max(1,...[...g.values()].map(d=>d.ml));
  const shown=keys.slice(0,S.histCount);
  $('p-hist').innerHTML=`
    <div class="toolbar" style="justify-content:space-between;margin-bottom:2px">
      <h2 style="margin:6px 2px">História</h2>
      <button class="btn primary sm" data-add="k" data-any="1">＋ Pridať záznam</button>
    </div>
    ${shown.length?shown.map(k=>{
      const d=g.get(k)!,lb=dayLabel(k),open=S.open.has(k);
      return`<div class="card day"><button class="dayhead" data-day="${k}" aria-expanded="${open}">
        <span class="d"><b>${lb.big}</b><small>${lb.small}</small><span class="meter"><i style="width:${Math.round(d.ml/maxMl*100)}%"></i></span></span>
        <span class="pill k">${d.ml} ml</span><span class="pill k">${d.feeds.length}×${ic('bottle')}</span><span class="pill s">${d.poops.length}×${ic('poop')}</span>
        <span class="chev" aria-hidden="true">▸</span></button>
        ${daySup(d)}
        ${open?`<div class="daybody"><ul class="list">${foodRows(d.key)}${d.items.slice().reverse().map(rowHtml).join('')}</ul></div>`:''}</div>`}).join('')
      :'<div class="card empty">Zatiaľ žiadne záznamy.</div>'}
    ${keys.length>shown.length?`<button class="btn block" id="more">Zobraziť starších (${keys.length-shown.length} dní)</button>`:''}`;
}
