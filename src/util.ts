/* ---------- pomocné ---------- */
export const MONTHS=['Január','Február','Marec','Apríl','Máj','Jún','Júl','August','September','Október','November','December'];
export const WD=['Nedeľa','Pondelok','Utorok','Streda','Štvrtok','Piatok','Sobota'];
export const CHIPS=[70,80,90,100,110,120,130,140,150,160,170,180];
export const pad=(n:number|string):string=>String(n).padStart(2,'0');
export const dayKey=(d:Date):string=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const todayKey=():string=>dayKey(new Date());
export const nowTime=():string=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
export const parseT=(t:string):Date=>new Date(+t.slice(0,4),+t.slice(5,7)-1,+t.slice(8,10),+t.slice(11,13),+t.slice(14,16));
const ESC: Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export const esc=(s:unknown):string=>String(s==null?'':s).replace(/[&<>"']/g,c=>ESC[c]);
/** Skratka pre getElementById; typ elementu sa dá spresniť, napr. $<HTMLInputElement>('ml'). */
export const $=<T extends HTMLElement=HTMLElement>(id:string):T=>document.getElementById(id) as T;
export const errMsg=(e:unknown):string=>e instanceof Error?e.message:String(e);
export function sum(a:number[]):number;
export function sum<T>(a:T[],f:(x:T)=>number):number;
export function sum(a:any[],f?:(x:any)=>number):number{return a.reduce((s:number,x:any)=>s+(f?f(x):x),0)}
/** Čítanie/zápis do localStorage (store('k') číta, store('k','v') zapíše); bez úložiska vráti null. */
const mem:Record<string,string>=((window as unknown as {__mem?:Record<string,string>}).__mem||={});
/** localStorage; ak nie je dostupný (súkromný režim, vložené okno), drží hodnoty aspoň v pamäti stránky. */
export function store(k:string,v?:string):string|null{
  if(v===undefined){try{const r=localStorage.getItem(k);if(r!==null)return r}catch{}return mem[k]??null}
  mem[k]=v;try{localStorage.setItem(k,v)}catch{}return null}
export function dayLabel(key:string):{big:string;small:string}{
  const d=new Date(+key.slice(0,4),+key.slice(5,7)-1,+key.slice(8,10));
  const t=new Date();const y=new Date(t.getFullYear(),t.getMonth(),t.getDate()-1);
  const dm=d.getDate()+'. '+(d.getMonth()+1)+'.';
  const yr=d.getFullYear()!==t.getFullYear()?' '+d.getFullYear():'';
  if(key===dayKey(t))return{big:'Dnes',small:WD[d.getDay()]+' '+dm+yr};
  if(key===dayKey(y))return{big:'Včera',small:WD[d.getDay()]+' '+dm+yr};
  return{big:WD[d.getDay()]+' '+dm,small:yr.trim()||'\u00a0'};
}
export function ago(ms:number):string{
  const m=Math.floor(ms/60000);
  if(m<1)return'práve teraz';
  if(m<60)return'pred '+m+' min';
  const h=Math.floor(m/60),mm=m%60;
  if(h<24)return'pred '+h+' h'+(mm?' '+mm+' min':'');
  const d=Math.floor(h/24);return'pred '+d+' d '+(h%24)+' h';
}

export const cleanTxt=(v:unknown,max:number):string=>Array.from(String(v==null?'':v).replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060\uFEFF]/g,' ').replace(/\s+/g,' ').trim()).slice(0,max).join('');
export const uid=():string=>{const a='abcdefghijklmnopqrstuvwxyz0123456789';let r='';for(let i=0;i<10;i++)r+=a[Math.floor(Math.random()*36)];return r};
