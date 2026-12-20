import { ageD } from './growth.js';
import { S } from './state.js';
import { store, todayKey } from './util.js';

/** Zobrazenie podľa veku: baby = do 6 mesiacov (mlieko), solids = od 6 mesiacov (príkrmy). */
export type Stage = 'baby' | 'solids';
export type StageMode = 'auto' | Stage;

export const getStageMode = (): StageMode => { const v = store('stage'); return v === 'baby' || v === 'solids' ? v : 'auto'; };
export function setStageMode(m: StageMode): void { store('stage', m === 'auto' ? '' : m); }

export function stage(): Stage {
  const m = getStageMode();
  if (m !== 'auto') return m;
  const b = S.growth.settings?.birth;
  return b && ageD(todayKey(), b) >= 182 ? 'solids' : 'baby';
}
