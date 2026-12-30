import { clearSess, getSess, showLogin } from './auth.js';
import { CFG } from './config.js';
import { S } from './state.js';
import type { ApiErr, ApiFn, ApiOk } from './types.js';
import { $ } from './util.js';

/** Zavolá funkciu na serveri (Apps Script) s prihlasovacím kľúčom. */
export async function call<T = any>(fn: ApiFn, arg?: unknown): Promise<T> {
  const sess = getSess();
  if (!sess) {
    if ($('login').hidden) void showLogin();
    throw new Error('Najprv sa prihlás.');
  }
  // Bez časového limitu by zaseknuté spojenie (výpadok signálu) točilo indikátor donekonečna a blokovalo ďalšie obnovy.
  const ac = new AbortController();
  const timer = window.setTimeout(() => ac.abort(), fn === 'restoreState' ? 120000 : 25000);
  let r: Response;
  let j: ApiOk<T> | ApiErr;
  try {
    try {
      r = await fetch(CFG.apiUrl!, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn, arg, token: sess.token }),
        redirect: 'follow',
        signal: ac.signal,
      });
    } catch {
      throw new Error(ac.signal.aborted ? 'Server neodpovedal včas.' : 'Bez pripojenia.');
    }
    try { j = await r.json(); } catch { throw new Error(ac.signal.aborted ? 'Server neodpovedal včas.' : 'Server neodpovedal správne.'); }
  } finally { window.clearTimeout(timer); }
  if (!j.ok) {
    if (j.code === 'auth') {
      clearSess();
      S.loaded = false;
      void showLogin(j.error || 'Prihlás sa znova.');
    }
    throw new Error(j.error || 'Chyba servera.');
  }
  return j.data;
}
