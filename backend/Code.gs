/**
 * Julkine štatistiky – backend (Google Apps Script).
 *
 * Dáta sú v hárku "Záznamy" v tej istej Google tabuľke (na Google Drive), v jednoduchom tvare:
 *   ID | Čas (rrrr-mm-dd hh:mm) | Typ (kŕmenie / stolica) | ml | Kto | Poznámka | Doplnky
 * Každý záznam = jeden riadok, takže ho viete kedykoľvek opraviť aj priamo v tabuľke.
 */

const SHEET_NAME = 'Záznamy';
const HEADERS = ['ID', 'Čas', 'Typ', 'ml', 'Kto', 'Poznámka', 'Doplnky', 'Upravil', 'Upravené'];
// Doplnky podané pri kŕmení: kľúč -> názov v tabuľke
const SUP = { d: 'Vitamín D', p: 'Probiotiká', s: 'Simetikón' };
const TYPE_TO_TEXT = { k: 'kŕmenie', s: 'stolica', o: 'doplnok' };
const TEXT_TO_TYPE = { 'kŕmenie': 'k', 'stolica': 's', 'doplnok': 'o' };
const GROWTH_SHEET = 'Rast';
const SETTINGS_SHEET = 'Nastavenia';
const GROWTH_HEADERS = ['ID', 'Dátum', 'Hmotnosť (g)', 'Dĺžka (cm)', 'Poznámka'];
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
  });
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
  });
}

function deleteEntry(id) {
  return withLock_(function () {
    const row = findRow_(String(id));
    if (row) sheet_().deleteRow(row);
    return state_();
  });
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
  return { entries: readAll_(), growth: readGrowth_(), ms: readMs_(), me: me };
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

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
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
    ? e.sup.filter(function (k, i, a) { return SUP[k] && a.indexOf(k) === i; }) : [];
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
  return (arr || []).map(function (k) { return SUP[k]; }).join(', ');
}

function supFromText_(v) {
  const txt = String(v || '').toLowerCase();
  return Object.keys(SUP).filter(function (k) { return txt.indexOf(SUP[k].toLowerCase()) !== -1; });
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
  });
}

function updateGrowth(g) {
  return withLock_(function () {
    const c = cleanGrowth_(g);
    const sh = growthSheet_(ss_());
    const row = findRowIn_(sh, String(g.id));
    if (!row) throw new Error('Meranie sa nenašlo (možno ho medzitým niekto zmazal).');
    putRow_(sh, row, 2, [c.d, c.w === null ? '' : c.w, c.l === null ? '' : c.l, c.note], ['@', '0', '0.0', '@']);
    return state_();
  });
}

function deleteGrowth(id) {
  return withLock_(function () {
    const sh = growthSheet_(ss_());
    const row = findRowIn_(sh, String(id));
    if (row) sh.deleteRow(row);
    return state_();
  });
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
  });
}

function updateMilestone(m) {
  return withLock_(function () {
    const c = cleanMs_(m);
    const sh = msSheet_(ss_());
    const row = findRowIn_(sh, String(m.id));
    if (!row) throw new Error('Míľnik sa nenašiel (možno ho medzitým niekto zmazal).');
    putRow_(sh, row, 2, [c.d, c.icon, c.title, c.note], ['@', '@', '@', '@']);
    return state_();
  });
}

function deleteMilestone(id) {
  return withLock_(function () {
    const sh = msSheet_(ss_());
    const row = findRowIn_(sh, String(id));
    if (row) sh.deleteRow(row);
    return state_();
  });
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
