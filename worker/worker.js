/**
 * Julka stats API - Cloudflare Worker + D1 (SQLite).
 *
 * Same JSON protocol as the former Apps Script backend, so the frontend only needs a new apiUrl:
 *   POST  { fn, arg, token }   ->  { ok: true, data, ms, cold }  |  { ok: false, code, error }
 *   POST  { fn: 'login', idToken } -> session token (Google ID token is verified, e-mail must be allowed)
 *
 * Bindings / variables (Worker settings in the Cloudflare dashboard):
 *   DB                D1 database binding
 *   GOOGLE_CLIENT_ID  OAuth client id (same as clientId in config.js)
 *   ALLOWED_EMAILS    comma separated list of e-mails that may use the app
 *   SESSION_SECRET    long random string (secret), signs session tokens
 *   ALLOWED_ORIGIN    optional, e.g. https://filipsnopek.github.io (CORS), default *
 *
 * Single file, no dependencies, so it can be pasted into the dashboard editor.
 * The schema is created automatically on the first request.
 */

const SESSION_DAYS = 90;
const TZ = 'Europe/Bratislava';
const MAX_BODY = 8 * 1024 * 1024;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const TOOTH_RE = /^(5[1-5]|6[1-5]|7[1-5]|8[1-5])$/;
const HEALTH_KEY_RE = /^[a-z0-9]{0,12}$/;
const SUP_MAX = 14;
const FOOD_REACT = ['ok', 'no', 'tummy', 'rash'];
const HEALTH_TYPES = ['v', 'p', 'o'];
const MS_ICONS = ['smile', 'laugh', 'roll', 'sit', 'crawl', 'steps', 'tooth', 'spoon', 'cup', 'talk', 'clap', 'rattle', 'bath',
  'stroller', 'sleep', 'gift', 'cross', 'suitcase', 'star', 'heart', 'cake', 'balloon', 'trophy', 'teddy',
  'bow', 'sun', 'moon', 'milk', 'bottle', 'cloud',
  'kruh', 'more', 'kvet', 'stromcek', 'auto', 'kniha', 'nota', 'vlocka', 'ruka', 'dudlik', 'injekcia', 'noznice'];
const MS_ICON_RE = /^g_[a-z0-9]{2,20}$/;

let booted = false;      // false until the first request of this isolate ("cold" start)
let schemaReady = false;

// ---------------------------------------------------------------- schema

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS entries (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, t TEXT NOT NULL, type TEXT NOT NULL,
    ml REAL, who TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', sup TEXT NOT NULL DEFAULT '[]',
    edited_by TEXT NOT NULL DEFAULT '', edited_at TEXT NOT NULL DEFAULT '')`,
  `CREATE INDEX IF NOT EXISTS entries_t ON entries(t)`,
  `CREATE TABLE IF NOT EXISTS growth (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, d TEXT NOT NULL, w REAL, l REAL, note TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), name TEXT NOT NULL DEFAULT '', birth TEXT NOT NULL DEFAULT '', bw REAL, bl REAL)`,
  `INSERT OR IGNORE INTO settings (id) VALUES (1)`,
  `CREATE TABLE IF NOT EXISTS milestones (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, d TEXT NOT NULL, icon TEXT NOT NULL, title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS sups (k TEXT PRIMARY KEY, ord INTEGER NOT NULL, n TEXT NOT NULL, i TEXT NOT NULL, a INTEGER NOT NULL DEFAULT 1)`,
  `INSERT INTO sups (ord, k, n, i, a) SELECT column1, column2, column3, column4, column5 FROM
    (VALUES (1, 'd', 'Vitamín D', 'sun', 1), (2, 'p', 'Probiotiká', 'probio', 1), (3, 's', 'Simetikón', 'wind', 1))
    WHERE NOT EXISTS (SELECT 1 FROM sups)`,
  `CREATE TABLE IF NOT EXISTS foods (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, d TEXT NOT NULL, name TEXT NOT NULL,
    r TEXT NOT NULL DEFAULT 'ok', note TEXT NOT NULL DEFAULT '', who TEXT NOT NULL DEFAULT '', t TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS teeth (seq INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, d TEXT NOT NULL, note TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS health (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, d TEXT NOT NULL, t TEXT NOT NULL,
    hkey TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '')`,
];

async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch(SCHEMA.map(s => env.DB.prepare(s)));
  schemaReady = true;
}

// ---------------------------------------------------------------- helpers

class ApiError extends Error {
  constructor(message, code) { super(message); this.code = code || 'error'; }
}
const fail = msg => { throw new ApiError(msg); };

function cleanText(v, max) {
  const s = String(v === null || v === undefined ? '' : v)
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(s).slice(0, max).join('');
}

function newId() { return crypto.randomUUID().replace(/-/g, '').slice(0, 10); }
function clientId(v) { const id = String(v || ''); return /^[a-z0-9]{6,16}$/.test(id) ? id : ''; }
function restoreId(v) { const id = String(v || '').trim(); return /^[A-Za-z0-9_-]{1,32}$/.test(id) ? id : ''; }

/** 'yyyy-MM-dd HH:mm' in the app time zone. */
function nowLocal() {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())) p[x.type] = x.value;
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

const numOrNull = v => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return isFinite(n) ? n : null; };
const msIconOk = v => MS_ICONS.includes(String(v)) || MS_ICON_RE.test(String(v));
const slugKey = name => (String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)) || 'dop';
const normName = v => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- cleaning (same rules as the former backend)

function cleanEntry(e, validSupKeys) {
  if (!e || (e.type !== 'k' && e.type !== 's' && e.type !== 'o')) fail('Neplatný typ záznamu.');
  if (!TIME_RE.test(String(e.t))) fail('Neplatný čas.');
  let ml = null;
  if (e.type === 'k') {
    ml = Number(e.ml);
    if (!isFinite(ml) || ml <= 0 || ml > 500) fail('Množstvo mlieka musí byť 1 – 500 ml.');
  }
  const sup = (e.type === 'k' || e.type === 'o') && Array.isArray(e.sup)
    ? e.sup.filter((k, i, a) => validSupKeys.has(k) && a.indexOf(k) === i) : [];
  if (e.type === 'o' && !sup.length) fail('Vyber aspoň jeden doplnok.');
  return { t: String(e.t), type: e.type, ml, who: cleanText(e.who, 40), note: cleanText(e.note, 200), sup };
}

function cleanGrowth(g) {
  if (!g || !DATE_RE.test(String(g.d))) fail('Neplatný dátum.');
  const w = numOrNull(g.w), l = numOrNull(g.l);
  if (w === null && l === null) fail('Zadaj hmotnosť alebo dĺžku.');
  if (w !== null && (w < 500 || w > 30000)) fail('Hmotnosť musí byť 500 – 30 000 g.');
  if (l !== null && (l < 20 || l > 150)) fail('Dĺžka musí byť 20 – 150 cm.');
  return { d: String(g.d), w: w === null ? null : Math.round(w), l: l === null ? null : Math.round(l * 10) / 10, note: cleanText(g.note, 200) };
}

function cleanMs(m) {
  if (!m || !DATE_RE.test(String(m.d))) fail('Neplatný dátum.');
  const title = cleanText(m.title, 60);
  if (!title) fail('Napíš názov míľnika.');
  return { d: String(m.d), icon: msIconOk(m.icon) ? String(m.icon) : 'star', title, note: cleanText(m.note, 200) };
}

function cleanFood(f) {
  if (!f || !DATE_RE.test(String(f.d))) fail('Neplatný dátum.');
  const name = cleanText(f.name, 40);
  if (!name) fail('Napíš názov potraviny.');
  return { d: String(f.d), name, r: FOOD_REACT.includes(f.r) ? f.r : 'ok', note: cleanText(f.note, 200), who: cleanText(f.who, 40), t: HHMM_RE.test(String(f.t || '')) ? String(f.t) : '' };
}

function cleanHealth(h) {
  if (!h || !DATE_RE.test(String(h.d))) fail('Neplatný dátum.');
  const key = String(h.key || '');
  if (!HEALTH_KEY_RE.test(key)) fail('Neplatný kľúč.');
  const name = cleanText(h.name, 60);
  if (!name && !key) fail('Napíš názov.');
  return { d: String(h.d), t: HEALTH_TYPES.includes(h.t) ? h.t : 'o', key, name, note: cleanText(h.note, 200) };
}

function cleanSettings(s) {
  s = s || {};
  const name = cleanText(s.name, 40);
  const birth = String(s.birth || '');
  if (birth && !DATE_RE.test(birth)) fail('Neplatný dátum narodenia.');
  const num = (v, lo, hi, label) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (!isFinite(n) || n < lo || n > hi) fail(`${label} musí byť medzi ${lo} a ${hi}.`);
    return n;
  };
  return { name, birth, bw: num(s.bw, 500, 8000, 'Pôrodná hmotnosť (g)'), bl: num(s.bl, 20, 80, 'Pôrodná dĺžka (cm)') };
}

// ---------------------------------------------------------------- state

const SELECTS = [
  'SELECT id, t, type, ml, who, note, sup, edited_by, edited_at FROM entries ORDER BY seq',
  'SELECT id, d, w, l, note FROM growth ORDER BY seq',
  'SELECT name, birth, bw, bl FROM settings WHERE id = 1',
  'SELECT id, d, icon, title, note FROM milestones ORDER BY seq',
  'SELECT k, n, i, a FROM sups ORDER BY ord',
  'SELECT id, d, name, r, note, who, t FROM foods ORDER BY seq',
  'SELECT code, d, note FROM teeth ORDER BY seq',
  'SELECT id, d, t, hkey, name, note FROM health ORDER BY seq',
];

function parseSup(v) { try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch { return []; } }

function buildState(res, me) {
  const [en, gr, st, ms, su, fo, te, he] = res.map(r => r.results || []);
  const s = st[0] || { name: '', birth: '', bw: null, bl: null };
  return {
    entries: en.map(r => ({ id: r.id, t: r.t, type: r.type, ml: r.ml === null ? null : Number(r.ml), who: r.who, note: r.note, sup: parseSup(r.sup), editedBy: r.edited_by, editedAt: r.edited_at })),
    growth: { settings: { name: s.name, birth: s.birth, bw: s.bw === null ? null : Number(s.bw), bl: s.bl === null ? null : Number(s.bl) },
      rows: gr.map(r => ({ id: r.id, d: r.d, w: r.w === null ? null : Number(r.w), l: r.l === null ? null : Number(r.l), note: r.note })) },
    ms: ms.map(r => ({ id: r.id, d: r.d, icon: r.icon, title: r.title, note: r.note })),
    sups: su.map(r => ({ k: r.k, n: r.n, i: r.i, a: !!r.a })),
    foods: fo.map(r => ({ id: r.id, d: r.d, name: r.name, r: r.r, note: r.note, who: r.who, t: r.t })),
    teeth: te.map(r => ({ code: r.code, d: r.d, note: r.note })),
    health: he.map(r => ({ id: r.id, d: r.d, t: r.t, key: r.hkey, name: r.name, note: r.note })),
    me,
  };
}

/** Runs the write statements and reads the whole state in ONE round trip to D1. Returns { state, writes }. */
async function writeAndState(ctx, writes) {
  const { env, me } = ctx;
  const res = await env.DB.batch([...writes, ...SELECTS.map(s => env.DB.prepare(s))]);
  const w = res.slice(0, writes.length);
  return { state: buildState(res.slice(writes.length), me), writes: w };
}
const readState = ctx => writeAndState(ctx, []).then(r => r.state);

async function supKeys(ctx) {
  const r = await ctx.env.DB.prepare('SELECT k FROM sups').all();
  return new Set((r.results || []).map(x => x.k));
}

const changed = r => (r && r.meta && r.meta.changes) || 0;

// ---------------------------------------------------------------- API functions

const FUNCS = {
  async getState(ctx) { return readState(ctx); },

  // ---- entries
  async addEntry(ctx, e) {
    const c = cleanEntry(e, e && Array.isArray(e.sup) && e.sup.length ? await supKeys(ctx) : new Set());
    const id = clientId(e.id) || newId();
    const q = ctx.env.DB.prepare('INSERT OR IGNORE INTO entries (id, t, type, ml, who, note, sup) VALUES (?, ?, ?, ?, ?, ?, ?)') // idempotent
      .bind(id, c.t, c.type, c.ml, c.who, c.note, JSON.stringify(c.sup));
    return (await writeAndState(ctx, [q])).state;
  },
  async updateEntry(ctx, e) {
    const c = cleanEntry(e, e && Array.isArray(e.sup) && e.sup.length ? await supKeys(ctx) : new Set());
    // author ("who") stays, the editor and time are recorded
    const q = ctx.env.DB.prepare('UPDATE entries SET t = ?, type = ?, ml = ?, note = ?, sup = ?, edited_by = ?, edited_at = ? WHERE id = ?')
      .bind(c.t, c.type, c.ml, c.note, JSON.stringify(c.sup), c.who || '?', nowLocal(), String(e.id));
    const r = await writeAndState(ctx, [q]);
    if (!changed(r.writes[0])) fail('Záznam sa nenašiel (možno ho medzitým niekto zmazal).');
    return r.state;
  },
  async deleteEntry(ctx, id) {
    return (await writeAndState(ctx, [ctx.env.DB.prepare('DELETE FROM entries WHERE id = ?').bind(String(id))])).state;
  },

  // ---- growth and settings
  async addGrowth(ctx, g) {
    const c = cleanGrowth(g);
    const q = ctx.env.DB.prepare('INSERT OR IGNORE INTO growth (id, d, w, l, note) VALUES (?, ?, ?, ?, ?)').bind(clientId(g.id) || newId(), c.d, c.w, c.l, c.note);
    return (await writeAndState(ctx, [q])).state;
  },
  async updateGrowth(ctx, g) {
    const c = cleanGrowth(g);
    const q = ctx.env.DB.prepare('UPDATE growth SET d = ?, w = ?, l = ?, note = ? WHERE id = ?').bind(c.d, c.w, c.l, c.note, String(g.id));
    const r = await writeAndState(ctx, [q]);
    if (!changed(r.writes[0])) fail('Meranie sa nenašlo (možno ho medzitým niekto zmazal).');
    return r.state;
  },
  async deleteGrowth(ctx, id) {
    return (await writeAndState(ctx, [ctx.env.DB.prepare('DELETE FROM growth WHERE id = ?').bind(String(id))])).state;
  },
  async updateSettings(ctx, s) {
    const c = cleanSettings(s);
    const q = ctx.env.DB.prepare('UPDATE settings SET name = ?, birth = ?, bw = ?, bl = ? WHERE id = 1').bind(c.name, c.birth, c.bw, c.bl);
    return (await writeAndState(ctx, [q])).state;
  },

  // ---- milestones
  async addMilestone(ctx, m) {
    const c = cleanMs(m);
    const q = ctx.env.DB.prepare('INSERT OR IGNORE INTO milestones (id, d, icon, title, note) VALUES (?, ?, ?, ?, ?)').bind(clientId(m.id) || newId(), c.d, c.icon, c.title, c.note);
    return (await writeAndState(ctx, [q])).state;
  },
  async updateMilestone(ctx, m) {
    const c = cleanMs(m);
    const q = ctx.env.DB.prepare('UPDATE milestones SET d = ?, icon = ?, title = ?, note = ? WHERE id = ?').bind(c.d, c.icon, c.title, c.note, String(m.id));
    const r = await writeAndState(ctx, [q]);
    if (!changed(r.writes[0])) fail('Míľnik sa nenašiel (možno ho medzitým niekto zmazal).');
    return r.state;
  },
  async deleteMilestone(ctx, id) {
    return (await writeAndState(ctx, [ctx.env.DB.prepare('DELETE FROM milestones WHERE id = ?').bind(String(id))])).state;
  },

  // ---- supplements and medicines list
  async addSup(ctx, s) {
    const name = cleanText(String((s && s.name) || '').replace(/,/g, ' '), 30);
    if (!name) fail('Napíš názov.');
    const icon = /^[a-z0-9_]{2,24}$/.test(String(s && s.icon)) ? String(s.icon) : 'pill';
    const list = (await ctx.env.DB.prepare('SELECT k, n, a FROM sups ORDER BY ord').all()).results || [];
    const same = list.find(x => normName(x.n) === normName(name));
    const q = [];
    if (same) {
      if (!same.a) q.push(ctx.env.DB.prepare('UPDATE sups SET a = 1 WHERE k = ?').bind(same.k));
    } else {
      if (list.filter(x => x.a).length >= SUP_MAX) fail(`Môže byť najviac ${SUP_MAX} doplnkov. Niektorý najprv skry.`);
      let key = slugKey(name), n = 2;
      while (list.some(x => x.k === key)) key = slugKey(name) + (n++);
      q.push(ctx.env.DB.prepare('INSERT INTO sups (k, ord, n, i, a) VALUES (?, (SELECT COALESCE(MAX(ord), 0) + 1 FROM sups), ?, ?, 1)').bind(key, name, icon));
    }
    return (await writeAndState(ctx, q)).state;
  },
  async removeSup(ctx, key) {
    return (await writeAndState(ctx, [ctx.env.DB.prepare('UPDATE sups SET a = 0 WHERE k = ?').bind(String(key))])).state;
  },
  /** keys = visible supplements in the new order; hidden ones keep their position. */
  async orderSups(ctx, keys) {
    if (!Array.isArray(keys) || keys.length > 40) fail('Neplatné poradie.');
    const rows = (await ctx.env.DB.prepare('SELECT k, a FROM sups ORDER BY ord').all()).results || [];
    const active = rows.filter(r => r.a).map(r => r.k);
    const want = keys.map(String).filter((k, i, a) => active.includes(k) && a.indexOf(k) === i);
    if (want.length !== active.length) fail('Poradie nesedí so zoznamom doplnkov. Obnov stránku.');
    let j = 0;
    const order = rows.map(r => (r.a ? want[j++] : r.k));
    const q = order.map((k, i) => ctx.env.DB.prepare('UPDATE sups SET ord = ? WHERE k = ?').bind(i + 1, k));
    return (await writeAndState(ctx, q)).state;
  },

  // ---- foods
  async addFood(ctx, f) {
    const c = cleanFood(f);
    const q = ctx.env.DB.prepare('INSERT OR IGNORE INTO foods (id, d, name, r, note, who, t) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(clientId(f.id) || newId(), c.d, c.name, c.r, c.note, c.who, c.t);
    return (await writeAndState(ctx, [q])).state;
  },
  async updateFood(ctx, f) {
    const c = cleanFood(f);
    const q = ctx.env.DB.prepare('UPDATE foods SET d = ?, name = ?, r = ?, note = ?, t = ? WHERE id = ?').bind(c.d, c.name, c.r, c.note, c.t, String(f.id));
    const r = await writeAndState(ctx, [q]);
    if (!changed(r.writes[0])) fail('Záznam sa nenašiel (možno ho medzitým niekto zmazal).');
    return r.state;
  },
  async deleteFood(ctx, id) {
    return (await writeAndState(ctx, [ctx.env.DB.prepare('DELETE FROM foods WHERE id = ?').bind(String(id))])).state;
  },

  // ---- teeth
  async setTooth(ctx, t) {
    if (!t || !TOOTH_RE.test(String(t.code))) fail('Neplatný zub.');
    if (!DATE_RE.test(String(t.d))) fail('Neplatný dátum.');
    const q = ctx.env.DB.prepare('INSERT INTO teeth (code, d, note) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET d = excluded.d, note = excluded.note')
      .bind(String(t.code), String(t.d), cleanText(t.note, 200));
    return (await writeAndState(ctx, [q])).state;
  },
  async clearTooth(ctx, code) {
    return (await writeAndState(ctx, [ctx.env.DB.prepare('DELETE FROM teeth WHERE code = ?').bind(String(code))])).state;
  },

  // ---- health
  async addHealth(ctx, h) {
    const c = cleanHealth(h);
    const q = ctx.env.DB.prepare('INSERT OR IGNORE INTO health (id, d, t, hkey, name, note) VALUES (?, ?, ?, ?, ?, ?)').bind(clientId(h.id) || newId(), c.d, c.t, c.key, c.name, c.note);
    return (await writeAndState(ctx, [q])).state;
  },
  async updateHealth(ctx, h) {
    const c = cleanHealth(h);
    const q = ctx.env.DB.prepare('UPDATE health SET d = ?, t = ?, hkey = ?, name = ?, note = ? WHERE id = ?').bind(c.d, c.t, c.key, c.name, c.note, String(h.id));
    const r = await writeAndState(ctx, [q]);
    if (!changed(r.writes[0])) fail('Záznam sa nenašiel (možno ho medzitým niekto zmazal).');
    return r.state;
  },
  async deleteHealth(ctx, id) {
    return (await writeAndState(ctx, [ctx.env.DB.prepare('DELETE FROM health WHERE id = ?').bind(String(id))])).state;
  },

  // ---- backup / restore
  /** Kept for old cached frontends: there is no server side backup, the app downloads backups as a file. */
  async backupStatus() { return { ok: true, last: '', count: 0 }; },
  async backupRun() { return { ok: true, last: '', count: 0 }; },

  /** arg = { confirm: true, state } - REPLACES all data with the content of a downloaded backup (getState JSON). */
  async restoreState(ctx, arg) {
    if (!arg || arg.confirm !== true || !arg.state || typeof arg.state !== 'object') fail('Neplatná záloha.');
    const { writes, counts, skipped } = prepareRestore(ctx.env, arg.state);
    await ctx.env.DB.batch(writes);
    const state = await readState(ctx);
    state.restore = { counts, skipped };
    return state;
  },
};

// ---------------------------------------------------------------- restore

const CHUNK = 150; // rows per statement (one JSON parameter per statement)

function prepareRestore(env, st) {
  const arr = v => (Array.isArray(v) ? v : []);
  let skipped = 0;
  const keep = (ok) => { if (!ok) skipped++; return ok; };
  const seen = new Set();
  const uniq = (id) => { if (!id || seen.has(id)) return false; seen.add(id); return true; };
  const DB = env.DB;

  // supplements first, entries refer to their keys
  const sups = [];
  arr(st.sups).forEach(s => {
    const k = String((s && s.k) || '').trim(), n = cleanText(s && s.n, 30);
    if (keep(/^[a-z0-9]{1,16}$/.test(k) && !!n && !sups.some(x => x.k === k))) {
      sups.push({ k, n, i: /^[a-z0-9_]{2,24}$/.test(String(s.i)) ? String(s.i) : 'pill', a: s.a === false || s.a === 0 ? 0 : 1 });
    }
  });
  const supKeys = new Set(sups.map(s => s.k));

  const entries = [];
  arr(st.entries).forEach(e => {
    const id = restoreId(e && e.id);
    const type = e && e.type;
    if (!keep(uniq(id) && (type === 'k' || type === 's' || type === 'o') && TIME_RE.test(String(e.t)))) return;
    const ml = numOrNull(e.ml);
    entries.push({ id, t: String(e.t), type, ml, who: cleanText(e.who, 40), note: cleanText(e.note, 200),
      sup: JSON.stringify(arr(e.sup).filter((k, i, a) => supKeys.has(k) && a.indexOf(k) === i)),
      edited_by: cleanText(e.editedBy, 40), edited_at: TIME_RE.test(String(e.editedAt || '')) ? String(e.editedAt) : '' });
  });

  const g = (st.growth && typeof st.growth === 'object') ? st.growth : {};
  const growth = [];
  arr(g.rows).forEach(r => {
    const id = restoreId(r && r.id);
    if (!keep(uniq(id) && DATE_RE.test(String(r.d)))) return;
    growth.push({ id, d: String(r.d), w: numOrNull(r.w), l: numOrNull(r.l), note: cleanText(r.note, 200) });
  });
  const gs = g.settings || {};
  const settings = { name: cleanText(gs.name, 40), birth: DATE_RE.test(String(gs.birth || '')) ? String(gs.birth) : '', bw: numOrNull(gs.bw), bl: numOrNull(gs.bl) };

  const ms = [];
  arr(st.ms).forEach(m => {
    const id = restoreId(m && m.id), title = cleanText(m && m.title, 60);
    if (!keep(uniq(id) && DATE_RE.test(String(m.d)) && !!title)) return;
    ms.push({ id, d: String(m.d), icon: msIconOk(m.icon) ? String(m.icon) : 'star', title, note: cleanText(m.note, 200) });
  });

  const foods = [];
  arr(st.foods).forEach(f => {
    const id = restoreId(f && f.id), name = cleanText(f && f.name, 40);
    if (!keep(uniq(id) && DATE_RE.test(String(f.d)) && !!name)) return;
    foods.push({ id, d: String(f.d), name, r: FOOD_REACT.includes(f.r) ? f.r : 'ok', note: cleanText(f.note, 200), who: cleanText(f.who, 40), t: HHMM_RE.test(String(f.t || '')) ? String(f.t) : '' });
  });

  const teeth = [];
  arr(st.teeth).forEach(t => {
    if (!keep(!!t && TOOTH_RE.test(String(t.code)) && DATE_RE.test(String(t.d)) && !teeth.some(x => x.code === String(t.code)))) return;
    teeth.push({ code: String(t.code), d: String(t.d), note: cleanText(t.note, 200) });
  });

  const health = [];
  arr(st.health).forEach(h => {
    const id = restoreId(h && h.id), key = String((h && h.key) || '');
    if (!keep(uniq(id) && DATE_RE.test(String(h.d)) && HEALTH_KEY_RE.test(key))) return;
    health.push({ id, d: String(h.d), t: HEALTH_TYPES.includes(h.t) ? h.t : 'o', hkey: key, name: cleanText(h.name, 60), note: cleanText(h.note, 200) });
  });

  const writes = ['entries', 'growth', 'milestones', 'sups', 'foods', 'teeth', 'health'].map(t => DB.prepare(`DELETE FROM ${t}`));
  const bulk = (sql, rows) => { for (let i = 0; i < rows.length; i += CHUNK) writes.push(DB.prepare(sql).bind(JSON.stringify(rows.slice(i, i + CHUNK)))); };
  const J = f => `json_extract(value, '$.${f}')`;
  bulk(`INSERT INTO sups (k, ord, n, i, a) SELECT ${J('k')}, CAST(key AS INTEGER) + 1, ${J('n')}, ${J('i')}, ${J('a')} FROM json_each(?)`, sups.map(s => s)); // 'key' of json_each = array index
  bulk(`INSERT INTO entries (id, t, type, ml, who, note, sup, edited_by, edited_at) SELECT ${J('id')}, ${J('t')}, ${J('type')}, ${J('ml')}, ${J('who')}, ${J('note')}, ${J('sup')}, ${J('edited_by')}, ${J('edited_at')} FROM json_each(?)`, entries);
  bulk(`INSERT INTO growth (id, d, w, l, note) SELECT ${J('id')}, ${J('d')}, ${J('w')}, ${J('l')}, ${J('note')} FROM json_each(?)`, growth);
  bulk(`INSERT INTO milestones (id, d, icon, title, note) SELECT ${J('id')}, ${J('d')}, ${J('icon')}, ${J('title')}, ${J('note')} FROM json_each(?)`, ms);
  bulk(`INSERT INTO foods (id, d, name, r, note, who, t) SELECT ${J('id')}, ${J('d')}, ${J('name')}, ${J('r')}, ${J('note')}, ${J('who')}, ${J('t')} FROM json_each(?)`, foods);
  bulk(`INSERT INTO teeth (code, d, note) SELECT ${J('code')}, ${J('d')}, ${J('note')} FROM json_each(?)`, teeth);
  bulk(`INSERT INTO health (id, d, t, hkey, name, note) SELECT ${J('id')}, ${J('d')}, ${J('t')}, ${J('hkey')}, ${J('name')}, ${J('note')} FROM json_each(?)`, health);
  writes.push(DB.prepare('UPDATE settings SET name = ?, birth = ?, bw = ?, bl = ? WHERE id = 1').bind(settings.name, settings.birth, settings.bw, settings.bl));
  if (!sups.length) writes.push(DB.prepare(SCHEMA[7]));
  return { writes, skipped, counts: { entries: entries.length, growth: growth.length, ms: ms.length, sups: sups.length, foods: foods.length, teeth: teeth.length, health: health.length } };
}

// ---------------------------------------------------------------- auth (Google ID token -> signed session token)

const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlStr = s => b64url(new TextEncoder().encode(s));
const unb64urlStr = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

async function hmac(env, payload) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
}

function safeEq(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const authError = msg => new ApiError(msg, 'auth');

function allowed(env, email) {
  const mail = String(email || '').trim().toLowerCase();
  const list = String(env.ALLOWED_EMAILS || '').split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
  return !!mail && list.includes(mail);
}

async function login(env, idToken) {
  if (!idToken || typeof idToken !== 'string' || idToken.length > 4000) throw authError('Prihlásenie zlyhalo.');
  if (!env.SESSION_SECRET || !env.GOOGLE_CLIENT_ID) throw new ApiError('Server nie je nastavený (chýba SESSION_SECRET alebo GOOGLE_CLIENT_ID).');
  const res = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken));
  if (res.status !== 200) throw authError('Google neoverilo prihlásenie. Skús to znova.');
  const t = await res.json();
  const issOk = t.iss === 'accounts.google.com' || t.iss === 'https://accounts.google.com';
  if (t.aud !== env.GOOGLE_CLIENT_ID || !issOk || Number(t.exp) * 1000 <= Date.now() || String(t.email_verified) !== 'true') throw authError('Prihlásenie sa nepodarilo overiť.');
  if (!allowed(env, t.email)) throw authError(`Tento účet (${t.email}) nemá prístup.`);
  const exp = Date.now() + SESSION_DAYS * 86400000;
  const name = String(t.given_name || t.name || '');
  const payload = b64urlStr(JSON.stringify({ e: String(t.email).toLowerCase(), n: name.slice(0, 40), x: exp }));
  return { token: payload + '.' + await hmac(env, payload), email: String(t.email).toLowerCase(), name, exp,
    picture: /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(String(t.picture || '')) ? String(t.picture) : '' };
}

async function verifySession(env, token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || !env.SESSION_SECRET) throw authError('Prihlás sa.');
  if (!safeEq(parts[1], await hmac(env, parts[0]))) throw authError('Neplatné prihlásenie.');
  let p;
  try { p = JSON.parse(unb64urlStr(parts[0])); } catch { throw authError('Neplatné prihlásenie.'); }
  if (!p || !p.x || Number(p.x) < Date.now()) throw authError('Prihlásenie vypršalo, prihlás sa znova.');
  if (!allowed(env, p.e)) throw authError('Tento účet nemá prístup.');
  return { email: String(p.e), name: String(p.n || '') };
}

// ---------------------------------------------------------------- HTTP

function cors(env) {
  return { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' };
}
const reply = (env, obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store', ...cors(env) } });

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
    if (request.method === 'GET') return reply(env, { ok: true, app: 'julkine-statistiky', backend: 'cloudflare' });
    if (request.method !== 'POST') return reply(env, { ok: false, code: 'error', error: 'Nepodporovaná metóda.' }, 405);

    const t0 = Date.now();
    const cold = !booted;
    booted = true;
    try {
      const len = Number(request.headers.get('content-length') || 0);
      if (len > MAX_BODY) throw new ApiError('Požiadavka je príliš veľká.');
      const text = await request.text();
      if (text.length > MAX_BODY) throw new ApiError('Požiadavka je príliš veľká.');
      let req;
      try { req = JSON.parse(text || '{}'); } catch { throw new ApiError('Neplatná požiadavka.'); }

      if (req.fn === 'login') return reply(env, { ok: true, data: await login(env, req.idToken), ms: Date.now() - t0, cold });

      const user = await verifySession(env, req.token);
      if (typeof req.fn !== 'string' || !Object.prototype.hasOwnProperty.call(FUNCS, req.fn)) throw new ApiError('Neznáma funkcia.');
      await ensureSchema(env);
      const data = await FUNCS[req.fn]({ env, me: user.email }, req.arg === null ? undefined : req.arg);
      return reply(env, { ok: true, data, ms: Date.now() - t0, cold });
    } catch (err) {
      const known = err instanceof ApiError;
      if (!known) console.error('worker error', err && err.stack || err);
      return reply(env, { ok: false, code: known ? err.code : 'error', error: known ? err.message : 'Chyba servera.' });
    }
  },
};
