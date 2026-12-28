import { CFG } from './config.js';
import { ic } from './icons.js';
import { boot } from './main.js';
import type { ApiErr, ApiOk, Session } from './types.js';
import { $, errMsg } from './util.js';

/* ---------- prihlásenie (len keď beží mimo Apps Scriptu, na GitHub Pages) ---------- */
const SESS_KEY='jk_sess';
let memSess: Session | null = null;
export function getSess(): Session | null {
  let s = memSess;
  try { s = JSON.parse(localStorage.getItem(SESS_KEY) || 'null') || s; } catch { /* súkromný režim: použije sa pamäť */ }
  return s && s.token && s.exp > Date.now() ? s : null;
}
export function setSess(s: Session): void { memSess = s; try { localStorage.setItem(SESS_KEY, JSON.stringify(s)); } catch { /* nič */ } }
export function clearSess(): void { memSess = null; try { localStorage.removeItem(SESS_KEY); localStorage.removeItem('jk_snap'); } catch { /* nič */ } }
let gisP: Promise<void> | null = null;
function loadGis(): Promise<void> {
  return gisP || (gisP = new Promise<void>((ok, fail) => {
    const el = document.createElement('script');
    el.src = 'https://accounts.google.com/gsi/client';
    el.async = true;
    el.onload = () => ok();
    el.onerror = () => { gisP = null; fail(new Error('Nepodarilo sa načítať prihlásenie Google. Skontroluj pripojenie.')); };
    document.head.appendChild(el);
  }));
}
export async function showLogin(msg?: string): Promise<void> {
  $('login').hidden=false;$('lerr').textContent=msg||'';$('lbig').innerHTML=ic('g_ui_appka');
  if(/SEM_/.test(CFG.clientId||'')||/SEM_/.test(CFG.apiUrl||'')){$('lerr').textContent='V súbore config.js ešte chýba adresa aplikácie alebo Client ID.';return}
  if(!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(CFG.clientId||'')){$('lerr').textContent='Client ID v config.js vyzerá nesprávne (má končiť na .apps.googleusercontent.com, bez medzier a úvodzoviek navyše).';return}
  try{
    await loadGis();
    google.accounts.id.initialize({client_id:CFG.clientId!,callback:onCred,auto_select:false,use_fedcm_for_prompt:true});
    $('gbtn').innerHTML='';
    google.accounts.id.renderButton($('gbtn'),{theme:'outline',size:'large',text:'signin_with',shape:'pill',locale:'sk',width:260});
  }catch(e){$('lerr').textContent=errMsg(e)}
}
/** Fotka z Google tokenu (rovnaká, akú vracia server); zobrazuje sa len z domény googleusercontent.com. */
export function pictureFromCred(cred: string): string {
  try {
    const b = cred.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const pic = String((JSON.parse(atob(b + '==='.slice((b.length + 3) % 4))) as { picture?: unknown }).picture || '');
    return /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(pic) ? pic : '';
  } catch { return ''; }
}
async function onCred(resp: GoogleCredentialResponse): Promise<void> {
  $('lerr').textContent='Overujem…';
  try{
    const r=await fetch(CFG.apiUrl!,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn:'login',idToken:resp.credential})});
    let j: ApiOk<Session> | ApiErr;try{j=await r.json()}catch{throw new Error('Server neodpovedal správne.')}
    if(!j.ok)throw new Error(j.error||'Prihlásenie zlyhalo.');
    setSess(j.data.picture?j.data:{...j.data,picture:pictureFromCred(resp.credential)});$('login').hidden=true;$('lerr').textContent='';
    boot();
  }catch(e){const m=errMsg(e);$('lerr').textContent=m==='Failed to fetch'?'Bez pripojenia – skús to znova.':m}
}
