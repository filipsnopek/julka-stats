/* Ak prehliadač v náhľade blokuje localStorage (iframe v chate), podvrhne sa pamäťové úložisko, aby sa nezobrazilo prihlásenie Google. */
(function(){var ok=true;try{localStorage.setItem('__t','1');localStorage.removeItem('__t')}catch(e){ok=false}
 if(ok)return;var m={};var st={getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null},get length(){return Object.keys(m).length}};
 try{Object.defineProperty(window,'localStorage',{value:st,configurable:true})}catch(e){}})();
/* SANDBOX: testovacie dáta pre náhľad v chate. Podvrhne adresu API, prihlásenie a fetch, takže appka beží bez servera. */
(function(){
 window.APP_CONFIG={apiUrl:'https://preview.invalid/exec',clientId:'preview.apps.googleusercontent.com'};
 try{localStorage.setItem('jk_sess',JSON.stringify({token:'preview',exp:Date.now()+1e10,email:'demo@example.com',name:'Mama',picture:"data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%23f4b6a0'/%3E%3Ccircle cx='32' cy='25' r='11' fill='%23fff3e8'/%3E%3Cpath d='M10 64c2-16 12-22 22-22s20 6 22 22z' fill='%23fff3e8'/%3E%3C/svg%3E"}))}catch(e){}
 try{['knownIds','newIds','stageSeen'].forEach(k=>localStorage.removeItem(k))}catch(e){}
 (window.__mem=window.__mem||{}).who='Mama';
 try{if(!localStorage.getItem('who'))localStorage.setItem('who','Mama')}catch(e){}
 let seed=4242;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
 const pad=n=>String(n).padStart(2,'0');
 const dk=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const fmt=d=>dk(d)+' '+pad(d.getHours())+':'+pad(d.getMinutes());
 const now=new Date();let n=0;const id=()=>'demo'+(++n);
 let entries=[];
 for(let back=20;back>=0;back--){
  const day=new Date(now.getFullYear(),now.getMonth(),now.getDate()-back);
  let t=day.getTime()+(5*60+10+Math.floor(rnd()*40))*60000,first=true;
  const perDay=back>10?8:7; // postupne menej, ale väčšie dávky
  while(t<day.getTime()+864e5&&t<=now.getTime()){
   const d=new Date(t),sup=[];
   if(first&&!(back===3)){sup.push('d')}first=false;
   if(d.getHours()>=17&&d.getHours()<20&&rnd()<.8&&back!==5)sup.push('p');
   if(rnd()<.12)sup.push('s');
   const ml=(back>10?60:80)+Math.round(rnd()*9)*6;
   entries.push({id:id(),t:fmt(d),type:'k',ml,who:rnd()<.55?'Mama':'Ocko',note:rnd()<.04?'trochu vyvrátila':'',sup});
   t+=Math.round(24*60/perDay+(rnd()-.5)*50)*60000;
  }
  const k=1+Math.floor(rnd()*3);
  for(let i=0;i<k;i++){const d=new Date(day.getTime()+(6*60+Math.floor(rnd()*15*60))*60000);
   if(d<=now)entries.push({id:id(),t:fmt(d),type:'s',ml:null,who:rnd()<.5?'Mama':'Ocko',note:'',sup:[]})}
 }
  // samostatné podania doplnkov (mimo kŕmenia)
 [[1,'s',15,40],[2,'s',21,10],[3,'p',9,15],[0,'d',8,30]].forEach(([back,k,h,mi])=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-back,h,mi);if(d<=now)entries.push({id:id(),t:fmt(d),type:'o',ml:null,who:'Mama',note:'',sup:[k]})});
 const birth=new Date(now.getFullYear(),now.getMonth(),now.getDate()-425);
 let settings={name:'Test',birth:dk(birth),bw:2900,bl:47};
 const gpts=[[0,2900,47],[8,2850,null],[15,3250,50],[28,3800,52],[42,4350,54],[56,4900,56]];
 let grows=gpts.map(([a,w,l])=>({id:id(),d:dk(new Date(birth.getFullYear(),birth.getMonth(),birth.getDate()+a)),w,l,note:a===0?'pôrod':a===28?'pediatrička':''}));
 let sups=[{k:'d',n:'Vitamín D',i:'sun',a:true},{k:'p',n:'Probiotiká',i:'probio',a:true},{k:'s',n:'Simetikón',i:'wind',a:true}];
 const yd=dk(new Date(now.getFullYear(),now.getMonth(),now.getDate()-1));const td=dk(now);let foods=[{id:id(),d:yd,name:'Ovsená kaša',r:'ok',note:'',who:'Mama',t:'07:45'},{id:id(),d:yd,name:'Jablko',r:'tummy',note:'',who:'Mama',t:'10:00'},{id:id(),d:yd,name:'Kuracie mäso',r:'ok',note:'',who:'Ocko',t:'12:10'},{id:id(),d:yd,name:'Zeleninová polievka',r:'ok',note:'',who:'Ocko',t:'12:05'},{id:id(),d:yd,name:'Jogurt',r:'ok',note:'',who:'Mama',t:'15:00'},{id:id(),d:yd,name:'Cestoviny',r:'ok',note:'',who:'Ocko',t:'18:00'},{id:id(),d:td,name:'Banán',r:'no',note:'odvrátila hlavu',who:'Mama',t:'10:05'},{id:id(),d:td,name:'Jablko',r:'tummy',note:'po hodine bolelo bruško',who:'Ocko',t:'10:00'},{id:id(),d:td,name:'Zeleninová polievka',r:'rash',note:'fľaky na líčkach',who:'Ocko',t:'12:15'},{id:id(),d:td,name:'Kuracie mäso',r:'ok',note:'',who:'Ocko',t:'12:20'},{id:id(),d:dk(new Date(now.getFullYear(),now.getMonth(),now.getDate()-6)),name:'Mrkva',r:'ok',note:'',who:'Mama'},{id:id(),d:dk(new Date(now.getFullYear(),now.getMonth(),now.getDate()-3)),name:'Jablko',r:'tummy',note:'trochu nafúknuté',who:'Ocko'}];
 let teeth=[{code:'81',d:dk(new Date(now.getFullYear(),now.getMonth(),now.getDate()-20)),note:''},{code:'71',d:dk(new Date(now.getFullYear(),now.getMonth(),now.getDate()-12)),note:'bolestivé'}];
 let health=[{id:id(),d:dk(new Date(birth.getFullYear(),birth.getMonth()+2,birth.getDate()+8)),t:'v',key:'hexa1',name:'Hexavakcína + pneumokok, 1. dávka',note:''},{id:id(),d:dk(new Date(birth.getFullYear(),birth.getMonth()+1,birth.getDate()+3)),t:'p',key:'',name:'3. prehliadka',note:'všetko v poriadku'}];
 let mss=[{id:id(),d:dk(new Date(birth.getFullYear(),birth.getMonth(),birth.getDate()+38)),icon:'heart',title:'Prvý úsmev',note:'pre babku'}];
 const clone=o=>JSON.parse(JSON.stringify(o));
 const st=()=>({entries:clone(entries).sort((a,b)=>a.t<b.t?-1:1),growth:{settings:settings,rows:clone(grows)},ms:clone(mss),sups:clone(sups),foods:clone(foods),teeth:clone(teeth),health:clone(health),me:'test@example.com'});
 const api={
  getState:()=>st(),
  addEntry:e=>{if(!entries.some(x=>x.id===e.id))entries.push(Object.assign({},e,{id:e.id||id()}));return st()},
  updateEntry:e=>{entries=entries.map(x=>x.id===e.id?Object.assign({},x,{t:e.t,type:e.type,ml:e.ml,note:e.note,sup:e.sup,editedBy:e.who||'Mama',editedAt:'2026-12-14 18:20'}):x);return st()},
  deleteEntry:i=>{entries=entries.filter(x=>x.id!==i);return st()},
  addGrowth:g=>{if(!grows.some(x=>x.id===g.id))grows.push(Object.assign({},g,{id:g.id||id()}));return st()},
  updateGrowth:g=>{grows=grows.map(x=>x.id===g.id?Object.assign({},x,g):x);return st()},
  deleteGrowth:i=>{grows=grows.filter(x=>x.id!==i);return st()},
  addMilestone:g=>{if(!mss.some(x=>x.id===g.id))mss.push(Object.assign({},g,{id:g.id||id()}));return st()},
  updateMilestone:g=>{mss=mss.map(x=>x.id===g.id?Object.assign({},x,g):x);return st()},
  deleteMilestone:i=>{mss=mss.filter(x=>x.id!==i);return st()},
  addSup:s=>{const f=sups.find(x=>x.n.toLowerCase()===s.name.toLowerCase());if(f)f.a=true;else sups.push({k:'x'+(++n),n:s.name,i:s.icon,a:true});return st()},
  updateSettings:v=>{Object.assign(settings,{name:v.name,birth:v.birth,bw:v.bw,bl:v.bl});return st()},
  backupStatus:()=>({ok:true,last:dk(now),count:12}),
  backupRun:()=>({ok:true,last:dk(now),count:13}),
  addFood:f=>{if(!foods.some(x=>x.id===f.id))foods.push(Object.assign({},f,{id:f.id||id()}));return st()},
  updateFood:f=>{foods=foods.map(x=>x.id===f.id?Object.assign({},x,f):x);return st()},
  deleteFood:i=>{foods=foods.filter(x=>x.id!==i);return st()},
  setTooth:t=>{teeth=teeth.filter(x=>x.code!==t.code).concat([t]);return st()},
  clearTooth:c=>{teeth=teeth.filter(x=>x.code!==c);return st()},
  addHealth:h=>{if(!health.some(x=>x.id===h.id))health.push(Object.assign({},h,{id:h.id||id()}));return st()},
  updateHealth:h=>{health=health.map(x=>x.id===h.id?Object.assign({},x,h):x);return st()},
  deleteHealth:i=>{health=health.filter(x=>x.id!==i);return st()},
  orderSups:ks=>{const act=sups.filter(x=>x.a),m={};act.forEach(x=>m[x.k]=x);let i=0;sups=sups.map(x=>x.a?m[ks[i++]]:x);return st()},
  removeSup:k=>{sups.forEach(x=>{if(x.k===k)x.a=false});return st()}
 };
 const realFetch=window.fetch.bind(window);
 window.fetch=(url,opt)=>{
  if(String(url).indexOf('preview.invalid')<0)return realFetch(url,opt);
  const q=JSON.parse(opt.body);
  return new Promise(res=>setTimeout(()=>{let body;
   try{body={ok:true,data:q.fn==='getState'?st():api[q.fn](q.arg)}}catch(e){body={ok:false,error:e.message}}
   res(new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}}))},q.fn==='getState'?1100:300));
 };
 window.addEventListener('DOMContentLoaded',()=>{
  const sw=document.createElement('div');sw.style.cssText='position:fixed;bottom:88px;left:8px;z-index:99;display:flex;gap:4px;background:#fff;border:2px solid #e8590c;border-radius:99px;padding:3px;font:700 12px system-ui';
  sw.innerHTML='<span style="padding:4px 6px;color:#e8590c">Vek:</span>';
  [['2 mesiace',56],['7 mesiacov',215],['14 mesiacov',425]].forEach(([l,days],i)=>{const b=document.createElement('button');b.textContent=l;b.style.cssText='border:0;border-radius:99px;padding:4px 10px;font:inherit;cursor:pointer;background:'+(i<2?'#fff':'#e8590c')+';color:'+(i<2?'#e8590c':'#fff');
   b.onclick=()=>{{const v=['baby','baby','solids'][i];(window.__mem=window.__mem||{}).stageSeen=v;try{localStorage.setItem('stageSeen',v)}catch(e){}};settings.birth=dk(new Date(now.getFullYear(),now.getMonth(),now.getDate()-days));[...sw.querySelectorAll('button')].forEach(x=>{x.style.background='#fff';x.style.color='#e8590c'});b.style.background='#e8590c';b.style.color='#fff';document.getElementById('sync').click()};sw.appendChild(b)});
  const nb=document.createElement('button');nb.textContent='＋ nové od Ocka';nb.style.cssText='border:0;border-radius:99px;padding:4px 10px;font:inherit;cursor:pointer;background:#1c7ed6;color:#fff';
  nb.onclick=()=>{const t=Date.now();[[22,'k',110],[6,'s',null]].forEach(([m,ty,ml])=>entries.push({id:id(),t:fmt(new Date(t-m*60000)),type:ty,ml:ml,who:'Ocko',note:'',sup:[]}));document.getElementById('sync').click()};sw.appendChild(nb);
  document.body.appendChild(sw);

const b=document.createElement('div');b.textContent='NÁHĽAD – testovacie dáta (neukladá sa)';
  b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99;background:#e8590c;color:#fff;font:700 11px system-ui;text-align:center;padding:2px;pointer-events:none';document.body.appendChild(b)});
})();
