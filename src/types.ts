/** Typy dát, ktoré posiela Apps Script API (zhodujú sa s hárkami Záznamy / Rast / Míľniky). */

/** k = kŕmenie, s = stolica, o = samostatný doplnok */
export type EntryType = 'k' | 's' | 'o';
/** kľúč doplnku (d = vitamín D, p = probiotiká, s = simetikón, ďalšie si pridáva používateľ) */
export type SupKey = string;
/** doplnok / liek v ponuke (a = aktívny, skrytý sa v ponuke nezobrazuje, ale história ostáva) */
export interface Sup { k: SupKey; n: string; i: string; a?: boolean }

export interface Entry {
  id: string;
  /** 'rrrr-mm-dd hh:mm' */
  t: string;
  type: EntryType;
  ml: number | null;
  who: string;
  note: string;
  sup: SupKey[];
  /** kto a kedy záznam naposledy upravil (prázdne = nikdy) */
  editedBy?: string;
  editedAt?: string;
}

export interface GrowthRow {
  id: string;
  /** 'rrrr-mm-dd' */
  d: string;
  /** hmotnosť v gramoch */
  w: number | null;
  /** dĺžka v cm */
  l: number | null;
  note: string;
}

export interface BabySettings {
  name: string;
  birth: string;
  /** pôrodná hmotnosť (g) */
  bw: number | null;
  /** pôrodná dĺžka (cm) */
  bl: number | null;
}

export interface Growth {
  settings: Partial<BabySettings>;
  rows: GrowthRow[];
}

/** Vyskúšaná potravina (príkrm). r: ok = v poriadku, no = nechutilo, tummy = bruško, rash = vyrážka */
export type FoodReact = 'ok' | 'no' | 'tummy' | 'rash';
export interface Food { id: string; d: string; name: string; r: FoodReact; note: string; who?: string; t?: string }
export type FoodInput = Omit<Food, 'id'> & { id?: string };

export interface Milestone {
  id: string;
  d: string;
  icon: string;
  title: string;
  note: string;
}

/** Prvé prerezanie mliečneho zuba (code = označenie FDI 51–85). */
export interface Tooth { code: string; d: string; note: string }
export type HealthType = 'v' | 'p' | 'o';
/** Očkovanie / prehliadka / iný zdravotný záznam; key = kľúč odporúčaného záznamu (prázdny pri vlastnom). */
export interface Health { id: string; d: string; t: HealthType; key: string; name: string; note: string }
export type HealthInput = Omit<Health, 'id'> & { id?: string };

/** Odpoveď getState a všetkých zápisových volaní. */
export interface AppState {
  entries: Entry[];
  growth?: Growth;
  ms?: Milestone[];
  sups?: Sup[];
  foods?: Food[];
  teeth?: Tooth[];
  health?: Health[];
  me?: string;
}

/** Formulárové dáta pri pridávaní/úprave (id chýba pri novom zázname). */
export type EntryInput = Omit<Entry, 'id'> & { id?: string };
export type GrowthInput = Omit<GrowthRow, 'id'> & { id?: string };
export type MilestoneInput = Omit<Milestone, 'id'> & { id?: string };

export interface Session {
  token: string;
  /** adresa profilovej fotky z Google účtu (môže chýbať) */
  picture?: string;
  /** čas vypršania (ms) */
  exp: number;
  email?: string;
  name?: string;
}

/** Funkcie, ktoré smie stránka volať na serveri (zoznam v Api.gs → apiFuncs_). */
export type ApiFn =
  | 'getState'
  | 'addEntry' | 'updateEntry' | 'deleteEntry'
  | 'addGrowth' | 'updateGrowth' | 'deleteGrowth'
  | 'addMilestone' | 'updateMilestone' | 'deleteMilestone'
  | 'addFood' | 'updateFood' | 'deleteFood'
  | 'setTooth' | 'clearTooth' | 'addHealth' | 'updateHealth' | 'deleteHealth'
  | 'addSup' | 'removeSup' | 'orderSups' | 'updateSettings' | 'backupStatus' | 'backupRun';

export interface ApiOk<T> { ok: true; data: T; /** čas práce servera (ms) */ ms?: number; /** prvá požiadavka v čerstvej inštancii skriptu */ cold?: boolean }
export interface ApiErr { ok: false; code?: string; error?: string }

/** Záznamy jedného dňa (výsledok groupByDay). */
export interface DayGroup {
  key: string;
  feeds: Entry[];
  poops: Entry[];
  /** súčet ml za kŕmenia */
  ml: number;
  items: Entry[];
}
