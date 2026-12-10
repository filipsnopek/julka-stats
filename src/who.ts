import { clearSess, getSess } from './auth.js';
import { API } from './config.js';
import { ic } from './icons.js';
import { S } from './state.js';
import { $ } from './util.js';

/* ---------- meno ---------- */
export function emailName(): string {const ss=API&&getSess();if(ss&&ss.name)return ss.name;const m=(S.me||'').split('@')[0];return m?m.charAt(0).toUpperCase()+m.slice(1):''}
export function showWho(): void {
  $('whoTxt').textContent=S.who||'?';
  const box=$('whoPic'),pic=API?getSess()?.picture:undefined;
  box.textContent='';
  if(pic){
    const im=document.createElement('img');
    im.className='whopic';im.alt='';im.referrerPolicy='no-referrer';im.src=pic;
    im.onerror=()=>{box.textContent='';box.insertAdjacentHTML('beforeend',ic('user'))};
    box.appendChild(im);
  }else box.insertAdjacentHTML('beforeend',ic('user'));
}
export function askName(): void {
  $<HTMLInputElement>('nameIn').value = S.who || emailName();
  $('logoutBtn').hidden = !API;
  $<HTMLDialogElement>('nameDlg').showModal();
}
$('logoutBtn').onclick=()=>{clearSess();location.reload()};
