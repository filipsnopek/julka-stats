import { ageD } from './growth.js';
import { S } from './state.js';
import { esc, store, todayKey } from './util.js';
import { ic } from './icons.js';

/** Zobrazenie podľa veku: baby = do 6 mesiacov (mlieko), solids = 6 – 12 mesiacov (príkrmy), toddler = od 12 mesiacov (jedlo cez deň). */
export type Stage = 'baby' | 'solids' | 'toddler';
export type StageMode = 'auto' | Stage;

export const getStageMode = (): StageMode => { const v = store('stage'); return v === 'baby' || v === 'solids' || v === 'toddler' ? v : 'auto'; };
export function setStageMode(m: StageMode): void { store('stage', m === 'auto' ? '' : m); }

export function stage(): Stage {
  const m = getStageMode();
  if (m !== 'auto') return m;
  const b = S.growth.settings?.birth;
  const d = b ? ageD(todayKey(), b) : -1;
  return d >= 365 ? 'toddler' : d >= 182 ? 'solids' : 'baby';
}

/** Denné jedlá batoľaťa: [názov, rozsah, predvolený čas, koniec (výlučne)]. */
export const TSLOTS: [string, string, string, string][] = [['Raňajky', 'do 9:30', '08:00', '09:30'], ['Desiata', '9:30 – 11:30', '10:00', '11:30'], ['Obed', '11:30 – 14:00', '12:00', '14:00'], ['Olovrant', '14:00 – 17:00', '15:00', '17:00'], ['Večera', 'od 17:00', '18:00', '24:00']];
/** Názov jedla dňa podľa času (prázdny, ak čas chýba). */
export function slotName(t: string): string {
  if (!t) return '';
  for (const s of TSLOTS) if (t < s[3]) return s[0];
  return '';
}

const RANK: Record<Stage, number> = { baby: 0, solids: 1, toddler: 2 };
/** Karta „aplikácia sa zmenila podľa veku“ – ukáže sa raz po automatickom prepnutí na vyššiu fázu, kým ju nezavrieš. */
export function stageNotice(): string {
  if (getStageMode() !== 'auto' || !S.loaded || !S.growth.settings?.birth) return '';
  const cur = stage(), sv = store('stageSeen');
  const seen: Stage | null = sv === 'baby' || sv === 'solids' || sv === 'toddler' ? sv : null;
  if (!seen || RANK[cur] < RANK[seen]) { store('stageSeen', cur); return ''; }
  if (RANK[cur] === RANK[seen]) return '';
  const nm = esc(S.growth.settings?.name || 'Dieťatko');
  const solids = cur === 'solids';
  const title = solids ? `${nm} má už 6 mesiacov` : `${nm} má už rok`;
  const body = solids
    ? 'Pribudli <b>príkrmy</b>: tlačidlo Príkrm na obrazovke Dnes, záložka Príkrmy vo Vývoji a Zuby. Kŕmenie a ostatné ostáva ako doteraz.'
    : 'Obrazovka Dnes teraz ukazuje <b>jedlá počas dňa</b> (raňajky až večera) a mlieko je v malom riadku. Príkrmy sa menia na Jedlo.';
  return `<div class="card stn"><div class="stnh">${ic(solids ? 'g_ui_lyzicka' : 'g_ui_obed')}<b>${title}</b></div><p>${body}</p><div class="stnb"><button type="button" class="btn" data-stset>Zmeniť v Nastaveniach</button><button type="button" class="btn primary" data-stok>Rozumiem</button></div></div>`;
}
export function dismissStageNotice(): void { store('stageSeen', stage()); }
