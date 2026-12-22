import { S } from './state.js';
import type { Entry } from './types.js';
import { store } from './util.js';

/** Záznamy, ktoré pribudli od posledného otvorenia (id → čas zistenia); štítok ostáva 60 s po načítaní. */
const KNOWN = 'knownIds', NEWK = 'newIds', TTL = 12 * 3600e3;
let fresh: Record<string, number> = {};
let justNew: Entry[] = [];
try { fresh = JSON.parse(store(NEWK) || '{}') || {}; } catch { fresh = {}; }
const save = (): void => { store(NEWK, JSON.stringify(fresh)); };

/** Zavolá sa po každom načítaní stavu: porovná s tým, čo tento prehliadač už videl. Vlastné záznamy neoznačuje. */
export function trackNew(entries: Entry[]): void {
  const now = Date.now(), present = new Set(entries.map(e => e.id));
  for (const id of Object.keys(fresh)) if (!present.has(id) || now - fresh[id] > TTL) delete fresh[id];
  justNew = [];
  const raw = store(KNOWN);
  if (raw) {
    let known: Set<string>;
    try { known = new Set<string>(JSON.parse(raw)); } catch { known = new Set(); }
    for (const e of entries) if (!known.has(e.id) && !String(e.id).startsWith('tmp') && (!S.who || e.who !== S.who)) { fresh[e.id] = fresh[e.id] || now; justNew.push(e); }
  }
  store(KNOWN, JSON.stringify(entries.map(e => e.id).slice(-800)));
  save();
}
export const isNewEntry = (id: string): boolean => id in fresh;
/** Štítky „nové“ sa po zobrazení správy na chvíľu nechajú a potom zmiznú. */
export function clearNew(): void { fresh = {}; save(); }
/** Či pri poslednej synchronizácii pribudli cudzie záznamy (vráti krátky popis a vyprázdni ho). */
export function newSummary(): string {
  const l = justNew; justNew = [];
  if (!l.length) return '';
  const by: Record<string, number> = {};
  l.forEach(e => { const w = e.who || 'niekto'; by[w] = (by[w] || 0) + 1; });
  const n = l.length, word = n === 1 ? 'nový záznam' : n <= 4 ? 'nové záznamy' : 'nových záznamov';
  return `${n} ${word} · ${Object.keys(by).map(w => `${w} ${by[w]}×`).join(', ')}`;
}
