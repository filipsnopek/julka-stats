import { ic } from './icons.js';
import { announceMs, kgTxt, milestones } from './milestones.js';
import { render } from './render.js';
import { S } from './state.js';
import type { AppState, GrowthInput, GrowthRow } from './types.js';
import { niceStep } from './stats.js';
import { applyState, mutate, refresh } from './sync.js';
import { $, cleanTxt, esc, todayKey, uid } from './util.js';

/* ---------- rast ---------- */
export const WHO=[[0, 2800.0, 3232.0, 3700.0, 47.3, 49.1, 51.0], [7, 2900.0, 3300.0, 3800.0, 48.2, 50.0, 51.9], [14, 3100.0, 3600.0, 4100.0, 49.2, 51.1, 53.0], [21, 3350.0, 3900.0, 4450.0, 50.2, 52.1, 54.0], [28, 3600.0, 4150.0, 4750.0, 51.1, 53.0, 55.0], [30, 3650.0, 4187.0, 4800.0, 51.7, 53.7, 55.6], [42, 4000.0, 4600.0, 5250.0, 53.1, 55.1, 57.1], [61, 4500.0, 5128.0, 5850.0, 55.0, 57.1, 59.1], [91, 5150.0, 5845.0, 6650.0, 57.6, 59.8, 61.9], [122, 5650.0, 6423.0, 7300.0, 59.8, 62.1, 64.3], [152, 6100.0, 6898.0, 7850.0, 61.7, 64.0, 66.2], [183, 6450.0, 7297.0, 8300.0, 63.4, 65.7, 68.0], [213, 6750.0, 7642.0, 8700.0, 64.9, 67.3, 69.6], [244, 7000.0, 7948.0, 9050.0, 66.3, 68.7, 71.1], [274, 7250.0, 8225.0, 9350.0, 67.6, 70.1, 72.6], [304, 7500.0, 8481.0, 9650.0, 68.9, 71.5, 73.9], [335, 7700.0, 8719.0, 9950.0, 70.2, 72.8, 75.3], [365, 7900.0, 8948.0, 10200.0, 71.3, 74.0, 76.6], [456, 8450.0, 9600.0, 11000.0, 74.4, 77.5, 80.2], [548, 9000.0, 10200.0, 11700.0, 77.2, 80.7, 83.6], [639, 9550.0, 10850.0, 12400.0, 79.9, 83.7, 86.8], [730, 10100.0, 11500.0, 13100.0, 82.5, 86.4, 90.0]]; // [dni, váha P15, P50, P85 (g), dĺžka P15, P50, P85 (cm)] – dievčatá, z pôvodného excelu
export function whoAt(day: number, i: number): number {
  const d=Math.max(0,Math.min(day,WHO[WHO.length-1][0]));
  for(let k=1;k<WHO.length;k++){
    if(d<=WHO[k][0]){const a=WHO[k-1],b=WHO[k];return a[i]+(b[i]-a[i])*(d-a[0])/(b[0]-a[0])}
  }
  return WHO[WHO.length-1][i];
}
export const dparse=(k: string)=>new Date(+k.slice(0,4),+k.slice(5,7)-1,+k.slice(8,10));
export const ageD=(k: string,b: string): number=>Math.round((+dparse(k)-+dparse(b))/864e5);
export const nf=(n: number|string,d?: number): string=>Number(n).toLocaleString('sk-SK',{minimumFractionDigits:d||0,maximumFractionDigits:d||0});
export const shortDate=(k: string): string=>(+k.slice(8))+'. '+(+k.slice(5,7))+'.';
export function fmtAge(d: number): string {const w=Math.floor(d/7),r=d%7;return w+' týž.'+(r?' '+r+' d':'')}
export function posLabel(v: number, i: number, age: number): string {
  const a=whoAt(age,i),b=whoAt(age,i+1),c=whoAt(age,i+2);
  return v<a?'pod P15':v<b?'P15 – P50':v<c?'P50 – P85':'nad P85';
}
export function growthRows(): GrowthRow[] {return S.growth.rows.concat(S.gtemps).slice().sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0)}

export interface GrowthPoint { x: number; y: number; t: string; tip: string }
export interface GrowthChartOpts {
  W: number; H?: number; xmax: number;
  /** index v tabuľke WHO: 1 = váha, 4 = dĺžka */ i: number;
  pts: GrowthPoint[]; dec?: number; fmt: (v: number) => string; aria: string;
}
export function growthChart(o: GrowthChartOpts): string {
  const W=o.W,H=o.H||250,m={l:46,r:12,t:16,b:38};
  const pw=W-m.l-m.r,ph=H-m.t-m.b,xmax=o.xmax;
  const step=xmax<=126?7:30.4375;
  const wi=o.i; // 1 = váha, 4 = dĺžka
  const xs: number[]=[];for(let d=0;d<xmax;d+=7)xs.push(d);xs.push(xmax);
  const lo=xs.map(d=>whoAt(d,wi)),mid=xs.map(d=>whoAt(d,wi+1)),hi=xs.map(d=>whoAt(d,wi+2));
  const vals=o.pts.map(p=>p.y);
  const vmin=Math.min(...lo,...vals),vmax=Math.max(...hi,...vals);
  const ys=niceStep((vmax-vmin)/4);
  const y0=Math.floor(vmin/ys)*ys,y1=Math.ceil(vmax/ys)*ys;
  const X=(d: number)=>m.l+d/xmax*pw,Y=(v: number)=>m.t+ph-(v-y0)/(y1-y0)*ph;
  const line=(arr: number[])=>xs.map((d,i)=>X(d)+','+Y(arr[i])).join(' ');
  let s=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.aria)}">`;
  for(let v=y0;v<=y1+1e-9;v+=ys)s+=`<line class="grid" x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.l-6}" y="${Y(v)+4}" text-anchor="end">${nf(v,o.dec||0)}</text>`;
  const nsteps=Math.floor(xmax/step),every=Math.max(1,Math.ceil(nsteps/7));
  for(let k=0;k*step<=xmax+1e-9;k+=every){const x=X(k*step);s+=`<line class="grid" x1="${x}" x2="${x}" y1="${m.t+ph}" y2="${m.t+ph+4}"/><text x="${x}" y="${H-18}" text-anchor="middle">${k}</text>`}
  s+=`<text x="${m.l+pw/2}" y="${H-4}" text-anchor="middle">${xmax<=126?'vek (týždne)':'vek (mesiace)'}</text>`;
  const rev=xs.map((d,j)=>j).reverse().map(j=>X(xs[j])+','+Y(lo[j])).join(' ');
  s+=`<polygon points="${line(hi)} ${rev}" fill="var(--feed-soft)" opacity=".95"/>`;
  s+=`<polyline points="${line(hi)}" fill="none" stroke="var(--feed)" stroke-opacity=".35" stroke-width="1"/>`;
  s+=`<polyline points="${line(lo)}" fill="none" stroke="var(--feed)" stroke-opacity=".35" stroke-width="1"/>`;
  s+=`<polyline points="${line(mid)}" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  if(o.pts.length>1)s+=`<polyline points="${o.pts.map(p=>X(p.x)+','+Y(p.y)).join(' ')}" fill="none" stroke="var(--feed)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  o.pts.forEach((p,i)=>{
    const last=i===o.pts.length-1;
    s+=`<circle class="dot" data-r="${last?5:3.6}" cx="${X(p.x)}" cy="${Y(p.y)}" r="${last?5:3.6}" fill="${last?'var(--feed)':'var(--card)'}" stroke="var(--feed)" stroke-width="2"><title>${esc(p.t)}</title></circle>`;
  });
  o.pts.forEach((p,i)=>{s+=`<circle class="hit" data-i="${i}" cx="${X(p.x)}" cy="${Y(p.y)}" r="9" fill="transparent" tabindex="0" role="button" aria-label="${esc(p.t)}"/>`});
  const lp=o.pts[o.pts.length-1];
  if(lp){const end=X(lp.x)>W-60;s+=`<text class="val" x="${X(lp.x)+(end?4:0)}" y="${Y(lp.y)-10}" text-anchor="${end?'end':'middle'}">${esc(o.fmt(lp.y))}</text>`}
  return s+'</svg>';
}
export function sceneDecor(): string {
  return`<g opacity=".9"><path d="M22 34a9 9 0 0 1 .8-17.900A12 12 0 0 1 46 14a9.500 9.500 0 0 1 9 10 8 8 0 0 1-2 10z" fill="var(--feed-soft)"/>
    <path d="M296 40a7 7 0 0 1-.6-14A10 10 0 0 1 314 24a7 7 0 0 1 4 16z" fill="var(--feed-soft)"/>
    <path d="m318 8 1.600 3.400 3.400 1.600-3.400 1.600L318 18l-1.600-3.400-3.400-1.600 3.400-1.600z" fill="#ffc83d"/>
    <path d="m12 62 1.200 2.600 2.600 1.200-2.600 1.200L12 69.600l-1.200-2.600-2.600-1.200 2.600-1.200z" fill="#ff8fb1"/></g>`}
export function weightScene(w: number, age: number): string {
  // váha: modrý oblúk = hmotnosť, šedé pásmo na okraji = WHO P15–P85, čiarka = P50, ružová ručička ukazuje aktuálnu hodnotu
  const p15=whoAt(age,1),p50=whoAt(age,2),p85=whoAt(age,3);
  const lo=Math.floor(p15*.75/100)*100,hi=Math.ceil(p85*1.2/100)*100;
  const cx=170,cy=104,r=34,R=43,A0=150,SPAN=240;
  const fr=(v: number)=>Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
  const pt=(f: number,rr: number): [number,number]=>{const t=(A0+SPAN*f)*Math.PI/180;return[cx+rr*Math.cos(t),cy+rr*Math.sin(t)]};
  const arc=(f1: number,f2: number,rr: number)=>{const[x1,y1]=pt(f1,rr),[x2,y2]=pt(f2,rr);return`M${x1.toFixed(1)} ${y1.toFixed(1)}A${rr} ${rr} 0 ${(f2-f1)*SPAN>180?1:0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`};
  const f=Math.max(fr(w),.004),[nx,ny]=pt(f,r-3),[t1x,t1y]=pt(fr(p50),R-4),[t2x,t2y]=pt(fr(p50),R+4);
  const sweep=-(SPAN*f);
  return`<svg class="gscene" viewBox="0 0 340 190" aria-hidden="true">${sceneDecor()}
    <g><circle cx="244" cy="42" r="19" fill="#d89a5c"/><circle cx="229" cy="27" r="7.500" fill="#c8844a"/><circle cx="259" cy="27" r="7.500" fill="#c8844a"/><circle cx="229" cy="27" r="3.500" fill="#f3cf9a"/><circle cx="259" cy="27" r="3.500" fill="#f3cf9a"/>
      <circle cx="238" cy="42" r="2" fill="#3a2f4a"/><circle cx="251" cy="42" r="2" fill="#3a2f4a"/><ellipse cx="244.500" cy="49" rx="3" ry="2.200" fill="#3a2f4a"/><path d="M231 62l-8 6 12 2zM257 62l8 6-12 2z" fill="#ff7fa6"/></g>
    <rect x="60" y="56" width="220" height="118" rx="34" fill="#b8a4f5"/>
    <path d="M60 148h220v6a20 20 0 0 1-20 20H80a20 20 0 0 1-20-20z" fill="#8e78e0"/>
    <rect x="72" y="62" width="196" height="8" rx="4" fill="#d4c8fb"/>
    <ellipse cx="94" cy="178" rx="16" ry="5" fill="#6d59c4"/><ellipse cx="246" cy="178" rx="16" ry="5" fill="#6d59c4"/>
    <circle cx="${cx}" cy="${cy}" r="55" fill="var(--card)" stroke="#8e78e0" stroke-width="4"/>
    <path d="${arc(0,1,r)}" fill="none" stroke="var(--feed-soft)" stroke-width="9" stroke-linecap="round"/>
    <path d="${arc(fr(p15),fr(p85),R)}" fill="none" stroke="var(--muted)" stroke-opacity=".4" stroke-width="3.500"/>
    <path d="${arc(0,f,r)}" fill="none" stroke="var(--feed)" stroke-width="9" stroke-linecap="round"/>
    <line x1="${t1x.toFixed(1)}" y1="${t1y.toFixed(1)}" x2="${t2x.toFixed(1)}" y2="${t2y.toFixed(1)}" stroke="var(--muted)" stroke-width="1.800"/>
    <g class="needle" style="transform-origin:${cx}px ${cy}px;--from:${sweep.toFixed(0)}deg"><line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#ff7fa6" stroke-width="4" stroke-linecap="round"/></g>
    <circle cx="${cx}" cy="${cy}" r="6" fill="#ff7fa6"/><circle cx="${cx}" cy="${cy}" r="2.200" fill="var(--card)"/>
    <text x="${cx}" y="${cy+30}" text-anchor="middle" style="font-size:17px;font-weight:900;fill:var(--ink)">${nf(w)}</text>
    <text x="${cx}" y="${cy+42}" text-anchor="middle" style="font-size:10px;fill:var(--muted);font-weight:800">gramov</text></svg>`;
}
export function lengthScene(l: number, age: number): string {
  // dĺžka: macko leží na meracej podložke, ružová zarážka je pri nameranej dĺžke; žltý meter dole má šedé pásmo WHO P15–P85 a čiarku P50
  const a=whoAt(age,4),b=whoAt(age,5),c=whoAt(age,6);
  const lo=Math.floor((a-4)/5)*5,hi=Math.ceil((c+4)/5)*5,x0=28,x1=312;
  const xv=(v: number)=>x0+(x1-x0)*Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
  const hx=Math.max(48,Math.min(300,xv(l)));
  let ticks='';for(let v=lo;v<=hi;v++){const big=v%5===0,x=xv(v);ticks+=`<line x1="${x}" x2="${x}" y1="${big?112:112}" y2="${big?134:124}" stroke="#b37a10" stroke-width="${big?1.800:1.100}" stroke-linecap="round" opacity=".8"/>`;if(big)ticks+=`<text x="${x}" y="151" text-anchor="middle" style="font-size:10.5px;font-weight:800;fill:#8a5a05">${v}</text>`}
  return`<svg class="gscene" viewBox="0 0 340 170" aria-hidden="true">${sceneDecor()}
    <rect x="8" y="50" width="324" height="50" rx="18" fill="#fff0c7" stroke="#f1c36a" stroke-width="2.500"/>
    <rect x="14" y="56" width="${Math.max(8,hx-14)}" height="38" rx="14" fill="#ffc2d4"/>
    <g class="bearhead"><circle cx="${hx-13}" cy="66" r="7.500" fill="#c8844a"/><circle cx="${hx+13}" cy="66" r="7.500" fill="#c8844a"/><circle cx="${hx-13}" cy="66" r="3.500" fill="#f3cf9a"/><circle cx="${hx+13}" cy="66" r="3.500" fill="#f3cf9a"/>
      <circle cx="${hx}" cy="76" r="21" fill="#d89a5c"/><ellipse cx="${hx}" cy="83" rx="9.500" ry="7.500" fill="#f3cf9a"/>
      <circle cx="${hx-8}" cy="73" r="2.200" fill="#3a2f4a"/><circle cx="${hx+8}" cy="73" r="2.200" fill="#3a2f4a"/><ellipse cx="${hx}" cy="80" rx="3.200" ry="2.400" fill="#3a2f4a"/>
      <path d="M${hx-3.500} 85q3.500 3 7 0" fill="none" stroke="#3a2f4a" stroke-width="1.400" stroke-linecap="round"/></g>
    <g><rect x="${Math.max(30,Math.min(310,hx+3.5))-34}" y="14" width="68" height="24" rx="12" fill="#ff7fa6"/><path d="M${Math.max(30,Math.min(310,hx+3.5))-6} 37l6 7 6-7z" fill="#ff7fa6"/>
      <text x="${Math.max(30,Math.min(310,hx+3.5))}" y="31" text-anchor="middle" style="font-size:14px;font-weight:900;fill:#fff">${nf(l,1)} cm</text></g>
    <rect x="${x0-6}" y="106" width="${x1-x0+12}" height="52" rx="12" fill="#ffd166" stroke="#e0a526" stroke-width="2"/>
    <rect x="${xv(a)}" y="106" width="${xv(c)-xv(a)}" height="8" fill="#7a4f00" opacity=".28"/>
    <line x1="${xv(b)}" x2="${xv(b)}" y1="106" y2="118" stroke="#7a4f00" stroke-width="2.200" opacity=".7"/>
    ${ticks}</svg>`;
}
export function viewSw(attr: string, opts: [string,string,string][], cur: string): string {
  return`<div class="vsw" role="tablist">${opts.map(([k,l,i])=>`<button type="button" role="tab" ${attr}="${k}" aria-selected="${cur===k}">${ic(i)}<span>${l}</span></button>`).join('')}</div>`}
export function renderGrowth(): void {
  const st=S.growth.settings||{},rows=growthRows(),tk=todayKey();
  const hasBirth=!!st.birth,V=S.gview==='l'?'l':'w',isW=V==='w';
  const name=st.name||'bábätka';
  const wRows=rows.filter(r=>r.w!=null),lRows=rows.filter(r=>r.l!=null);
  const lw=wRows[wRows.length-1],ll=lRows[lRows.length-1];
  const sg=(n: number,d?: number)=>(n>=0?'+':'−')+nf(Math.abs(n),d);
  let head='';
  if(hasBirth){
    const age=Math.max(0,ageD(tk,st.birth!));
    const cur=isW?lw:ll;
    const pos=cur?posLabel((isW?cur.w:cur.l)!,isW?1:4,ageD(cur.d,st.birth!)):'';
    head=`<div class="card ghead"><div><b>${esc(name)}</b><span>${fmtAge(age)} (${nf(age/30.4375,1)} mes.)</span></div>${cur?`<div class="gpos"><small>${isW?'Hmotnosť':'Dĺžka'} pri poslednom meraní</small><b>${pos}</b><small>podľa WHO (dievčatá)</small></div>`:''}</div>`;
  }else{
    head=`<div class="card empty">Doplň dátum narodenia a pôrodné miery v hárku „Nastavenia“ v tabuľke (alebo spusti funkciu <b>setup</b>), potom sa zobrazia grafy a súhrn.</div>`;
  }
  let stats='';
  if(hasBirth){
    const cur=isW?lw:ll,base=isW?st.bw:st.bl,arr=isW?wRows:lRows,key: 'w'|'l'=isW?'w':'l',dec=isW?0:1,unit=isW?' g':' cm';
    if(cur){
      const age=ageD(cur.d,st.birth!);
      const gain=base!=null?cur[key]!-base:null;
      const prev=arr.length>1?arr[arr.length-2]:null;
      const step=isW?500:5,goal=Math.floor(cur[key]!/step)*step+step;
      let c2: string,c2s: string;
      if(isW){const wk=age/7,avg=gain!=null&&wk>0?gain/wk:null;c2=avg!=null?sg(avg)+' g':'–';c2s=avg!=null?'~ '+nf(Math.abs(avg)/7)+' g / deň':'&nbsp;'}
      else{const mo=age/30.4375,avg=gain!=null&&mo>0?gain/mo:null;c2=avg!=null?sg(avg,1)+' cm':'–';c2s=avg!=null?'v priemere za mesiac':'&nbsp;'}
      const dd=prev?ageD(cur.d,prev.d):0;
      stats=`<div class="card gview" style="margin-top:10px">
        <div class="gcol">${isW?weightScene(cur.w!,age):lengthScene(cur.l!,age)}<small>Aktuálna ${isW?'hmotnosť':'dĺžka'} · ${shortDate(cur.d)}</small></div>
        <p class="gnote">Šedé pásmo = odporúčaný rozsah WHO (P15–P85) pre vek pri meraní, čiarka = P50</p></div>
        <div class="goals" style="margin:10px 0 0"><span class="goal">${ic(isW?'scale':'ruler')} ${isW?kgTxt(goal):goal+' cm'} · chýba ${nf(goal-cur[key]!,dec)}${unit}</span></div>
        <div class="grid5 gstats" style="margin-top:10px">
        <div class="card stat"><small>${isW?'Prírastok váhy':'Rast dĺžky'}</small><b>${gain!=null?sg(gain,dec)+unit:'–'}</b><span>${gain!=null&&base?sg(gain/base*100,1)+' % od pôrodu':'&nbsp;'}</span></div>
        <div class="card stat"><small>${isW?'Priemer / týždeň':'Priemer / mesiac'}</small><b>${c2}</b><span>${c2s}</span></div>
        <div class="card stat" style="grid-column:1/-1"><small>Od predošlého merania</small><b>${prev?sg(cur[key]!-prev[key]!,dec)+unit:'–'}</b><span>${prev?'za '+dd+' '+(dd===1?'deň':dd<5?'dni':'dní'):'&nbsp;'}</span></div></div>`;
    }else stats=`<div class="card empty" style="margin-top:10px"><span class="big">${ic(isW?'scale':'ruler')}</span>Zatiaľ bez ${isW?'váhy':'nameranej dĺžky'}.</div>`;
  }
  const arr=isW?wRows:lRows,key: 'w'|'l'=isW?'w':'l';
  const list=arr.slice().reverse().map(r=>{
    const age=hasBirth?ageD(r.d,st.birth!):null;
    const prev=arr.filter(x=>x.d<r.d||(x.d===r.d&&x.id<r.id)).slice(-1)[0];
    const diff=prev?r[key]!-prev[key]!:null;
    const bits=[age!=null?fmtAge(Math.max(0,age)):'',diff!=null?sg(diff,isW?0:1)+(isW?' g':' cm'):'',r.note].filter(Boolean).map(esc).join(' · ');
    const pos=age!=null?`<span class="pill k">${posLabel(r[key]!,isW?1:4,age)}</span>`:'';
    return `<li><button class="row${String(r.id).startsWith('tmp')?' pending':''}" data-editg="${esc(r.id)}">
      <span class="ico k">${ic(isW?'scale':'ruler')}</span>
      <span class="rmain"><b>${isW?nf(r.w!)+' g':nf(r.l!,1)+' cm'}</b>${bits?`<small>${bits}</small>`:''}</span>
      ${pos}<span class="rtime" style="font-size:14px">${shortDate(r.d)}</span></button></li>`;
  }).join('');
  $('p-growth').innerHTML=`
    <div class="toolbar" style="justify-content:space-between;margin-bottom:2px">
      <h2 style="margin:6px 2px">Rast</h2>
      <button class="btn primary sm" data-addg="1">＋ Pridať meranie</button>
    </div>
    ${viewSw('data-gv',[['w','Váha','scale'],['l','Dĺžka','ruler']],V)}
    ${head}${stats}
    ${hasBirth&&arr.length?`<h2>Graf</h2><div class="charts">
      <div class="card"><h3>${isW?'Vývoj hmotnosti':'Vývoj dĺžky'}</h3>
        <div class="legend"><span><i style="background:var(--feed-soft);outline:1px solid var(--feed)"></i>pásmo P15–P85</span><span><i style="background:var(--muted);height:2px;vertical-align:3px"></i>P50</span><span><i style="background:var(--feed);border-radius:50%"></i>${esc(name)}</span></div>
        <div id="${isW?'gc1':'gc2'}"></div></div>
    </div>`:''}
    <h2>${isW?'Merania váhy':'Merania dĺžky'}</h2>
    <div class="card">${list?`<ul class="list">${list}</ul>`:`<div class="empty"><span class="big">${ic(isW?'scale':'ruler')}</span>Zatiaľ žiadne merania.</div>`}</div>`;
  if(hasBirth&&arr.length)drawGrowthCharts();
}
export function drawGrowthCharts(): void {
  const c1=$('gc1'),c2=$('gc2'),cc=c1||c2;if(!cc)return;
  const st=S.growth.settings,rows=growthRows();
  const W=Math.max(280,cc.clientWidth||320);
  const birth=st.birth!;
  const maxAge=Math.max(ageD(todayKey(),birth),...rows.map(r=>ageD(r.d,birth)));
  const xmax=Math.min(730,Math.max(56,Math.ceil((maxAge+14)/14)*14));
  const who=(a: number,i: number,d: number)=>`WHO: P15 ${nf(whoAt(a,i),d)} · P50 ${nf(whoAt(a,i+1),d)} · P85 ${nf(whoAt(a,i+2),d)}`;
  const wr=rows.filter(r=>r.w!=null) as (GrowthRow&{w:number})[],lr=rows.filter(r=>r.l!=null) as (GrowthRow&{l:number})[];
  const wp: GrowthPoint[]=wr.map((r,k)=>{const a=ageD(r.d,birth),df=k?r.w-wr[k-1].w:null;
    return{x:a,y:r.w,t:shortDate(r.d)+': '+nf(r.w)+' g',tip:`<b>${nf(r.w)} g</b><br>${shortDate(r.d)} · ${fmtAge(Math.max(0,a))}<br>${[df!=null?(df>=0?'+':'−')+nf(Math.abs(df))+' g od minula':'',posLabel(r.w,1,a)].filter(Boolean).join(' · ')}<br><small>${who(a,1,0)}</small>`}});
  const lp: GrowthPoint[]=lr.map((r,k)=>{const a=ageD(r.d,birth),df=k?r.l-lr[k-1].l:null;
    return{x:a,y:r.l,t:shortDate(r.d)+': '+nf(r.l,1)+' cm',tip:`<b>${nf(r.l,1)} cm</b><br>${shortDate(r.d)} · ${fmtAge(Math.max(0,a))}<br>${[df!=null?(df>=0?'+':'−')+nf(Math.abs(df),1)+' cm od minula':'',posLabel(r.l,4,a)].filter(Boolean).join(' · ')}<br><small>${who(a,4,1)}</small>`}});
  S.gtips={gc1:wp.map(p=>p.tip),gc2:lp.map(p=>p.tip)};
  if(c1)c1.innerHTML=wp.length?growthChart({W,xmax,i:1,pts:wp,fmt:(v: number)=>nf(v)+' g',aria:'Vývoj hmotnosti s pásmom WHO'}):'<div class="empty">Zatiaľ bez váhy.</div>';
  if(c2)c2.innerHTML=lp.length?growthChart({W,xmax,i:4,pts:lp,dec:0,fmt:(v: number)=>nf(v,1)+' cm',aria:'Vývoj dĺžky s pásmom WHO'}):'<div class="empty">Zatiaľ bez nameranej dĺžky.</div>';
  if(S.gsel){const h=document.querySelector<SVGElement>(`#${S.gsel.c} .hit[data-i="${S.gsel.i}"]`);if(h)selectPoint(h,true);else S.gsel=null}
}
export function clearTip(): void {document.querySelectorAll('.gtip').forEach(t=>t.remove());document.querySelectorAll<SVGElement>('.dot').forEach(d=>{d.setAttribute('r',d.dataset.r!);d.setAttribute('stroke-width','2')});S.gsel=null}
export function selectPoint(h: SVGElement, keep?: boolean): void {
  const box=h.closest<HTMLElement>('[id^=gc]');if(!box)return;
  const i=+h.dataset.i!,tip=(S.gtips&&S.gtips[box.id]||[])[i];if(!tip)return;
  if(!keep&&S.gsel&&S.gsel.c===box.id&&S.gsel.i===i){clearTip();return}
  document.querySelectorAll('.gtip').forEach(t=>t.remove());
  document.querySelectorAll<SVGElement>('.dot').forEach(d=>{d.setAttribute('r',d.dataset.r!);d.setAttribute('stroke-width','2')});
  const dot=[...box.querySelectorAll<SVGElement>('.dot')][i];
  if(dot){dot.setAttribute('r',String(+dot.dataset.r!+3));dot.setAttribute('stroke-width','3.5')}
  S.gsel={c:box.id,i};
  const t=document.createElement('div');t.className='gtip';t.innerHTML=tip;box.appendChild(t);
  const cx=+h.getAttribute('cx')!,cy=+h.getAttribute('cy')!,w=t.offsetWidth,hh=t.offsetHeight,W=box.clientWidth;
  t.style.left=Math.max(4,Math.min(W-w-4,cx-w/2))+'px';
  t.style.top=(cy-hh-14>=0?cy-hh-14:cy+16)+'px';
}

/* formulár merania */
export const gDlg=$<HTMLDialogElement>('gDlg');
export function openG(init: Partial<GrowthInput>): void {
  S.gediting=init.id||null;
  $('gTitle').textContent=init.id?'Upraviť meranie':'Nové meranie';
  $<HTMLInputElement>('gDate').value=init.d||'';$<HTMLInputElement>('gW').value=init.w!=null?String(init.w):'';$<HTMLInputElement>('gL').value=init.l!=null?String(init.l):'';$<HTMLInputElement>('gN').value=init.note||'';
  $('gErr').textContent='';$('gDel').hidden=!init.id;$('gDel').textContent='Zmazať meranie';$('gDel').dataset.sure='';
  gDlg.showModal();if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
export async function saveG(ev: Event): Promise<void> {
  ev.preventDefault();
  const gW=$<HTMLInputElement>('gW'),gL=$<HTMLInputElement>('gL');
  const w=gW.value===''?null:Number(gW.value),l=gL.value===''?null:Number(gL.value),d=$<HTMLInputElement>('gDate').value;
  let err='';
  if(!d)err='Vyplň dátum.';
  else if(w==null&&l==null)err='Zadaj hmotnosť alebo dĺžku.';
  else if(w!=null&&(!isFinite(w)||w<500||w>30000))err='Hmotnosť musí byť 500 – 30 000 g.';
  else if(l!=null&&(!isFinite(l)||l<20||l>150))err='Dĺžka musí byť 20 – 150 cm.';
  if(err){$('gErr').textContent=err;return}
  const g: GrowthInput={d,w:w==null?null:Math.round(w),l:l==null?null:Math.round(l*10)/10,note:cleanTxt($<HTMLInputElement>('gN').value,200)};
  const id=S.gediting,msBefore=milestones(),reopen=()=>openG(Object.assign({id},g));
  gDlg.close();
  if(id){
    const old=S.growth.rows.find(x=>x.id===id);
    S.growth.rows=S.growth.rows.map(x=>x.id===id?Object.assign({},x,g):x);render();
    const st=await mutate('updateGrowth',Object.assign({id},g),()=>{if(old)S.growth.rows=S.growth.rows.map(x=>x.id===id?old:x);render();reopen()});
    if(st){applyState(st);render();announceMs(msBefore)}
  }else{
    const tmp: GrowthRow=Object.assign({id:'tmpg'+(++S.tmpN)},g);S.gtemps.push(tmp);render();
    const st=await mutate('addGrowth',Object.assign({id:uid()},g),()=>{reopen()});
    S.gtemps=S.gtemps.filter(x=>x!==tmp);
    if(st)applyState(st);
    render();
    if(st)announceMs(msBefore);
  }
}
export async function deleteG(): Promise<void> {
  const b=$('gDel');
  if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Naozaj zmazať? Klepni znova';return}
  const id=S.gediting;gDlg.close();
  S.growth.rows=S.growth.rows.filter(x=>x.id!==id);render();
  const st=await mutate('deleteGrowth',id,()=>{refresh()});
  if(st){applyState(st);render()}
}
