import { ageD } from './growth.js';
import { S } from './state.js';
import { store, todayKey } from './util.js';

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
