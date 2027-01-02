import { dayRows, foodIc, foodItems, yesterdayOffer } from './foods.js';
import { toast } from './toast.js';
import { isNewEntry } from './fresh.js';
import { stage, stageNotice, TSLOTS } from './stage.js';
import { healthReminder } from './health.js';
import { animateBottle } from './anim.js';
import { ageD, fmtAge } from './growth.js';
import { SUPS, SUPS_ALL, ic } from './icons.js';
import { fmtGap, inPeriod } from './stats.js';
import { S } from './state.js';
import type { DayGroup, Entry, EntryType } from './types.js';
import { $, ago, dayKey, dayLabel, esc, nowTime, pad, parseT, store, sum, todayKey } from './util.js';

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
  return`<div class="supwrap"><button type="button" class="supadd" data-setsup>＋ Pridať doplnok</button><div class="supbar" data-n="${SUPS.length}">${SUPS.map(x=>{
    const g=items.filter(e=>(e.sup||[]).includes(x.k));
    const st=g.length?`✓ ${g[g.length-1].t.slice(11)}${g.length>1?' · '+g.length+'×':''}`:'ešte nie';
    return`<button type="button" class="sc${g.length?' on':''}" data-sup="${x.k}" aria-label="Zapísať ${esc(x.n)} teraz${g.length?' (dnes '+g.length+'×)':''}"><span class="sp" aria-hidden="true">＋</span><b><span class="se">${x.e}</span>${esc(x.n)}</b><small>${st}</small></button>`}).join('')}</div></div>`;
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
  const pend=(String(e.id).startsWith('tmp')?' pending':'')+(isNewEntry(e.id)?' isnew':'');
  const nb=isNewEntry(e.id)?'<i class="nbadge">nové</i>':'';
  if(e.type==='o'){
    const l=supsOf(e);
    return `<li><button class="row${pend}" data-edit="${esc(e.id)}">
    <span class="ico o">${l.map(x=>x.e).join('')||ic('pill')}</span>
    <span class="rmain"><b>${esc(l.map(x=>x.n).join(', ')||'Doplnok')}${nb}</b><small>${[ 'doplnok mimo kŕmenia',esc(e.who),esc(e.note)].filter(Boolean).join(' · ')}${e.editedAt||e.editedBy?' · '+editedTag(e):''}</small></span>
    <span class="rtime">${e.t.slice(11)}</span></button></li>`;
  }
  return `<li><button class="row${pend}" data-edit="${esc(e.id)}">
    <span class="ico ${e.type}">${ic(e.type==='k'?'bottle':'poop')}</span>
    <span class="rmain"><b>${e.type==='k'?(e.ml||'?')+' ml':'Stolica'}${nb}</b>${supIcons(e)}${meta?`<small>${meta}</small>`:''}</span>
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
/** Fľaška v hlavnej karte: štyri obrázky podľa toho, koľko z intervalu medzi kŕmeniami ešte ostáva (1 = plná). */
export function bottleImg(frac: number): string {
  return ic(frac>.75?'g_ui_flasaplna':frac>.4?'g_ui_flasapolovica':frac>.1?'g_ui_flasaskoroprazdna':'g_ui_flasaprazdna');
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
/** Jedlá cez deň: názov, čas „od“ (pre ＋), hranica do ktorej patrí (HH:MM). */
const TSLOT_IC = ['g_ui_ranajky', 'g_ui_desiata', 'g_ui_obed', 'g_ui_olovrant', 'g_ui_vecera'];
/** Karta Jedlo dnes pre batoľa (od 12 mesiacov): jedlá podľa denných jedál + malý riadok s mliekom. */
const dvIc=(n: 'dnes'|'vcera_hodina'|'vcera_spolu'): string=>ic('g_ui_dv_'+n);
/** Odhad celodenného množstva mlieka: dnes doteraz + priemer toho, čo sa za posledných ≤7 dní vypilo po tejto hodine. */
function milkForecast(g: Map<string, DayGroup>, tk: string, nt: string, soFar: number): number | null {
  const days = [...g.values()].filter(d => d.key < tk && d.ml > 0).sort((a, b) => (a.key < b.key ? 1 : -1)).slice(0, 7);
  if (days.length < 2) return null;
  const rem = sum(days, d => sum(d.feeds.filter(f => f.t.slice(11) > nt), f => f.ml || 0)) / days.length;
  if (rem < 10) return null; // deň je prakticky na konci, odhad už nič nehovorí
  return Math.max(soFar, Math.ceil((soFar + rem) / 10) * 10);
}
function toddlerCard(tk: string, t: DayGroup, yg?: DayGroup, fc?: number | null): string {
  const fs = S.foods.filter(f => f.d === tk);
  const btns = TSLOTS.map(([n, rng, def, to], i) => {
    const from = i ? TSLOTS[i - 1][3] : '00:00';
    const c = fs.filter(f => f.t && f.t >= from && f.t < to).length;
    return `<button type="button" class="tdq${c ? ' on' : ''}" data-addf="${def}" aria-label="Pridať jedlo – ${n}${c ? ', už zapísané ' + c + '×' : ''}">${ic(TSLOT_IC[i])}<b>${n}</b><span>${c ? '✓' + (c > 1 ? ' ' + c + '×' : '') : '＋'}</span></button>`;
  }).join('');
  const o = yesterdayOffer();
  const offer = o ? `<button type="button" class="tdy" data-copyf="${o.slot}"><span aria-hidden="true">↻</span><span><b>${o.name} ako včera</b><small>${esc(o.names.join(', '))}</small></span></button>` : '';
  const lf = lastOf(all(), 'k');
  const milk = `<div class="tdm">${ic('g_ui_flasapolovica')}<span>Mlieko dnes <b>${t.ml} ml</b> · ${t.feeds.length}×${lf ? ` · posledné <b>${lf.t.slice(11)}</b>` : ''}${fc ? ` · odhad dňa <b>~${fc} ml</b>` : ''}</span></div>${yg && yg.ml > 0 ? `<div class="tdm tdy2" title="Včera spolu" aria-label="Včera spolu">${dvIc('vcera_spolu')}<span class="tdyt"><span><b>${yg.ml} ml</b> · ${yg.feeds.length}×</span><em>včera spolu</em></span></div>` : ''}`;
  return `<div class="card tdl"><div class="tdh"><b>Pridať jedlo</b><span>dnes ${fs.length} ${fs.length === 1 ? 'jedlo' : fs.length >= 2 && fs.length <= 4 ? 'jedlá' : 'jedál'}</span></div><div class="tdqs">${btns}</div>${offer}${milk}</div>`;
}
export function renderToday(): void {
  const list=all(),g=groupByDay(list),tk=todayKey();
  const t: DayGroup=g.get(tk)||{key:tk,feeds:[],poops:[],ml:0,items:[]};
  const y=new Date();y.setDate(y.getDate()-1);const yk=dayKey(y),yg=g.get(yk);
  const lf=lastOf(list,'k'),ls=lastOf(list,'s'),tod=timeOfDay(),iv=avgInterval(list);
  // hero: len to hlavné (čas od kŕmenia, ďalšie kŕmenie, dnes); zvyšok je v rozbaľovacích podrobnostiach
  let botHtml: string,big: string,nextLine: string,detLast='',late=false,barHtml='',lastT='',stCls='',stLab='Zatiaľ nič',pct=0;
  if(lf){
    const el=Date.now()-+parseT(lf.t),frac=el/(iv*60000),fe=fmtElapsed(el);
    late=frac>=1;
    pct=Math.round(Math.min(1,frac)*100);
    stCls=late?' st-late':frac>=.8?' st-soon':'';
    stLab=late?'Čas kŕmiť':frac>=.8?'Čoskoro':'V pohode';
    botHtml=bottleImg(1-Math.min(1,frac));
    barHtml=`<div class="h2bar" role="img" aria-label="Priebeh intervalu medzi kŕmeniami"><i style="width:${Math.round(Math.min(1,frac)*100)}%"></i></div>`;
    const nx=new Date(+parseT(lf.t)+iv*60000);
    big=`<div class="hlab">Od posledného kŕmenia</div><div class="hbig">${fe.big}<small>${fe.unit}</small></div>`;
    const nt2=`${pad(nx.getHours())}:${pad(nx.getMinutes())}`;
    nextLine=`<span class="npill"><svg class="ic nclk" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 7 4 10M25 7l3 3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="16" cy="17" r="9.5" fill="#fff" stroke="currentColor" stroke-width="2.6"/><path d="M16 11.5V17l3.6 2.4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><span>${late?'malo byť':'ďalšie'} ~<b>${nt2}</b></span></span>`;
    detLast=`<div class="hd"><small>Posledné kŕmenie</small><b>${lf.ml} ml</b>${lf.t.slice(0,10)!==tk?` <span class="hs">${dayLabel(lf.t.slice(0,10)).big}</span>`:''}</div>`;
    lastT=lf.t.slice(11);
  }else{
    botHtml=bottleImg(0);
    big=`<div class="hlab">Kŕmenie</div><div class="hbig hnone">zatiaľ nič</div>`;
    nextLine='<span></span>';
  }
  // porovnanie: koľko bolo celkovo včera o tomto čase
  const nt=nowTime(),ySoFar=yg?sum(yg.feeds.filter(f=>f.t.slice(11)<=nt),f=>f.ml||0):0,dY=t.ml-ySoFar;
  const cmp=yg&&yg.ml>0?`<span class="h2y" title="Včera do tejto hodiny" aria-label="Včera do tejto hodiny">${dvIc('vcera_hodina')}<span class="h2t"><span><b>${ySoFar} ml</b> <span class="${dY>=0?'up':'down'}">${dY>=0?'+':'−'}${Math.abs(dY)}</span></span><small>včera do ${nt}</small></span></span>`:'';
  const fc=milkForecast(g,tk,nt,t.ml);
  const ref=yg&&yg.ml>0?yg.ml:700;
  const toddler = stage() === 'toddler';
  $('p-today').innerHTML=`
    ${stageNotice()}
    ${toddler ? toddlerCard(tk, t, yg, fc) : `<div class="card hero h2${stCls}">
      <div class="h2top"><span class="h2st"><i></i>${stLab}</span><button type="button" class="h2tg" data-hmore aria-expanded="${store('heroMore')==='1'}">Podrobnosti <span class="chev">▾</span></button></div>
      <div class="hero-flex"><div class="hbot${late?' late':''}">${botHtml}</div><div class="hero-txt">${big}</div></div>
      ${barHtml}<div class="h2tick"><span class="h2lt">${lastT}</span>${nextLine}</div>
      <div class="h2row"><span class="h2day" title="Dnes" aria-label="Dnes">${dvIc('dnes')}<span class="h2t"><span><b>${t.ml} ml</b> · ${t.feeds.length}×</span><small>dnes${fc?` · odhad dňa ~${fc} ml`:''}</small></span></span>${cmp}</div>
      ${yg&&yg.ml>0?`<div class="h2yt" title="Včera spolu" aria-label="Včera spolu">${dvIc('vcera_spolu')}<span class="h2t"><span><b>${yg.ml} ml</b> · ${yg.feeds.length}×</span><small>včera spolu</small></span></div>`:''}
      <div class="h2more${store('heroMore')==='1'?'':' closed'}"${store('heroMore')==='1'?'':' inert'}><div class="h2in">
        ${ageLine()?`<div class="greet">${ageLine()}</div>`:''}
        <div class="hds">${detLast}<div class="hd"><small>Obvyklý odstup</small><b>${Math.floor(iv/60)} h ${pad(Math.round(iv%60))} min</b></div></div>
        ${dayStrip(t)}
      </div></div>
    </div>`}
    ${healthReminder()}
    ${supBar(t.items)}
    <h2>Dnešné záznamy</h2>
    <div class="card">${t.items.length||foodItems(tk).length?`<ul class="list">${dayRows(tk,t.items,rowHtml)}</ul>`:`<div class="empty"><span class="big">${ic('teddy')}</span>Dnes zatiaľ nič nezapísané.<br><small>${toddler?'Jedlo pridáš tlačidlami hore, mlieko tlačidlom ＋.':'Prvé kŕmenie pridáš tlačidlom hore.'}</small></div>`}</div>`;
  animateBottle(t.ml,pct);
}

export function daySup(d: DayGroup): string {
  return`<span class="daysup" aria-label="Doplnky v ten deň">${SUPS.map(x=>{
    const n=d.items.filter(e=>(e.sup||[]).includes(x.k)).length;
    return`<span class="ds${n?' on':''}" title="${esc(x.n)}${n?'':' – nepodané'}"><span aria-hidden="true">${x.e}</span>${n?'✓'+(n>1?' '+n+'×':''):'–'}<span class="sr"> ${esc(x.n)}${n?' podané':' nepodané'}</span></span>`}).join('')}</span>`;
}
/** Záznamy vybranej kategórie (dni za zvolené obdobie, najnovšie hore). */
export function recordsHtml(view: 'k' | 's' | 'd' | 'j'): string {
  const inP=(k: string): boolean=>inPeriod(k+' 00:00');
  const g=groupByDay(all());
  let days: {k: string; head: string; rows: string; meter: number; sup?: string}[]=[];
  if(view==='j'){
    const ks=[...new Set(S.foods.map(f=>f.d))].filter(inP).sort().reverse();
    days=ks.map(k=>({k,head:`<span class="pill k">${foodItems(k).length}× ${ic('spoon')}</span>`,rows:dayRows(k,[],rowHtml),meter:0}));
  }else{
    const max=Math.max(1,...[...g.values()].map(d=>d.ml));
    [...g.keys()].filter(inP).sort().reverse().forEach(k=>{
      const d=g.get(k)!,keep=(e: Entry): boolean=>view==='k'?e.type==='k':view==='s'?e.type==='s':((e.sup||[]).length>0||e.type==='o');
      const items=d.items.filter(keep);if(!items.length)return;
      const fd: DayGroup={...d,items,feeds:items.filter(e=>e.type==='k'),poops:items.filter(e=>e.type==='s')};
      const head=view==='k'?`<span class="pill k">${d.ml} ml</span><span class="pill k">${fd.feeds.length}×${ic('bottle')}</span>`:view==='s'?`<span class="pill s">${fd.poops.length}×${ic('poop')}</span>`:'';
      days.push({k,head,rows:items.slice().sort((a,b)=>a.t<b.t?1:-1).map(rowHtml).join(''),meter:view==='k'?Math.round(d.ml/max*100):0,sup:view==='d'?daySup(fd):''});
    });
  }
  const cards=days.map(d=>{
    const lb=dayLabel(d.k),open=S.open.has(d.k),sup=d.sup||'';
    return`<div class="card day"><button class="dayhead" data-day="${d.k}" aria-expanded="${open}">
      <span class="d"><b>${lb.big}</b><small>${lb.small}</small>${view==='k'?`<span class="meter"><i style="width:${d.meter}%"></i></span>`:''}</span>
      ${d.head}<span class="chev" aria-hidden="true">▸</span></button>${sup}
      ${open?`<div class="daybody"><ul class="list">${d.rows}</ul></div>`:''}</div>`}).join('');
  return`<h2 class="recs">Záznamy</h2>${cards||`<div class="card empty">${ic('teddy')}<br>V tomto období nie sú žiadne záznamy.</div>`}`;
}
