import { clearSess, getSess } from './auth.js';
import { API } from './config.js';
import { S } from './state.js';
import { $ } from './util.js';

/* ---------- meno ---------- */
export function emailName(): string {const ss=API&&getSess();if(ss&&ss.name)return ss.name;const m=(S.me||'').split('@')[0];return m?m.charAt(0).toUpperCase()+m.slice(1):''}
export function showWho(): void {$('whoTxt').textContent=S.who||'?'}
export function askName(): void {
  $<HTMLInputElement>('nameIn').value = S.who || emailName();
  $('logoutBtn').hidden = !API;
  $<HTMLDialogElement>('nameDlg').showModal();
}
$('logoutBtn').onclick=()=>{clearSess();location.reload()};
