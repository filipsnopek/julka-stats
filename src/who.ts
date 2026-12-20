import { clearSess, getSess } from './auth.js';
import { API } from './config.js';
import { getTheme, setTheme, type ThemeMode } from './theme.js';
import { S } from './state.js';
import { ic } from './icons.js';
import { $, esc } from './util.js';

/* ---------- meno ---------- */
export function emailName(): string {const ss=API&&getSess();if(ss&&ss.name)return ss.name;const m=(S.me||'').split('@')[0];return m?m.charAt(0).toUpperCase()+m.slice(1):''}
export function showWho(): void {
  $('whoTxt').textContent=S.who||'?';
  /* profilová fotka z Google účtu; keď chýba alebo sa nenačíta, ostane ikona */
  const ss=API?getSess():null,pic=ss&&ss.picture,el=$('whoPic');
  if(!pic){el.innerHTML=ic('user');return}
  el.innerHTML=`<img class="avatar" src="${esc(pic)}" alt="" referrerpolicy="no-referrer">`;
  el.querySelector('img')?.addEventListener('error',()=>{el.innerHTML=ic('user')});
}
export function markTheme(): void {document.querySelectorAll<HTMLElement>('#themeSel button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.th===getTheme())))}
document.querySelectorAll<HTMLElement>('#themeSel button').forEach(b=>b.onclick=()=>{setTheme(b.dataset.th as ThemeMode);markTheme()});
export function askName(): void {
  $<HTMLInputElement>('nameIn').value = S.who || emailName();
  $('logoutBtn').hidden = !API;
  $<HTMLDialogElement>('nameDlg').showModal();
}
$('logoutBtn').onclick=()=>{clearSess();location.reload()};
