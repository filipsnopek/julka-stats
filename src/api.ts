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
  // Bez časového limitu by zaseknuté spojenie (výpadok signálu, "mŕtve" spojenie po uspatí telefónu) točilo indikátor donekonečna.
  // Čítanie stavu je bezpečné opakovať: krátky limit + jeden automatický pokus na nové spojenie (to ručný reštart appky robil za teba).
  const readOnly = fn === 'getState';
  const limit = fn === 'restoreState' ? 120000 : readOnly ? 5000 : 25000;
  let j: ApiOk<T> | ApiErr | undefined;
  for (let attempt = 0; !j; attempt++) {
    const ac = new AbortController();
    const timer = window.setTimeout(() => ac.abort(), readOnly && attempt > 0 ? 12000 : limit);
    try {
      const r = await fetch(CFG.apiUrl!, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn, arg, token: sess.token }),
        redirect: 'follow',
        cache: 'no-store',
        keepalive: false,
        signal: ac.signal,
      });
      j = await r.json();
    } catch {
      if (readOnly && attempt === 0) continue;
      throw new Error(ac.signal.aborted ? 'Server neodpovedal včas.' : 'Bez pripojenia.');
    } finally { window.clearTimeout(timer); }
  }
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
