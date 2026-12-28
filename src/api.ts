import { clearSess, getSess, showLogin } from './auth.js';
import { CFG } from './config.js';
import { perfAdd } from './perf.js';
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
  let r: Response;
  const t0 = performance.now();
  try {
    r = await fetch(CFG.apiUrl!, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn, arg, token: sess.token }),
      redirect: 'follow',
    });
  } catch {
    throw new Error('Bez pripojenia.');
  }
  let j: ApiOk<T> | ApiErr;
  try { j = await r.json(); } catch { throw new Error('Server neodpovedal správne.'); }
  if (j.ok) perfAdd(fn, performance.now() - t0, j.ms, j.cold);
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
