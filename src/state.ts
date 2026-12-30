import type { AppState, Entry, Food, FoodReact, Growth, GrowthRow, Health, HealthType, Milestone, Tooth } from './types.js';

export type Tab = 'today' | 'hist' | 'dev' | 'health';

export interface AppStore {
  entries: Entry[];
  /** lokálne (ešte neodoslané) záznamy – id začína na "tmp" */
  temps: Entry[];
  growth: Growth;
  gtemps: GrowthRow[];
  ms: Milestone[];
  mtemps: Milestone[];
  foods: Food[];
  teeth: Tooth[];
  health: Health[];
  /** upravovaný zub (kód FDI) a záznam zdravia */
  tedit: string | null;
  hedit: string | null;
  hkey: string;
  ht: HealthType;
  fedit: string | null;
  fr: FoodReact;
  gview: 'w' | 'l';
  sview: 'k' | 's' | 'd' | 'j';
  ctab: 'p' | 'k' | 'd';
  per: 'w' | 'm';
  stab: 'd' | 't';
  /** História: záznamy / štatistiky; Vývoj: rast, míľniky, príkrmy, zuby */
  hsview: 'l' | 's';
  dview: 'r' | 'm' | 'p' | 'z';
  medit: string | null;
  micon: string;
  gediting: string | null;
  tab: Tab;
  me: string;
  who: string;
  inflight: number;
  loaded: boolean;
  month: string;
  chartDay: string;
  open: Set<string>;
  histCount: number;
  editing: string | null;
  supBusy: Set<string>;
  formType: 'k' | 's' | 'o';
  tmpN: number;
  fails?: number;
  /** vybraný bod v grafe rastu */
  gsel: { c: string; i: number } | null;
  /** texty bublín pre body grafov rastu (podľa id kontajnera) */
  gtips: Record<string, string[]>;
  /** míľniky: zobraziť všetky */
  msAll?: boolean;
  gAll?: Record<string, boolean | undefined>;
}

export const S: AppStore = {
  entries: [], temps: [], growth: { settings: {}, rows: [] }, gtemps: [], ms: [], mtemps: [], foods: [], teeth: [], health: [], tedit: null, hedit: null, hkey: '', ht: 'p', fedit: null, fr: 'ok',
  gview: 'w', sview: 'k', ctab: 'p', per: 'w', stab: 'd', hsview: 'l', dview: 'r', medit: null, micon: 'g_uspech', gediting: null, tab: 'today', me: '', who: '',
  inflight: 0, loaded: false, month: '', chartDay: '', open: new Set(), histCount: 14,
  editing: null, supBusy: new Set(), formType: 'k', tmpN: 0, gsel: null, gtips: {},
};

export type { AppState };
