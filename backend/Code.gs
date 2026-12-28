/**
 * Julkine štatistiky – backend (Google Apps Script).
 *
 * Dáta sú v hárku "Záznamy" v tej istej Google tabuľke (na Google Drive), v jednoduchom tvare:
 *   ID | Čas (rrrr-mm-dd hh:mm) | Typ (kŕmenie / stolica) | ml | Kto | Poznámka | Doplnky
 * Každý záznam = jeden riadok, takže ho viete kedykoľvek opraviť aj priamo v tabuľke.
 */

const SHEET_NAME = 'Záznamy';
const HEADERS = ['ID', 'Čas', 'Typ', 'ml', 'Kto', 'Poznámka', 'Doplnky', 'Upravil', 'Upravené'];
// Doplnky a lieky: zoznam je v hárku "Doplnky" (kľúč, názov, ikona, aktívny). Základ: vitamín D, probiotiká, simetikón.
const SUP_SHEET = 'Doplnky';
const SUP_HEADERS = ['Kľúč', 'Názov', 'Ikona', 'Aktívny'];
const SUP_DEFAULT = [['d', 'Vitamín D', 'sun', 'áno'], ['p', 'Probiotiká', 'probio', 'áno'], ['s', 'Simetikón', 'wind', 'áno']];
const SUP_MAX = 14;
const TYPE_TO_TEXT = { k: 'kŕmenie', s: 'stolica', o: 'doplnok' };
const TEXT_TO_TYPE = { 'kŕmenie': 'k', 'stolica': 's', 'doplnok': 'o' };
const GROWTH_SHEET = 'Rast';
const SETTINGS_SHEET = 'Nastavenia';
const GROWTH_HEADERS = ['ID', 'Dátum', 'Hmotnosť (g)', 'Dĺžka (cm)', 'Poznámka'];
const FOOD_SHEET = 'Príkrmy';
const FOOD_HEADERS = ['ID', 'Dátum', 'Potravina', 'Reakcia', 'Poznámka', 'Kto', 'Čas'];
// reakcia: kľúč -> text v tabuľke
const FOOD_REACT = { ok: 'v poriadku', no: 'nechutilo', tummy: 'bruško', rash: 'vyrážka' };
const TOOTH_SHEET = 'Zuby';
const TOOTH_HEADERS = ['Zub', 'Dátum', 'Poznámka'];
const TOOTH_RE = /^(5[1-5]|6[1-5]|7[1-5]|8[1-5])$/; // označenie FDI: mliečne zuby
const HEALTH_SHEET = 'Zdravie';
const HEALTH_HEADERS = ['ID', 'Dátum', 'Typ', 'Kľúč', 'Názov', 'Poznámka'];
const HEALTH_TYPES = { v: 'očkovanie', p: 'prehliadka', o: 'iné' };
const HEALTH_KEY_RE = /^[a-z0-9]{0,12}$/;
const MS_SHEET = 'Míľniky';
const MS_HEADERS = ['ID', 'Dátum', 'Ikona', 'Názov', 'Poznámka'];
const MS_ICONS = ['smile', 'laugh', 'roll', 'sit', 'crawl', 'steps', 'tooth', 'spoon', 'cup', 'talk', 'clap', 'rattle', 'bath',
  'stroller', 'sleep', 'gift', 'cross', 'suitcase', 'star', 'heart', 'cake', 'balloon', 'trophy', 'teddy',
  'bow', 'sun', 'moon', 'milk', 'bottle', 'cloud',
  'kruh', 'more', 'kvet', 'stromcek', 'auto', 'kniha', 'nota', 'vlocka', 'ruka', 'dudlik', 'injekcia', 'noznice'];
// nové ikony míľnikov (obrázky v priečinku ms/): g_<názov>
const MS_ICON_RE = /^g_[a-z0-9]{2,20}$/;
function msIconOk_(v) { v = String(v); return MS_ICONS.indexOf(v) >= 0 || MS_ICON_RE.test(v); }
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;

// ---------------------------------------------------------------- web app

// Ikonka záložky prehliadača: verejná URL adresa obrázka (PNG/ICO), napr. https://.../favicon.png
// Apps Script neprijme obrázok vložený priamo do kódu, preto musí byť nahraný niekde na webe.
// Ak by sa ikonka nenastavila, aplikácia funguje aj bez nej (chyba sa len zaloguje).
const FAVICON = 'https://cdn-icons-png.flaticon.com/512/7009/7009230.png';

// doGet / doPost (prihlásenie a volania aplikácie) sú v súbore Api.gs

// ---------------------------------------------------------------- jednorazové nastavenie

/** Spustite raz z editora: vytvorí hárok "Záznamy" a naimportuje dáta z pôvodného excelu. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());

  const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  sh.getRange('A:B').setNumberFormat('@'); // čas a ID ako text, aby ich tabuľka "nepreformátovala"
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold'); // bezpečné spustiť opakovane
  if (sh.getFrozenRows() === 0) {
    sh.setFrozenRows(1);
    sh.setColumnWidth(2, 130);
    sh.setColumnWidth(6, 260);
    sh.setColumnWidth(7, 200);
    sh.setColumnWidth(8, 110);
    sh.setColumnWidth(9, 130);
  }

  let imported = 0;
  if (sh.getLastRow() <= 1 && typeof HISTORY !== 'undefined') {
    const rows = HISTORY.map(function (r, i) {
      return ['h' + ('000' + (i + 1)).slice(-4), r[0], TYPE_TO_TEXT[r[1]], r[2] === null ? '' : r[2], 'Excel', '', '', '', ''];
    });
    sh.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
    imported = rows.length;
  }
  // rast bábätka
  const gs = growthSheet_(ss);
  const st = settingsSheet_(ss);
  let gImported = 0;
  if (gs.getLastRow() <= 1 && typeof GROWTH_HISTORY !== 'undefined') {
    const rows = GROWTH_HISTORY.map(function (r, i) {
      return ['g' + ('000' + (i + 1)).slice(-4), r[0], r[1] === null ? '' : r[1], r[2] === null ? '' : r[2], r[3] || ''];
    });
    gs.getRange(2, 1, rows.length, GROWTH_HEADERS.length).setValues(rows);
    gImported = rows.length;
  }
  if (typeof BABY !== 'undefined' && st.getRange(3, 2).getValue() === '') {
    st.getRange(2, 2, 4, 1).setValues([[BABY.name], [BABY.birth], [BABY.bw], [BABY.bl]]);
  }
  Logger.log('Hotovo. Naimportovaných záznamov: ' + imported + ', meraní rastu: ' + gImported);
}

// ---------------------------------------------------------------- API pre stránku

/** Vráti všetky záznamy + e-mail prihláseného používateľa. */
function getState() {
  return state_();
}

/** e = {t:'rrrr-mm-dd hh:mm', type:'k'(kŕmenie)|'s'(stolica)|'o'(samostatný doplnok), ml:number|null, who:string, note:string} */
function addEntry(e) {
  return withLock_(function () {
    const c = clean_(e);
    const sh = sheet_();
    ensureHeader_(sh);
    const id = clientId_(e.id);
    if (id && findRow_(id)) return state_(); // idempotentné: opakované odoslanie nevytvorí duplikát
    putRow_(sh, sh.getLastRow() + 1, 1, [id || newId_(), c.t, TYPE_TO_TEXT[c.type], c.ml === null ? '' : c.ml, c.who, c.note, supToText_(c.sup)],
      ['@', '@', '@', '0', '@', '@', '@']);
    return state_();
  }, ['entries']);
}

function updateEntry(e) {
  return withLock_(function () {
    const c = clean_(e);
    const row = findRow_(String(e.id));
    if (!row) throw new Error('Záznam sa nenašiel (možno ho medzitým niekto zmazal).');
    const sh = sheet_();
    // "Kto" ponechávame pôvodné, mení sa len čas, typ, ml a poznámka
    putRow_(sh, row, 2, [c.t, TYPE_TO_TEXT[c.type], c.ml === null ? '' : c.ml], ['@', '@', '0']);
    putRow_(sh, row, 6, [c.note, supToText_(c.sup)], ['@', '@']);
    // kto a kedy záznam upravil (pôvodný autor v stĺpci „Kto“ ostáva)
    putRow_(sh, row, 8, [c.who || '?', timeStr_(new Date())], ['@', '@']);
    ensureHeader_(sh);
    return state_();
  }, ['entries']);
}

function deleteEntry(id) {
  return withLock_(function () {
    const row = findRow_(String(id));
    if (row) sheet_().deleteRow(row);
    return state_();
  }, ['entries']);
}

// ---------------------------------------------------------------- pomocné funkcie

/** ID vygenerované klientom (kvôli idempotencii a vráteniu späť). */
function clientId_(v) {
  const id = String(v || '');
  return /^[a-z0-9]{6,16}$/.test(id) ? id : '';
}

function state_() {
  let me = '';
  if (typeof CALLER_ !== 'undefined' && CALLER_) me = CALLER_; // e-mail prihláseného používateľa (nastavuje Api.gs)
  else { try { me = Session.getActiveUser().getEmail() || ''; } catch (err) {} }
  SUP_CACHE_ = null;
  return {
    entries: cached_('entries', readAll_), growth: cached_('growth', readGrowth_), ms: cached_('ms', readMs_), sups: cached_('sups', readSups_),
    foods: cached_('foods', readFoods_), teeth: cached_('teeth', readTeeth_), health: cached_('health', readHealth_), me: me
  };
}

function ss_() {
  let ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (err) {}
  if (!ss) {
    const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
    if (!id) throw new Error('Najprv spustite funkciu setup().');
    ss = SpreadsheetApp.openById(id);
  }
  return ss;
}

function sheet_() {
  const sh = ss_().getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Chýba hárok "' + SHEET_NAME + '". Spustite funkciu setup().');
  return sh;
}

// ---- Cache stavu (CacheService): každý hárok zvlášť, aby sa pri čítaní nečítala celá tabuľka.
// Zápis zneplatní len dotknutý hárok; ručná úprava tabuľky zneplatní všetko (onEdit), poistka je TTL.
var CACHE_NAMES_ = ['entries', 'growth', 'ms', 'sups', 'foods', 'teeth', 'health'];
var CACHE_TTL_ = 900;      // s – poistka, keby sa zmena v tabuľke nezachytila cez onEdit
var CACHE_CHUNK_ = 30000;  // znakov na jeden kľúč (limit CacheService je 100 KB)
var SKIP_CACHE_ = {};      // hárky, ktoré sa práve menia – čítajú sa priamo z tabuľky
var LOCK_DEPTH_ = 0;

function cacheVer_() {
  try { return CacheService.getScriptCache().get('st1_ver') || ''; } catch (err) { return ''; }
}

function cacheGet_(name) {
  try {
    const c = CacheService.getScriptCache();
    const n = Number(c.get('st1_' + name + '_n'));
    if (!n) return null;
    const keys = [];
    for (let i = 0; i < n; i++) keys.push('st1_' + name + '_' + i);
    const got = c.getAll(keys);
    let s = '';
    for (let i = 0; i < n; i++) {
      const p = got[keys[i]];
      if (p === undefined || p === null) return null;
      s += p;
    }
    return JSON.parse(s);
  } catch (err) { return null; }
}

function cachePut_(name, value) {
  try {
    const s = JSON.stringify(value);
    const parts = {};
    let n = 0;
    for (let i = 0; i < s.length; i += CACHE_CHUNK_) { parts['st1_' + name + '_' + n] = s.substr(i, CACHE_CHUNK_); n++; }
    parts['st1_' + name + '_n'] = String(n);
    CacheService.getScriptCache().putAll(parts, CACHE_TTL_);
  } catch (err) { /* cache je len urýchlenie */ }
}

/** Zneplatní cache daných hárkov (bez argumentu všetky) a zmení verziu, aby si pomalý čitateľ nezapísal starý stav. */
function cacheBust_(names) {
  try {
    const keys = ['st1_ver'];
    (names || CACHE_NAMES_).forEach(function (nm) { keys.push('st1_' + nm + '_n'); });
    const c = CacheService.getScriptCache();
    c.removeAll(keys);
    c.put('st1_ver', String(Math.random()), CACHE_TTL_);
  } catch (err) { /* nič */ }
}

function cached_(name, reader) {
  if (SKIP_CACHE_[name]) return reader();
  const hit = cacheGet_(name);
  if (hit !== null) return hit;
  const ver = cacheVer_();
  const v = reader();
  if (cacheVer_() === ver) cachePut_(name, v);
  return v;
}

/** Ručná úprava tabuľky (jednoduchý trigger) – zahodí cache, aby sa zmena hneď prejavila v appke. */
function onEdit() {
  cacheBust_();
}

/** Zámok na zápis. names = hárky, ktoré zápis mení (bez argumentu všetky) – len tie sa po zápise čítajú znova. */
function withLock_(fn, names) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  const busted = names || CACHE_NAMES_;
  const outer = LOCK_DEPTH_ === 0;
  LOCK_DEPTH_++;
  try {
    if (outer) {
      cacheBust_(busted);
      busted.forEach(function (n) { SKIP_CACHE_[n] = true; });
    }
    return fn();
  } finally {
    LOCK_DEPTH_--;
    if (outer) {
      busted.forEach(function (n) { delete SKIP_CACHE_[n]; });
      cacheBust_(busted);
    }
    lock.releaseLock();
  }
}

function newId_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 10);
}

/** Čas z bunky -> 'rrrr-mm-dd hh:mm' (zvláda aj prípad, že tabuľka z textu urobila dátum). */
function timeStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  const m = String(v).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})/);
  if (!m) return '';
  const p = function (s) { return ('0' + s).slice(-2); };
  return m[1] + '-' + p(m[2]) + '-' + p(m[3]) + ' ' + p(m[4]) + ':' + m[5];
}

function readAll_() {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const vals = sh.getRange(2, 1, n, HEADERS.length).getValues();
  const out = [];
  const missingId = []; // riadky pridané ručne v tabuľke bez ID
  vals.forEach(function (r, i) {
    const t = timeStr_(r[1]);
    const type = TEXT_TO_TYPE[String(r[2]).trim().toLowerCase()];
    if (!TIME_RE.test(t) || !type) return;
    let id = String(r[0] || '').trim();
    if (!id) { id = newId_(); missingId.push([i + 2, id]); }
    const ml = r[3] === '' || r[3] === null ? null : Number(r[3]);
    out.push({ id: id, t: t, type: type, ml: isNaN(ml) ? null : ml, who: textCell_(r[4]), note: textCell_(r[5]), sup: supFromText_(r[6]),
      editedBy: textCell_(r[7]), editedAt: r[8] === '' || r[8] === null ? '' : timeStr_(r[8]) });
  });
  if (missingId.length) {
    withLock_(function () { missingId.forEach(function (x) { sh.getRange(x[0], 1).setValue(x[1]); }); });
  }
  return out;
}

function findRow_(id) {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const ids = sh.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === id) return i + 2;
  }
  return 0;
}

function clean_(e) {
  if (!e || (e.type !== 'k' && e.type !== 's' && e.type !== 'o')) throw new Error('Neplatný typ záznamu.');
  if (!TIME_RE.test(String(e.t))) throw new Error('Neplatný čas.');
  let ml = null;
  if (e.type === 'k') {
    ml = Number(e.ml);
    if (!isFinite(ml) || ml <= 0 || ml > 500) throw new Error('Množstvo mlieka musí byť 1 – 500 ml.');
  }
  const sup = (e.type === 'k' || e.type === 'o') && Array.isArray(e.sup)
    ? e.sup.filter(function (k, i, a) { return supMap_()[k] && a.indexOf(k) === i; }) : [];
  if (e.type === 'o' && !sup.length) throw new Error('Vyber aspoň jeden doplnok.');
  return {
    t: String(e.t),
    type: e.type,
    ml: ml,
    who: cleanText_(e.who, 40),
    note: cleanText_(e.note, 200),
    sup: sup
  };
}

function supToText_(arr) {
  const m = supMap_();
  return (arr || []).map(function (k) { return m[k]; }).filter(Boolean).join(', ');
}

function supFromText_(v) {
  const parts = String(v || '').split(',').map(function (x) { return x.trim().toLowerCase(); });
  const m = supMap_();
  return Object.keys(m).filter(function (k) { return parts.indexOf(m[k].toLowerCase()) !== -1; });
}

// ---------------------------------------------------------------- zoznam doplnkov a liekov

let SUP_CACHE_ = null;

function supSheet_(ss) {
  let sh = ss.getSheetByName(SUP_SHEET);
  if (!sh) {
    sh = ss.insertSheet(SUP_SHEET);
    sh.getRange('A:D').setNumberFormat('@');
    sh.getRange(1, 1, 1, SUP_HEADERS.length).setValues([SUP_HEADERS]).setFontWeight('bold');
    sh.getRange(2, 1, SUP_DEFAULT.length, 4).setValues(SUP_DEFAULT);
    sh.setColumnWidth(2, 200);
  }
  return sh;
}

/** [{k, n, i, a}] – všetky doplnky vrátane skrytých (a = aktívny). */
function readSups_() {
  if (SUP_CACHE_) return SUP_CACHE_;
  const sh = supSheet_(ss_());
  const n = sh.getLastRow() - 1;
  const out = [];
  if (n >= 1) {
    sh.getRange(2, 1, n, 4).getValues().forEach(function (r) {
      const k = String(r[0] || '').trim(), name = textCell_(r[1]);
      if (!/^[a-z0-9]{1,16}$/.test(k) || !name) return;
      out.push({ k: k, n: name, i: /^[a-z0-9_]{2,24}$/.test(String(r[2])) ? String(r[2]) : 'pill', a: String(r[3]).trim().toLowerCase() !== 'nie' });
    });
  }
  SUP_CACHE_ = out;
  return out;
}

function supMap_() {
  const m = {};
  readSups_().forEach(function (x) { m[x.k] = x.n; });
  return m;
}

/** Porovnávací tvar názvu: bez diakritiky, malé písmená, jedna medzera (Probiotika = probiotiká). */
function normName_(v) {
  return String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function slugKey_(name) {
  let s = String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10);
  return s || 'dop';
}

/** s = {name, icon}. Rovnaký názov už existuje: skrytý sa znova zapne. */
function addSup(s) {
  return withLock_(function () {
    const name = cleanText_(String((s && s.name) || '').replace(/,/g, ' '), 30);
    if (!name) throw new Error('Napíš názov.');
    const icon = /^[a-z0-9_]{2,24}$/.test(String(s && s.icon)) ? String(s.icon) : 'pill';
    SUP_CACHE_ = null;
    const list = readSups_();
    const sh = supSheet_(ss_());
    const same = list.filter(function (x) { return normName_(x.n) === normName_(name); })[0];
    if (same) {
      if (!same.a) sh.getRange(supRow_(same.k), 4).setValue('áno');
    } else {
      if (list.filter(function (x) { return x.a; }).length >= SUP_MAX) throw new Error('Môže byť najviac ' + SUP_MAX + ' doplnkov. Niektorý najprv skry.');
      let key = slugKey_(name), n = 2;
      while (list.some(function (x) { return x.k === key; })) key = slugKey_(name) + (n++);
      sh.getRange(sh.getLastRow() + 1, 1, 1, 4).setNumberFormat('@').setValues([[key, name, icon, 'áno']]);
    }
    SUP_CACHE_ = null;
    return state_();
  });
}

/** Skryje doplnok z ponuky (história zápisov ostáva). */
function removeSup(key) {
  return withLock_(function () {
    SUP_CACHE_ = null;
    const row = supRow_(String(key));
    if (row) supSheet_(ss_()).getRange(row, 4).setValue('nie');
    SUP_CACHE_ = null;
    return state_();
  });
}

/** keys = kľúče zobrazených doplnkov v novom poradí; skryté ostávajú na svojich riadkoch. */
function orderSups(keys) {
  return withLock_(function () {
    if (!Array.isArray(keys) || keys.length > 40) throw new Error('Neplatné poradie.');
    SUP_CACHE_ = null;
    const sh = supSheet_(ss_());
    const n = sh.getLastRow() - 1;
    if (n < 1) return state_();
    const rows = sh.getRange(2, 1, n, 4).getValues();
    const slots = [], byKey = {};
    rows.forEach(function (r, i) {
      const k = String(r[0] || '').trim();
      if (String(r[3]).trim().toLowerCase() !== 'nie') { slots.push(i); byKey[k] = r; }
    });
    const want = keys.map(String).filter(function (k, i, a) { return byKey[k] && a.indexOf(k) === i; });
    if (want.length !== slots.length) throw new Error('Poradie nesedí so zoznamom doplnkov. Obnov stránku.');
    want.forEach(function (k, i) { rows[slots[i]] = byKey[k]; });
    sh.getRange(2, 1, n, 4).setNumberFormat('@').setValues(rows);
    SUP_CACHE_ = null;
    return state_();
  });
}

function supRow_(key) {
  const sh = supSheet_(ss_());
  const vals = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]).trim() === key) return i + 1;
  return 0;
}

/** Ak ide o staršiu tabuľku bez stĺpca "Doplnky", doplní hlavičku. */
function ensureHeader_(sh) {
  if (sh.getRange(1, 7).getValue() === '') sh.getRange(1, 7).setValue('Doplnky').setFontWeight('bold');
  if (sh.getRange(1, 8).getValue() === '') sh.getRange(1, 8, 1, 2).setValues([['Upravil', 'Upravené']]).setFontWeight('bold');
}

// ---------------------------------------------------------------- rast bábätka

/** g = {d:'rrrr-mm-dd', w:number|null, l:number|null, note:string} */
function addGrowth(g) {
  return withLock_(function () {
    const c = cleanGrowth_(g);
    const gsh = growthSheet_(ss_());
    const id = clientId_(g.id);
    if (id && findRowIn_(gsh, id)) return state_();
    putRow_(gsh, gsh.getLastRow() + 1, 1, [id || newId_(), c.d, c.w === null ? '' : c.w, c.l === null ? '' : c.l, c.note], ['@', '@', '0', '0.0', '@']);
    return state_();
  }, ['growth']);
}

function updateGrowth(g) {
  return withLock_(function () {
    const c = cleanGrowth_(g);
    const sh = growthSheet_(ss_());
    const row = findRowIn_(sh, String(g.id));
    if (!row) throw new Error('Meranie sa nenašlo (možno ho medzitým niekto zmazal).');
    putRow_(sh, row, 2, [c.d, c.w === null ? '' : c.w, c.l === null ? '' : c.l, c.note], ['@', '0', '0.0', '@']);
    return state_();
  }, ['growth']);
}

function deleteGrowth(id) {
  return withLock_(function () {
    const sh = growthSheet_(ss_());
    const row = findRowIn_(sh, String(id));
    if (row) sh.deleteRow(row);
    return state_();
  }, ['growth']);
}

function growthSheet_(ss) {
  let sh = ss.getSheetByName(GROWTH_SHEET);
  if (!sh) {
    sh = ss.insertSheet(GROWTH_SHEET);
    sh.getRange('A:B').setNumberFormat('@');
    sh.getRange(1, 1, 1, GROWTH_HEADERS.length).setValues([GROWTH_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(5, 240);
  }
  return sh;
}

/** s = {name, birth 'rrrr-mm-dd'|'', bw (g)|null, bl (cm)|null} – údaje o dieťatku v hárku Nastavenia. */
function updateSettings(s) {
  return withLock_(function () {
    s = s || {};
    const name = cleanText_(s.name, 40);
    const birth = String(s.birth || '');
    if (birth && !DATE_RE.test(birth)) throw new Error('Neplatný dátum narodenia.');
    const num = function (v, lo, hi, label) {
      if (v === null || v === undefined || v === '') return '';
      const n = Number(v);
      if (!isFinite(n) || n < lo || n > hi) throw new Error(label + ' musí byť medzi ' + lo + ' a ' + hi + '.');
      return n;
    };
    const bw = num(s.bw, 500, 8000, 'Pôrodná hmotnosť (g)');
    const bl = num(s.bl, 20, 80, 'Pôrodná dĺžka (cm)');
    const sh = settingsSheet_(ss_());
    putRow_(sh, 2, 2, [name], ['@']);
    putRow_(sh, 3, 2, [birth], ['@']);
    putRow_(sh, 4, 2, [bw], ['@']);
    putRow_(sh, 5, 2, [bl], ['@']);
    return state_();
  }, ['growth']);
}

function settingsSheet_(ss) {
  let sh = ss.getSheetByName(SETTINGS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(SETTINGS_SHEET);
    sh.getRange('B:B').setNumberFormat('@');
    sh.getRange(1, 1, 5, 2).setValues([
      ['Nastavenie', 'Hodnota'], ['Meno bábätka', ''], ['Dátum narodenia (rrrr-mm-dd)', ''],
      ['Pôrodná hmotnosť (g)', ''], ['Pôrodná dĺžka (cm)', '']
    ]);
    sh.getRange(1, 1, 1, 2).setFontWeight('bold');
    sh.setColumnWidth(1, 230);
    sh.setColumnWidth(2, 160);
  }
  return sh;
}

function readGrowth_() {
  const ss = ss_();
  const num = function (v) { const n = Number(v); return v === '' || v === null || isNaN(n) ? null : n; };
  const sv = settingsSheet_(ss).getRange(2, 2, 4, 1).getValues();
  const settings = { name: textCell_(sv[0][0]), birth: dateStr_(sv[1][0]), bw: num(sv[2][0]), bl: num(sv[3][0]) };
  const sh = growthSheet_(ss);
  const n = sh.getLastRow() - 1;
  const rows = [];
  if (n >= 1) {
    sh.getRange(2, 1, n, GROWTH_HEADERS.length).getValues().forEach(function (r) {
      const d = dateStr_(r[1]);
      const id = String(r[0] || '').trim();
      if (!id || !DATE_RE.test(d)) return;
      rows.push({ id: id, d: d, w: num(r[2]), l: num(r[3]), note: textCell_(r[4]) });
    });
  }
  return { settings: settings, rows: rows };
}

function dateStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const m = String(v || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return '';
  const p = function (x) { return ('0' + x).slice(-2); };
  return m[1] + '-' + p(m[2]) + '-' + p(m[3]);
}

function findRowIn_(sh, id) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const ids = sh.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === id) return i + 2;
  }
  return 0;
}

function cleanGrowth_(g) {
  if (!g || !DATE_RE.test(String(g.d))) throw new Error('Neplatný dátum.');
  const num = function (v) { return v === null || v === '' || v === undefined ? null : Number(v); };
  const w = num(g.w), l = num(g.l);
  if (w === null && l === null) throw new Error('Zadaj hmotnosť alebo dĺžku.');
  if (w !== null && (!isFinite(w) || w < 500 || w > 30000)) throw new Error('Hmotnosť musí byť 500 – 30 000 g.');
  if (l !== null && (!isFinite(l) || l < 20 || l > 150)) throw new Error('Dĺžka musí byť 20 – 150 cm.');
  return { d: String(g.d), w: w === null ? null : Math.round(w), l: l === null ? null : Math.round(l * 10) / 10, note: cleanText_(g.note, 200) };
}

// ---------------------------------------------------------------- vlastné míľniky

/** m = {d:'rrrr-mm-dd', icon:'star'|..., title:string, note:string} */
function addMilestone(m) {
  return withLock_(function () {
    const c = cleanMs_(m);
    const sh = msSheet_(ss_());
    const id = clientId_(m.id);
    if (id && findRowIn_(sh, id)) return state_();
    putRow_(sh, sh.getLastRow() + 1, 1, [id || newId_(), c.d, c.icon, c.title, c.note], ['@', '@', '@', '@', '@']);
    return state_();
  }, ['ms']);
}

function updateMilestone(m) {
  return withLock_(function () {
    const c = cleanMs_(m);
    const sh = msSheet_(ss_());
    const row = findRowIn_(sh, String(m.id));
    if (!row) throw new Error('Míľnik sa nenašiel (možno ho medzitým niekto zmazal).');
    putRow_(sh, row, 2, [c.d, c.icon, c.title, c.note], ['@', '@', '@', '@']);
    return state_();
  }, ['ms']);
}

function deleteMilestone(id) {
  return withLock_(function () {
    const sh = msSheet_(ss_());
    const row = findRowIn_(sh, String(id));
    if (row) sh.deleteRow(row);
    return state_();
  }, ['ms']);
}

function msSheet_(ss) {
  let sh = ss.getSheetByName(MS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(MS_SHEET);
    sh.getRange('A:B').setNumberFormat('@');
    sh.getRange(1, 1, 1, MS_HEADERS.length).setValues([MS_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(4, 240);
    sh.setColumnWidth(5, 240);
  }
  return sh;
}

function readMs_() {
  const sh = msSheet_(ss_());
  const n = sh.getLastRow() - 1;
  const out = [];
  if (n >= 1) {
    sh.getRange(2, 1, n, MS_HEADERS.length).getValues().forEach(function (r) {
      const d = dateStr_(r[1]);
      const id = String(r[0] || '').trim();
      const title = textCell_(r[3]);
      if (!id || !DATE_RE.test(d) || !title) return;
      const icon = msIconOk_(r[2]) ? String(r[2]) : 'star';
      out.push({ id: id, d: d, icon: icon, title: title, note: textCell_(r[4]) });
    });
  }
  return out;
}

function cleanMs_(m) {
  if (!m || !DATE_RE.test(String(m.d))) throw new Error('Neplatný dátum.');
  const title = cleanText_(m.title, 60);
  if (!title) throw new Error('Napíš názov míľnika.');
  const icon = msIconOk_(m.icon) ? String(m.icon) : 'star';
  return { d: String(m.d), icon: icon, title: title, note: cleanText_(m.note, 200) };
}

// ---------------------------------------------------------------- čistenie textu a formáty buniek

/** Zapíše jeden riadok a najprv nastaví formáty buniek ('@' = čistý text, '0' / '0.0' = čísla),
 *  aby tabuľka text ako „12:30“ alebo „5.12.“ nepremenila na čas / dátum. */
function putRow_(sh, row, col, values, fmts) {
  const r = sh.getRange(row, col, 1, values.length);
  r.setNumberFormats([fmts]);
  r.setValues([values]);
}

/** Čistý jednoriadkový text: bez riadiacich a neviditeľných znakov, zbalené medzery, orezaný na max znakov. */
function cleanText_(v, max) {
  const s = String(v === null || v === undefined ? '' : v)
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(s).slice(0, max).join('');
}

/** Hodnota bunky ako text. Ak ju tabuľka predsa len zmenila na dátum/čas, vráti jej čitateľný tvar. */
function textCell_(v) {
  if (v instanceof Date) {
    const tz = Session.getScriptTimeZone();
    return v.getFullYear() < 1950 ? Utilities.formatDate(v, tz, 'HH:mm') : Utilities.formatDate(v, tz, 'd. M. yyyy');
  }
  return v === null || v === undefined ? '' : String(v);
}

/** Spustite raz z editora (nie je nutné): nastaví textový formát stĺpcov s poznámkami/názvami a opraví
 *  bunky, ktoré tabuľka už stihla premeniť na dátum alebo čas. */
function fixFormats() {
  const ss = ss_();
  const plan = [
    [sheet_(), [[1, 3], [5, 3]]],          // Záznamy: ID, Čas, Typ | Kto, Poznámka, Doplnky
    [growthSheet_(ss), [[1, 2], [5, 1]]],  // Rast: ID, Dátum | Poznámka
    [msSheet_(ss), [[1, 5]]]               // Míľniky: všetko
  ];
  plan.forEach(function (p) {
    const sh = p[0];
    p[1].forEach(function (cr) {
      const n = sh.getLastRow() - 1;
      let vals = null;
      if (n >= 1) vals = sh.getRange(2, cr[0], n, cr[1]).getValues();
      sh.getRange(1, cr[0], sh.getMaxRows(), cr[1]).setNumberFormat('@');
      if (vals) {
        // dátumové stĺpce (Čas, Dátum) nechávame ako text rrrr-mm-dd, nie ako Date
        const fixed = vals.map(function (row) { return row.map(function (v, j) {
          if (v instanceof Date) {
            const isDateCol = (sh.getName() === SHEET_NAME && cr[0] === 1 && j === 1) ||
                              (sh.getName() !== SHEET_NAME && cr[0] === 1 && j === 1);
            return isDateCol ? (sh.getName() === SHEET_NAME ? timeStr_(v) : dateStr_(v)) : textCell_(v);
          }
          return v === null || v === undefined ? '' : String(v);
        }); });
        sh.getRange(2, cr[0], n, cr[1]).setValues(fixed);
      }
    });
  });
  return 'Hotovo';
}


// ============================================================
// Automatická záloha (raz denne). Jednorazovo spusti installBackup().
// Kópia celej tabuľky sa uloží na Google Disk do priečinka
// "Julka" → "Julkine štatistiky - zálohy" (chýbajúce priečinky sa vytvoria). Drží sa posledných 30 denných kópií a po jednej
// z každého mesiaca (kópia z 1. dňa v mesiaci sa nikdy nemaže).
// ============================================================
const BACKUP_PARENT = 'Julka';
const BACKUP_FOLDER = 'Julkine štatistiky - zálohy';
const BACKUP_KEEP_DAYS = 30;

function backupFolder_() {
  const p = DriveApp.getRootFolder().getFoldersByName(BACKUP_PARENT);
  const parent = p.hasNext() ? p.next() : DriveApp.createFolder(BACKUP_PARENT);
  const it = parent.getFoldersByName(BACKUP_FOLDER);
  return it.hasNext() ? it.next() : parent.createFolder(BACKUP_FOLDER);
}

// Vytvorí dnešnú zálohu (ak už dnes existuje, nič nerobí) a vyčistí staré.
function backupNow() {
  const ss = ss_();
  const folder = backupFolder_();
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const name = 'Záloha ' + today;
  if (!folder.getFilesByName(name).hasNext()) {
    DriveApp.getFileById(ss.getId()).makeCopy(name, folder);
  }
  pruneBackups_(folder);
  return name;
}

function pruneBackups_(folder) {
  const limit = new Date(Date.now() - BACKUP_KEEP_DAYS * 86400000);
  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    const m = /^Záloha (\d{4})-(\d{2})-(\d{2})$/.exec(f.getName());
    if (!m) continue;                                  // cudzie súbory nechávame
    if (m[3] === '01') continue;                       // mesačná kópia ostáva navždy
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d < limit) f.setTrashed(true);
  }
}

// Spusti raz ručne: nastaví denný časovač (okolo 3:00) a hneď urobí prvú zálohu.
function installBackup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'backupNow') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('backupNow').timeBased().everyDays(1).atHour(3).create();
  return backupNow();
}

/** Zahreje cache stavu (aby prvé otvorenie appky nečítalo tabuľku). Volá ho časový spúšťač z installWarmup(). */
function warmup() {
  state_();
}

/** Spusti raz ručne: nastaví spúšťač, ktorý každých 5 minút zahreje cache. Zruší sa spustením removeWarmup(). */
function installWarmup() {
  removeWarmup();
  ScriptApp.newTrigger('warmup').timeBased().everyMinutes(5).create();
  return warmup();
}

function removeWarmup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'warmup') ScriptApp.deleteTrigger(t);
  });
}

/** Stav zálohy pre obrazovku Nastavenia: {ok, last, count, folder} alebo {ok:false, error}. Nič nevytvára. */
function backupStatus() {
  try {
    const p = DriveApp.getRootFolder().getFoldersByName(BACKUP_PARENT);
    if (!p.hasNext()) return { ok: true, last: '', count: 0 };
    const f = p.next().getFoldersByName(BACKUP_FOLDER);
    if (!f.hasNext()) return { ok: true, last: '', count: 0 };
    const files = f.next().getFiles();
    let last = '', count = 0;
    while (files.hasNext()) {
      const nm = files.next().getName();
      const m = /^Záloha (\d{4}-\d{2}-\d{2})$/.exec(nm);
      if (!m) continue;
      count++;
      if (m[1] > last) last = m[1];
    }
    return { ok: true, last: last, count: count };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}

/** Tlačidlo „Zálohovať teraz“. */
function backupRun() {
  backupNow();
  return backupStatus();
}


// ---------------------------------------------------------------- príkrmy (vyskúšané potraviny)

function foodSheet_(ss) {
  let sh = ss.getSheetByName(FOOD_SHEET);
  if (!sh) {
    sh = ss.insertSheet(FOOD_SHEET);
    sh.getRange('A:G').setNumberFormat('@');
    sh.getRange(1, 1, 1, FOOD_HEADERS.length).setValues([FOOD_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(3, 200);
    sh.setColumnWidth(5, 260);
  } else if (!String(sh.getRange(1, 7).getValue() || '').trim()) {
    // staršia tabuľka bez stĺpca Čas – doplníme ho
    sh.getRange('G:G').setNumberFormat('@');
    sh.getRange(1, 7).setValue('Čas').setFontWeight('bold');
  }
  return sh;
}

function readFoods_() {
  const sh = foodSheet_(ss_());
  const n = sh.getLastRow() - 1;
  const out = [];
  if (n >= 1) {
    sh.getRange(2, 1, n, FOOD_HEADERS.length).getValues().forEach(function (r) {
      const d = dateStr_(r[1]);
      const id = String(r[0] || '').trim();
      const name = textCell_(r[2]);
      if (!id || !DATE_RE.test(d) || !name) return;
      const txt = String(r[3] || '').trim().toLowerCase();
      const k = Object.keys(FOOD_REACT).filter(function (x) { return FOOD_REACT[x] === txt; })[0] || 'ok';
      const tm = String(r[6] || '').trim();
      out.push({ id: id, d: d, name: name, r: k, note: textCell_(r[4]), who: textCell_(r[5]), t: TIME_RE_.test(tm) ? tm : '' });
    });
  }
  return out;
}

const TIME_RE_ = /^([01]\d|2[0-3]):[0-5]\d$/;

function cleanFood_(f) {
  if (!f || !DATE_RE.test(String(f.d))) throw new Error('Neplatný dátum.');
  const name = cleanText_(f.name, 40);
  if (!name) throw new Error('Napíš názov potraviny.');
  const r = Object.prototype.hasOwnProperty.call(FOOD_REACT, f.r) ? f.r : 'ok';
  return { d: String(f.d), name: name, r: r, note: cleanText_(f.note, 200), who: cleanText_(f.who, 40), t: TIME_RE_.test(String(f.t || '')) ? String(f.t) : '' };
}

/** f = {d:'rrrr-mm-dd', name, r:'ok'|'no'|'tummy'|'rash', note, who, t:'hh:mm' (nepovinné)} */
function addFood(f) {
  return withLock_(function () {
    const c = cleanFood_(f);
    const sh = foodSheet_(ss_());
    const id = clientId_(f.id);
    if (id && findRowIn_(sh, id)) return state_();
    putRow_(sh, sh.getLastRow() + 1, 1, [id || newId_(), c.d, c.name, FOOD_REACT[c.r], c.note, c.who, c.t], ['@', '@', '@', '@', '@', '@', '@']);
    return state_();
  }, ['foods']);
}

function updateFood(f) {
  return withLock_(function () {
    const c = cleanFood_(f);
    const sh = foodSheet_(ss_());
    const row = findRowIn_(sh, String(f.id));
    if (!row) throw new Error('Záznam sa nenašiel (možno ho medzitým niekto zmazal).');
    putRow_(sh, row, 2, [c.d, c.name, FOOD_REACT[c.r], c.note], ['@', '@', '@', '@']);
    putRow_(sh, row, 7, [c.t], ['@']);
    return state_();
  }, ['foods']);
}

function deleteFood(id) {
  return withLock_(function () {
    const sh = foodSheet_(ss_());
    const row = findRowIn_(sh, String(id));
    if (row) sh.deleteRow(row);
    return state_();
  }, ['foods']);
}



// ---------------------------------------------------------------- zuby (mliečne, označenie FDI 51–85)

function toothSheet_(ss) {
  let sh = ss.getSheetByName(TOOTH_SHEET);
  if (!sh) {
    sh = ss.insertSheet(TOOTH_SHEET);
    sh.getRange('A:C').setNumberFormat('@');
    sh.getRange(1, 1, 1, TOOTH_HEADERS.length).setValues([TOOTH_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(3, 260);
  }
  return sh;
}

function readTeeth_() {
  const sh = toothSheet_(ss_());
  const n = sh.getLastRow() - 1;
  const out = [];
  if (n >= 1) {
    sh.getRange(2, 1, n, TOOTH_HEADERS.length).getValues().forEach(function (r) {
      const code = String(r[0] || '').trim();
      const d = dateStr_(r[1]);
      if (!TOOTH_RE.test(code) || !DATE_RE.test(d)) return;
      out.push({ code: code, d: d, note: textCell_(r[2]) });
    });
  }
  return out;
}

function toothRow_(sh, code) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const col = sh.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < col.length; i++) if (String(col[i][0]).trim() === code) return i + 2;
  return 0;
}

/** t = {code:'51'…'85', d:'rrrr-mm-dd', note}: zaznamená (alebo prepíše) dátum prvého prerezania zuba. */
function setTooth(t) {
  return withLock_(function () {
    if (!t || !TOOTH_RE.test(String(t.code))) throw new Error('Neplatný zub.');
    if (!DATE_RE.test(String(t.d))) throw new Error('Neplatný dátum.');
    const sh = toothSheet_(ss_());
    const code = String(t.code);
    const row = toothRow_(sh, code) || sh.getLastRow() + 1;
    putRow_(sh, row, 1, [code, String(t.d), cleanText_(t.note, 200)], ['@', '@', '@']);
    return state_();
  }, ['teeth']);
}

function clearTooth(code) {
  return withLock_(function () {
    const sh = toothSheet_(ss_());
    const row = toothRow_(sh, String(code));
    if (row) sh.deleteRow(row);
    return state_();
  }, ['teeth']);
}


// ---------------------------------------------------------------- zdravie (očkovania, prehliadky, iné)

function healthSheet_(ss) {
  let sh = ss.getSheetByName(HEALTH_SHEET);
  if (!sh) {
    sh = ss.insertSheet(HEALTH_SHEET);
    sh.getRange('A:F').setNumberFormat('@');
    sh.getRange(1, 1, 1, HEALTH_HEADERS.length).setValues([HEALTH_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(5, 220);
    sh.setColumnWidth(6, 260);
  }
  return sh;
}

function readHealth_() {
  const sh = healthSheet_(ss_());
  const n = sh.getLastRow() - 1;
  const out = [];
  if (n >= 1) {
    sh.getRange(2, 1, n, HEALTH_HEADERS.length).getValues().forEach(function (r) {
      const d = dateStr_(r[1]);
      const id = String(r[0] || '').trim();
      const name = textCell_(r[4]);
      if (!id || !DATE_RE.test(d)) return;
      const txt = String(r[2] || '').trim().toLowerCase();
      const t = Object.keys(HEALTH_TYPES).filter(function (x) { return HEALTH_TYPES[x] === txt; })[0] || 'o';
      out.push({ id: id, d: d, t: t, key: textCell_(r[3]), name: name, note: textCell_(r[5]) });
    });
  }
  return out;
}

function cleanHealth_(h) {
  if (!h || !DATE_RE.test(String(h.d))) throw new Error('Neplatný dátum.');
  const t = Object.prototype.hasOwnProperty.call(HEALTH_TYPES, h.t) ? h.t : 'o';
  const key = String(h.key || '');
  if (!HEALTH_KEY_RE.test(key)) throw new Error('Neplatný kľúč.');
  const name = cleanText_(h.name, 60);
  if (!name && !key) throw new Error('Napíš názov.');
  return { d: String(h.d), t: t, key: key, name: name, note: cleanText_(h.note, 200) };
}

/** h = {d, t:'v'|'p'|'o', key:'' alebo kľúč odporúčaného záznamu, name, note} */
function addHealth(h) {
  return withLock_(function () {
    const c = cleanHealth_(h);
    const sh = healthSheet_(ss_());
    const id = clientId_(h.id);
    if (id && findRowIn_(sh, id)) return state_();
    putRow_(sh, sh.getLastRow() + 1, 1, [id || newId_(), c.d, HEALTH_TYPES[c.t], c.key, c.name, c.note], ['@', '@', '@', '@', '@', '@']);
    return state_();
  }, ['health']);
}

function updateHealth(h) {
  return withLock_(function () {
    const c = cleanHealth_(h);
    const sh = healthSheet_(ss_());
    const row = findRowIn_(sh, String(h.id));
    if (!row) throw new Error('Záznam sa nenašiel (možno ho medzitým niekto zmazal).');
    putRow_(sh, row, 2, [c.d, HEALTH_TYPES[c.t], c.key, c.name, c.note], ['@', '@', '@', '@', '@']);
    return state_();
  }, ['health']);
}

function deleteHealth(id) {
  return withLock_(function () {
    const sh = healthSheet_(ss_());
    const row = findRowIn_(sh, String(id));
    if (row) sh.deleteRow(row);
    return state_();
  }, ['health']);
}
