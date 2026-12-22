import { syncDates } from './datefield.js';
import { confetti } from './anim.js';
import { ageD, dparse, growthRows, nf, shortDate } from './growth.js';
import { ic } from './icons.js';
import { render } from './render.js';
import { S } from './state.js';
import type { DayGroup, GrowthRow, Milestone, MilestoneInput } from './types.js';
import { devSw, toothLabel } from './health.js';
import { applyState, mutate, refresh } from './sync.js';
import { toast } from './toast.js';
import { stage } from './stage.js';
import { all, groupByDay } from './today.js';
import { $, cleanTxt, dayKey, esc, parseT, todayKey, uid } from './util.js';

/* vlastný míľnik */
export const mDlg=$<HTMLDialogElement>('mDlg');
export const M_ICONS=['g_podavanie','g_vstavanie','g_ukazovanie','g_nie','g_objatie','g_hrncek','g_lyzicka','g_kaluze','g_klobucik','g_lodka','g_otacanie','g_sedenie','g_lezenie','g_kroky','g_zubok','g_kasa','g_slovo','g_tlieskanie','g_hrkalka','g_kupanie','g_kocik','g_spanok','g_darcek','g_lekar','g_dovolenka','g_narodeniny','g_balon','g_uspech','g_koleso','g_more','g_kvasok','g_vianoce','g_auto','g_knizka','g_sneh','g_cumlik','g_ockovanie','g_strihanie','g_duha','g_macko','g_mavanie','g_pusinka','g_kukuc','g_sviecka','g_hrad','g_hory','g_jaslicky','g_kreslenie','g_tanec','g_cistenie','g_nocnik','g_trojkolka','g_autosedacka','g_surodenec','g_rodina','g_krst','g_novyrok','g_nosic','g_sledovanie','g_dzavotanie','g_hrazdicka','g_bazen','g_smykacka','g_sankovanie','g_bublifuk','g_postielka','g_snehuliak','g_fotoaparat','g_zrkadlo','g_odrazadlo','g_veza','g_stan','g_piknik','g_plienka','g_zubovavila','g_les','g_zahrada','g_copik','g_hracka','g_vaha','g_prvanavsteva','g_navsteva','g_ustarkych','g_prvyhost','g_ulekara','g_vzoo','g_naihrisku','g_vkaviarni','g_vrestauracii','g_prvyvylet','g_telefon','g_videohovor','g_reagujenameno','g_poznamamu','g_poznaocina','g_kychnutie','g_skytavka','g_zaspalsama','g_dennyspanok','g_plavba','g_bezplienky','g_pyzamko','g_kino','g_divadlo','g_pas','g_zviera','g_ovocie','g_jahoda','g_korka','g_polievka','g_sampristole','g_pohar','g_elektricka','g_cyklosedacka','g_luka','g_cestavnoci','g_hnev','g_strach','g_mojkac','g_bozk','g_nocnasluzba','g_vtrave','g_kacicky','g_sarkan','g_preliezacka','g_kolotoc','g_melon','g_hruska','g_cestoviny','g_cucoriedky','g_syr','g_xylofon','g_babika','g_prstovefarby','g_okuliare','g_tapkanie','g_kniznica','g_hmyz','g_kreslistenu','g_tien','g_tahahracku','g_pitie','g_vlasky','g_rucky','g_upratuje','g_topanocky','g_kolacik','g_trh','g_bunker','g_uspavanka','g_hrasch','g_prikrcenie','g_schody','g_kopanie','g_nabok','g_cuvanie','g_spacivak','g_narukach','g_dojcenie','g_kocikspanok','g_nocnyspanok','g_schovavacka','g_hadzanie','g_kruzky','g_bubnovanie','g_zrkadielko'];
export const M_SUG_TODDLER: [string,string][]=[['Prvé kroky','g_kroky'],['Chodí sama','g_kroky'],['Prvé slovo','g_slovo'],['Prvá veta','g_slovo'],['Ukazuje na veci','g_ukazovanie'],['Hovorí „nie“','g_nie'],['Lezie po schodoch','g_schody'],['Kopla do lopty','g_kopanie'],['Prvá kresba','g_kreslenie'],['Je sama lyžičkou','g_lyzicka'],['Pije z hrnčeka','g_hrncek'],['Dáva pusinku','g_pusinka'],['Na ihrisku','g_naihrisku'],['Na odrážadle','g_odrazadlo'],['Nočník','g_nocnik'],['Prvé narodeniny','g_narodeniny']];
/** Návrhy míľnikov podľa veku: od 12 mesiacov chôdza, reč a samostatnosť. */
export function paintMSug():void{const l=stage()==='toddler'?M_SUG_TODDLER:M_SUG;$('mSug').innerHTML=l.map(([t,k])=>`<button type="button" data-t="${t}" data-k="${k}">${ic(k)}${t}</button>`).join('')}
export const M_ICON_NAME: Record<string,string>={smile:'Úsmev',laugh:'Smiech',roll:'Prevrátenie',sit:'Sedenie',crawl:'Lezenie',steps:'Prvé kroky',tooth:'Zúbok',spoon:'Kaša, lyžička',cup:'Hrnček',talk:'Prvé slovo',clap:'Tlieskanie',rattle:'Hrkálka',bath:'Kúpeľ',stroller:'Kočík, prechádzka',sleep:'Spánok',gift:'Darček',cross:'Lekár, kontrola',suitcase:'Cesta, výlet',star:'Hviezda',heart:'Srdce',cake:'Narodeniny',balloon:'Balón, oslava',trophy:'Pohár, úspech',teddy:'Medvedík',kruh:'Plávanie',more:'More, voda',kvet:'Kvet, príroda',stromcek:'Vianoce',auto:'Jazda autom',kniha:'Kniha, čítanie',nota:'Hudba, spev',vlocka:'Sneh, zima',ruka:'Uchopenie, ruka',dudlik:'Dudlík',injekcia:'Očkovanie',noznice:'Strih vlasov',g_podavanie:'Podávanie',g_vstavanie:'Vstávanie',g_ukazovanie:'Ukazovanie',g_nie:'Nie',g_objatie:'Objatie',g_hrncek:'Hrnček',g_lyzicka:'Lyžička',g_kaluze:'Kaluže',g_klobucik:'Klobúčik',g_lodka:'Loďka',g_otacanie:'Otáčanie',g_sedenie:'Sedenie',g_lezenie:'Lezenie',g_kroky:'Prvé kroky',g_zubok:'Prvý zúbok',g_kasa:'Kaša',g_slovo:'Prvé slovo',g_tlieskanie:'Tlieskanie',g_hrkalka:'Hrkálka',g_kupanie:'Kúpanie',g_kocik:'Kočík',g_spanok:'Spánok',g_darcek:'Darček',g_lekar:'Lekár',g_dovolenka:'Dovolenka',g_narodeniny:'Narodeniny',g_balon:'Balón',g_uspech:'Úspech',g_koleso:'Koleso',g_more:'More',g_kvasok:'Kvások',g_vianoce:'Vianoce',g_auto:'Auto',g_knizka:'Knižka',g_sneh:'Sneh',g_cumlik:'Cumlík',g_ockovanie:'Očkovanie',g_strihanie:'Strihanie',g_duha:'Dúha',g_macko:'Macko',g_mavanie:'Mávanie',g_pusinka:'Pusinka',g_kukuc:'Kukuč',g_sviecka:'1. sviečka',g_hrad:'Hrad z piesku',g_hory:'Hory',g_jaslicky:'Jasličky',g_kreslenie:'Kreslenie',g_tanec:'Tanec',g_cistenie:'Čistenie zubov',g_nocnik:'Nočník',g_trojkolka:'Trojkolka',g_autosedacka:'Autosedačka',g_surodenec:'Súrodenec',g_rodina:'Rodina',g_krst:'Krst',g_novyrok:'Nový rok',g_nosic:'Nosič',g_sledovanie:'Sledovanie',g_dzavotanie:'Džavotanie',g_hrazdicka:'Hrazdička',g_smykacka:'Šmýkačka',g_sankovanie:'Sánkovanie',g_bublifuk:'Bublifuk',g_postielka:'Postieľka',g_snehuliak:'Snehuliak',g_fotoaparat:'Fotoaparát',g_zrkadlo:'Zrkadlo',g_odrazadlo:'Odrážadlo',g_veza:'Veža z kociek',g_stan:'Stan',g_bazen:'Bazén',g_piknik:'Piknik',g_plienka:'Plienka',g_zubovavila:'Zúbková víla',g_les:'Les',g_zahrada:'Záhrada',g_copik:'Copík',g_hracka:'Hračka',g_vaha:'Váha',g_prvanavsteva:'Prvá návšteva',g_navsteva:'Na návšteve',g_ustarkych:'U starých rodičov',g_prvyhost:'Prvý hosť',g_ulekara:'U lekára',g_vzoo:'V zoo',g_naihrisku:'Na ihrisku',g_vkaviarni:'V kaviarni',g_vrestauracii:'V reštaurácii',g_prvyvylet:'Prvý výlet',g_telefon:'Telefón',g_videohovor:'Videohovor',g_reagujenameno:'Reaguje na meno',g_poznamamu:'Pozná mamu',g_poznaocina:'Pozná ocina',g_kychnutie:'Prvé kýchnutie',g_skytavka:'Prvá škytavka',g_zaspalsama:'Zaspala sama',g_dennyspanok:'1 denný spánok',g_plavba:'Prvá plavba',g_bezplienky:'Deň bez plienky',g_pyzamko:'Pyžamko',g_kino:'Prvé kino',g_divadlo:'Prvé divadlo',g_pas:'Prvý pas',g_zviera:'Prvé zviera',g_ovocie:'Zber ovocia',g_jahoda:'Prvá jahoda',g_korka:'Kôrka chleba',g_polievka:'Prvá polievka',g_sampristole:'Sám pri stole',g_pohar:'Otvorený pohár',g_elektricka:'V električke',g_cyklosedacka:'Cyklosedačka',g_luka:'Lúka kvetov',g_cestavnoci:'Cesta v noci',g_hnev:'Záchvat hnevu',g_strach:'Strach z cudzích',g_mojkac:'Obľúbený mojkáč',g_bozk:'Prvý bozk',g_nocnasluzba:'Nočná služba',g_vtrave:'V tráve',g_kacicky:'Kačičky',g_sarkan:'Šarkan',g_preliezacka:'Preliezačka',g_kolotoc:'Kolotoč',g_melon:'Melón',g_hruska:'Hruška',g_cestoviny:'Cestoviny',g_cucoriedky:'Čučoriedky',g_syr:'Prvý syr',g_xylofon:'Xylofón',g_babika:'Bábika',g_prstovefarby:'Prstové farby',g_okuliare:'Slnečné okuliare',g_tapkanie:'Ťap-ťap ťapušky',g_kniznica:'Prvá knižnica',g_hmyz:'Pozoruje hmyz',g_kreslistenu:'Kreslí na stenu',g_tien:'Hra s tieňom',g_tahahracku:'Ťahá hračku',g_pitie:'Samostatné pitie',g_vlasky:'Češe si vlásky',g_rucky:'Umýva si ručky',g_upratuje:'Upratuje hračky',g_topanocky:'Nazúva topánočky',g_kolacik:'Prvý koláčik',g_trh:'Návšteva trhu',g_bunker:'Stavanie bunkra',g_uspavanka:'Uspávanka',g_hrasch:'Hra na schovávačku',g_prikrcenie:'Prikrčenie',g_schody:'Chôdza po schodoch',g_kopanie:'Kopanie nožičkami',g_nabok:'Prevalenie na bok',g_cuvanie:'Cúvanie',g_spacivak:'Spací vak',g_narukach:'Uspávanie na rukách',g_dojcenie:'Zaspala pri dojčení',g_kocikspanok:'Zaspala v kočíku',g_nocnyspanok:'Nočný spánok',g_schovavacka:'Schovávačka',g_hadzanie:'Hádzanie loptičky',g_kruzky:'Navliekanie krúžkov',g_bubnovanie:'Bubnovanie',g_zrkadielko:'Hra so zrkadielkom'};
export const M_SUG: [string,string][]=[['Prvý úsmev','g_mavanie'],['Prvý smiech','g_tanec'],['Prevrátila sa','g_otacanie'],['Sedí s oporou','g_sedenie'],['Prvé lezenie','g_lezenie'],['Prvé kroky','g_kroky'],['Prvý zúbok','g_zubok'],['Prvá kaša','g_kasa'],['Pije z hrnčeka','g_hrncek'],['Prvé slovo','g_slovo'],['Prvé tlieskanie','g_tlieskanie'],['Chytila hračku','g_hrkalka'],['Prvé kúpanie','g_kupanie'],['Prvá prechádzka','g_kocik'],['Prespala noc','g_spanok'],['Prvé Vianoce','g_vianoce'],['Prvá prehliadka','g_lekar'],['Prvý výlet','g_dovolenka']];
export const M_CATS: [string,string[]][]=[['Pohyb',['g_vstavanie','g_otacanie','g_sedenie','g_lezenie','g_kroky','g_ukazovanie','g_tlieskanie','g_mavanie','g_tanec','g_prikrcenie','g_schody','g_kopanie','g_nabok','g_cuvanie']],['Vývoj',['g_zubok','g_slovo','g_dzavotanie','g_kukuc','g_podavanie','g_nie','g_objatie','g_pusinka','g_reagujenameno','g_poznamamu','g_poznaocina','g_kychnutie','g_skytavka','g_hnev','g_strach','g_mojkac','g_bozk','g_sledovanie','g_zubovavila','g_cistenie','g_hmyz','g_pitie','g_vlasky','g_rucky','g_upratuje','g_topanocky','g_tapkanie']],['Jedlo',['g_hrncek','g_lyzicka','g_kasa','g_ovocie','g_jahoda','g_korka','g_polievka','g_sampristole','g_pohar','g_kvasok','g_melon','g_hruska','g_cestoviny','g_cucoriedky','g_syr','g_kolacik']],['Spánok a starostlivosť',['g_spanok','g_zaspalsama','g_dennyspanok','g_pyzamko','g_cumlik','g_nocnik','g_plienka','g_bezplienky','g_kupanie','g_strihanie','g_lekar','g_ulekara','g_ockovanie','g_vaha','g_postielka','g_nocnasluzba','g_spacivak','g_narukach','g_dojcenie','g_kocikspanok','g_nocnyspanok','g_uspavanka']],['Hry',['g_hrkalka','g_hracka','g_veza','g_bublifuk','g_hrazdicka','g_bazen','g_kreslenie','g_knizka','g_macko','g_hrad','g_trojkolka','g_odrazadlo','g_koleso','g_smykacka','g_zrkadlo','g_sarkan','g_preliezacka','g_kolotoc','g_xylofon','g_babika','g_prstovefarby','g_tien','g_kreslistenu','g_hrasch','g_schovavacka','g_hadzanie','g_kruzky','g_bubnovanie','g_zrkadielko','g_kniznica','g_bunker','g_tahahracku']],['Rodina a oslavy',['g_rodina','g_surodenec','g_darcek','g_narodeniny','g_balon','g_sviecka','g_vianoce','g_novyrok','g_krst','g_copik','g_fotoaparat','g_uspech','g_duha','g_jaslicky']],['Návštevy',['g_prvanavsteva','g_navsteva','g_ustarkych','g_prvyhost','g_telefon','g_videohovor','g_zviera']],['Von a cesty',['g_kocik','g_nosic','g_autosedacka','g_auto','g_elektricka','g_cyklosedacka','g_dovolenka','g_more','g_hory','g_sneh','g_sankovanie','g_snehuliak','g_stan','g_piknik','g_les','g_zahrada','g_luka','g_kaluze','g_klobucik','g_lodka','g_plavba','g_cestavnoci','g_prvyvylet','g_vzoo','g_naihrisku','g_vkaviarni','g_vrestauracii','g_kino','g_divadlo','g_pas','g_vtrave','g_kacicky','g_okuliare','g_trh']]];
export const catOf=(k:string):string=>(M_CATS.find(c=>c[1].includes(k))||M_CATS[0])[0];
export function showCat(n:string):void{document.querySelectorAll<HTMLButtonElement>('#mIcons button').forEach(b=>{b.hidden=catOf(b.dataset.ic!)!==n});document.querySelectorAll<HTMLButtonElement>('#mCats button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.c===n)))}
export function pickIcon(k: string): void {showCat(catOf(k));S.micon=k;const nm=document.getElementById('mIconName');if(nm)nm.textContent=M_ICON_NAME[k]||'';$('mIcons').querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.ic===k)))}
export function openM(init: Partial<MilestoneInput>): void {
  S.medit=init.id||null;
  $('mTitle').textContent=init.id?'Upraviť míľnik':'Nový míľnik';
  $<HTMLInputElement>('mT').value=init.title||'';$<HTMLInputElement>('mD').value=init.d||'';$<HTMLInputElement>('mN').value=init.note||'';syncDates();$('mErr').textContent='';
  paintMSug();pickIcon(init.icon||'g_uspech');
  $('mDel').hidden=!init.id;$('mDel').textContent='Zmazať míľnik';$('mDel').dataset.sure='';
  mDlg.showModal();if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
export async function saveM(ev: Event): Promise<void> {
  ev.preventDefault();
  const title=cleanTxt($<HTMLInputElement>('mT').value,60),d=$<HTMLInputElement>('mD').value;
  if(!title){$('mErr').textContent='Napíš, čo sa stalo.';return}
  if(!d){$('mErr').textContent='Vyplň dátum.';return}
  const m: MilestoneInput={d,icon:S.micon,title,note:cleanTxt($<HTMLInputElement>('mN').value,200)},id=S.medit,reopen=()=>openM(Object.assign({id},m));
  mDlg.close();
  if(id){
    const old=S.ms.find(x=>x.id===id);
    S.ms=S.ms.map(x=>x.id===id?Object.assign({},x,m):x);render();
    const st=await mutate('updateMilestone',Object.assign({id},m),()=>{if(old)S.ms=S.ms.map(x=>x.id===id?old:x);render();reopen()});
    if(st){applyState(st);render()}
  }else{
    const tmp: Milestone=Object.assign({id:'tmpm'+(++S.tmpN)},m);S.mtemps.push(tmp);render();
    const st=await mutate('addMilestone',Object.assign({id:uid()},m),()=>{reopen()});
    S.mtemps=S.mtemps.filter(x=>x!==tmp);
    if(st)applyState(st);
    render();
    if(st){toast('Míľnik uložený: '+title);confetti()}
  }
}
export async function deleteM(): Promise<void> {
  const b=$('mDel');
  if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Naozaj zmazať? Klepni znova';return}
  const id=S.medit;mDlg.close();
  S.ms=S.ms.filter(x=>x.id!==id);render();
  const st=await mutate('deleteMilestone',id,()=>{refresh()});
  if(st){applyState(st);render()}
}

/* ---------- míľniky (počítajú sa automaticky z dát) ---------- */
export const isTmp=(x: {id: string})=>String(x.id).startsWith('tmp');
export const kgTxt=(g: number): string=>(g/1000).toLocaleString('sk-SK',{maximumFractionDigits:1})+' kg';
export const AGE_MS: [number,string,('m'|undefined)?][]=[[7,'1 týždeň'],[14,'2 týždne'],[21,'3 týždne'],[1,'1 mesiac','m'],[2,'2 mesiace','m'],[3,'3 mesiace','m'],[4,'4 mesiace','m'],[5,'5 mesiacov','m'],[6,'6 mesiacov','m'],[7,'7 mesiacov','m'],[8,'8 mesiacov','m'],[9,'9 mesiacov','m'],[10,'10 mesiacov','m'],[11,'11 mesiacov','m'],[12,'1 rok','m']];
export function ageMsDate(b: string, n: number, unit?: 'm'): string {const d=dparse(b);if(unit==='m')d.setMonth(d.getMonth()+n);else d.setDate(d.getDate()+n);return dayKey(d)}
/** Jeden míľnik v zozname (vypočítaný alebo vlastný). kind: c vlastný, w/l/b rast, f/rb/rd/rg kŕmenie, a vek. */
export interface MsItem { kind: string; v: number; id: string; cid?: string; d: string; e: string; t: string; sub: string }

export function milestones(): MsItem[] {
  const st=S.growth.settings||{},rows=growthRows().filter(r=>!isTmp(r)),list=all().filter(e=>!isTmp(e)),out: MsItem[]=[];
  const add=(kind: string,v: number,id: string,d: string,e: string,t: string,sub: string)=>out.push({kind,v,id,d,e,t,sub});
  // vlastné
  S.ms.concat(S.mtemps).forEach(m=>out.push({kind:'c',v:0,id:'c'+m.id,cid:m.id,d:m.d,e:ic(m.icon),t:m.title,sub:m.note||''}));
  // zuby (z pohľadu Zuby)
  const tt=[...S.teeth].sort((a,b)=>(a.d<b.d?-1:a.d>b.d?1:0));
  if(tt.length>=1)add('t',1,'t1',tt[0].d,ic('g_zubok'),'Prvý zub',toothLabel(tt[0].code));
  if(tt.length>=10)add('t',10,'t10',tt[9].d,ic('g_zubok'),'10 zubov','');
  if(tt.length>=20)add('t',20,'t20',tt[19].d,ic('g_zubok'),'Všetkých 20 zubov','');
  // hmotnosť
  const wR=rows.filter(r=>r.w!=null) as (GrowthRow&{w:number})[],bw=st.bw;
  if(wR.length){
    const maxW=Math.max(...wR.map(r=>r.w));
    for(let th=(bw?Math.floor(bw/500)*500+500:3000);th<=maxW;th+=500){const r=wR.find(x=>x.w>=th)!;add('w',th,'w'+th,r.d,ic('scale'),'Dosiahla '+kgTxt(th),'nameraných '+nf(r.w)+' g')}
    if(bw){const i=wR.findIndex(r=>r.w<bw);if(i>=0){const r=wR.slice(i).find(x=>x.w>=bw);if(r)add('b',0,'bw',r.d,ic('heart'),'Späť na pôrodnej hmotnosti','nameraných '+nf(r.w)+' g (pôrodná '+nf(bw)+' g)')}
      const r2=wR.find(x=>x.w>=bw*2);if(r2)add('b',0,'bw2',r2.d,ic('g_balon'),'Dvojnásobok pôrodnej hmotnosti',nf(r2.w)+' g')}
  }
  // dĺžka
  const lR=rows.filter(r=>r.l!=null) as (GrowthRow&{l:number})[];
  if(lR.length){
    const maxL=Math.max(...lR.map(r=>r.l));
    for(let th=(st.bl?Math.floor(st.bl/5)*5+5:50);th<=maxL;th+=5){const r=lR.find(x=>x.l>=th)!;add('l',th,'l'+th,r.d,ic('ruler'),'Meria '+th+' cm','nameraných '+nf(r.l,1)+' cm')}
  }
  // vek
  if(st.birth){const tk=todayKey();for(const [n,t,u] of AGE_MS){const d=ageMsDate(st.birth,n,u);if(d<=tk)add('a',n,'a'+t,d,ic('g_narodeniny'),'Má '+t,'')}
    const n100=ageMsDate(st.birth,100);if(n100<=tk)add('a',100,'a100',n100,ic('g_uspech'),'100 dní života','')}
  // kŕmenie
  const feeds=list.filter(e=>e.type==='k'&&e.ml);
  if(feeds.length){
    const mx=Math.max(...feeds.map(e=>e.ml!)),f=feeds.find(e=>e.ml===mx)!;
    for(const th of[100,150]){const x=feeds.find(e=>e.ml!>=th);if(x&&th<mx)add('f',th,'f'+th,x.t.slice(0,10),ic('bottle'),'Prvá fľaška '+th+' ml','vypila '+x.ml+' ml')}
    add('rb',mx,'rb'+mx,f.t.slice(0,10),ic('g_uspech'),'Rekord: '+mx+' ml na jedno kŕmenie',f.t.slice(11)+(f.who?' · '+f.who:''));
    const g=groupByDay(list.filter(e=>e.type==='k'));
    if(g.size>=3){let best: DayGroup|null=null;for(const x of g.values()){if(!best||x.ml>best.ml)best=x}if(best&&best.ml>0)add('rd',best.ml,'rd'+best.ml,best.key,ic('milk'),'Najviac za deň: '+best.ml+' ml',best.feeds.length+' kŕmení'+(best.key===todayKey()?' · zatiaľ dnes':''))}
    // najdlhšia pauza medzi kŕmeniami (pauzy nad 10 h berieme ako nezapísané dáta)
    let bg: {m:number;e: import('./types.js').Entry}|null=null;const fl=list.filter(e=>e.type==='k');
    for(let i=1;i<fl.length;i++){const m=Math.round((+parseT(fl[i].t)-+parseT(fl[i-1].t))/60000);if(m<=600&&(!bg||m>bg.m))bg={m,e:fl[i]}}
    if(bg&&bg.m>=150)add('rg',bg.m,'rg'+bg.m,bg.e.t.slice(0,10),ic('sleep'),'Najdlhšia pauza medzi kŕmeniami: '+Math.floor(bg.m/60)+' h '+(bg.m%60?bg.m%60+' min':''),'do '+bg.e.t.slice(11))
  }
  return out.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:a.id<b.id?-1:1);
}
export function nextGoals(): string[] {
  const st=S.growth.settings||{},rows=growthRows().filter(r=>!isTmp(r)),out: string[]=[];
  const lw=rows.filter(r=>r.w!=null).slice(-1)[0],ll=rows.filter(r=>r.l!=null).slice(-1)[0];
  if(lw){const th=Math.floor(lw.w!/500)*500+500;out.push(`${ic('scale')} ${kgTxt(th)} · chýba ${nf(th-lw.w!)} g`)}
  if(ll){const th=Math.floor(ll.l!/5)*5+5;out.push(`${ic('ruler')} ${th} cm · chýba ${nf(th-ll.l!,1)} cm`)}
  if(st.birth){const tk=todayKey();const nx=AGE_MS.map(([n,t,u])=>[ageMsDate(st.birth!,n,u),t] as [string,string]).find(x=>x[0]>tk);
    if(nx){const dd=ageD(nx[0],tk);out.push(`${ic('g_narodeniny')} ${nx[1]} · o ${dd} ${dd===1?'deň':dd<5?'dni':'dní'}`)}}
  return out;
}
export const MS_GROUPS: [string,string[]][]=[['Naše míľniky',['c']],['Zuby',['t']],['Rast',['w','l','b']],['Kŕmenie',['f','rb','rd','rg']],['Vek',['a']]];
export function msRow(m: MsItem, tk: string): string {const dd=ageD(tk,m.d),fresh=dd>=0&&dd<=7;
  const c=m.kind==='c',tg=c?`button data-editm="${esc(m.cid)}"`:'div';
  return`<li><${tg} class="row ms${c&&String(m.cid).startsWith('tmp')?' pending':''}"><span class="ico o" style="background:var(--feed-soft)">${m.e}</span>
    <span class="rmain"><b>${esc(m.t)}</b>${m.sub?`<small>${esc(m.sub)}</small>`:''}</span>
    ${fresh?'<span class="pill s">NOVÉ</span>':''}<span class="rtime" style="font-size:14px">${shortDate(m.d)}</span></${c?'button':'div'}></li>`}
export function renderMs(): void {
  const sw=devSw();
  const ms=milestones(),tk=todayKey(),goals=nextGoals();let h='';
  if(!ms.length)h=`<div class="card empty"><span class="big">${ic('g_uspech')}</span>Prvé míľniky pribudnú po zapísaní meraní a kŕmení.</div>`;
  else{
    if(!ms.some(m=>m.kind==='c'))h+=`<button class="card mshint" data-addm="1"><span class="big">${ic('bow')}</span><span><b>Zapíš vlastný míľnik</b><small>napr. prvý úsmev, prvé prevrátenie, prvá kaša…</small></span></button>`;
    h+=goals.length?`<h2>Ďalšie ciele</h2><div class="goals">${goals.map(g=>`<span class="goal">${g}</span>`).join('')}</div>`:'';
    for(const [name,kinds] of MS_GROUPS){
      const g=ms.filter(m=>kinds.includes(m.kind));if(!g.length)continue;
      const show=g;
      h+=`<h2>${name}</h2><div class="card"><ul class="list">${show.map(m=>msRow(m,tk)).join('')}</ul></div>`;
    }
  }
  $('p-ms').innerHTML=sw+`<div class="toolbar" style="justify-content:space-between;margin-bottom:2px"><h2 style="margin:6px 2px">Míľniky</h2><button class="btn primary sm" data-addm="1">＋ Pridať míľnik</button></div>${h}`;
}
export function announceMs(before: MsItem[]): void {
  try{
    const ids=new Set(before.map(m=>m.id)),mx: Record<string,number>={};before.forEach(m=>{if(m.kind==='rb'||m.kind==='rd'||m.kind==='rg')mx[m.kind]=Math.max(mx[m.kind]||-1,m.v)});
    const nw=milestones().filter(m=>!ids.has(m.id)&&m.kind!=='a'&&m.kind!=='c'&&((m.kind!=='rb'&&m.kind!=='rd'&&m.kind!=='rg')||m.v>(mx[m.kind]===undefined?-1:mx[m.kind])));
    if(nw.length){toast('Nový míľnik: '+nw.slice(0,2).map(m=>m.t).join(' · '));confetti()}
  }catch{ /* oznam nie je dôležitý */ }
}
