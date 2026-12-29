// Local test of worker.js: D1 is simulated with node:sqlite, Google tokeninfo with a stub.
// Run: node worker/test.mjs
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import worker from './worker.js';

class Stmt {
  constructor(db, sql, params = []) { this.db = db; this.sql = sql; this.params = params; }
  bind(...p) { return new Stmt(this.db, this.sql, p.map(v => (v === undefined ? null : v))); }
  exec() {
    const st = this.db.prepare(this.sql);
    if (/^\s*(SELECT|WITH)/i.test(this.sql)) return { results: st.all(...this.params), success: true, meta: { changes: 0 } };
    const r = st.run(...this.params);
    return { results: [], success: true, meta: { changes: Number(r.changes) } };
  }
  async all() { return this.exec(); }
  async first() { return this.exec().results[0] || null; }
  async run() { return this.exec(); }
}
function makeDB() {
  const db = new DatabaseSync(':memory:');
  return {
    prepare: sql => new Stmt(db, sql),
    async batch(stmts) {
      db.exec('BEGIN');
      try { const out = stmts.map(s => s.exec()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

const env = { DB: makeDB(), GOOGLE_CLIENT_ID: 'cid.apps.googleusercontent.com', ALLOWED_EMAILS: 'Papa@gmail.com, mama@gmail.com', SESSION_SECRET: 'x'.repeat(48), ALLOWED_ORIGIN: 'https://filipsnopek.github.io' };

let tokenInfo = { aud: env.GOOGLE_CLIENT_ID, iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 3600), email: 'papa@gmail.com', email_verified: 'true', given_name: 'Filip', picture: 'https://lh3.googleusercontent.com/a/x' };
globalThis.fetch = async (url) => new Response(JSON.stringify(tokenInfo), { status: url.includes('id_token=bad') ? 400 : 200 });

const post = async (body) => {
  const r = await worker.fetch(new Request('https://x/', { method: 'POST', body: JSON.stringify(body) }), env);
  return r.json();
};
let token;
const api = async (fn, arg) => { const j = await post({ fn, arg, token }); if (!j.ok) throw Object.assign(new Error(j.error), { code: j.code }); return j.data; };
const rejects = async (p, re) => { try { await p; } catch (e) { assert.match(e.message, re); return; } assert.fail('expected an error ' + re); };

// ---- auth
let r = await post({ fn: 'login', idToken: 'bad' }); assert.equal(r.ok, false); assert.equal(r.code, 'auth');
tokenInfo.aud = 'other'; r = await post({ fn: 'login', idToken: 'ok' }); assert.equal(r.ok, false); tokenInfo.aud = env.GOOGLE_CLIENT_ID;
tokenInfo.email = 'cudzi@gmail.com'; r = await post({ fn: 'login', idToken: 'ok' }); assert.match(r.error, /nemá prístup/); tokenInfo.email = 'papa@gmail.com';
tokenInfo.exp = '1'; r = await post({ fn: 'login', idToken: 'ok' }); assert.equal(r.ok, false); tokenInfo.exp = String(Math.floor(Date.now() / 1000) + 3600);
r = await post({ fn: 'login', idToken: 'ok' }); assert.equal(r.ok, true); token = r.data.token;
assert.equal(r.data.email, 'papa@gmail.com'); assert.equal(r.data.name, 'Filip'); assert.ok(r.data.exp > Date.now()); assert.match(r.data.picture, /googleusercontent/);
assert.equal(typeof r.cold, 'boolean');
r = await post({ fn: 'getState', token: token + 'x' }); assert.equal(r.code, 'auth');
r = await post({ fn: 'getState', token: 'abc' }); assert.equal(r.code, 'auth');
r = await post({ fn: 'getState' }); assert.equal(r.code, 'auth');
r = await post({ fn: 'dropAll', token }); assert.match(r.error, /Neznáma/);
r = await post({ fn: 'constructor', token }); assert.match(r.error, /Neznáma/);
const get = await worker.fetch(new Request('https://x/'), env); assert.equal((await get.json()).backend, 'cloudflare');
const opt = await worker.fetch(new Request('https://x/', { method: 'OPTIONS' }), env); assert.equal(opt.status, 204); assert.equal(opt.headers.get('access-control-allow-origin'), 'https://filipsnopek.github.io');
// expired / disallowed session
const tamperedPayload = Buffer.from(JSON.stringify({ e: 'cudzi@gmail.com', n: '', x: Date.now() + 1e9 })).toString('base64url');
r = await post({ fn: 'getState', token: tamperedPayload + '.' + token.split('.')[1] }); assert.equal(r.code, 'auth');

// ---- initial state (schema created automatically, default supplements)
let s = await api('getState');
assert.deepEqual(s.entries, []); assert.equal(s.me, 'papa@gmail.com');
assert.deepEqual(s.sups.map(x => x.k), ['d', 'p', 's']); assert.deepEqual(s.growth.settings, { name: '', birth: '', bw: null, bl: null });

// ---- entries
s = await api('addEntry', { id: 'abc123', t: '2026-12-29 07:30', type: 'k', ml: 90, who: ' Filip ', note: 'test', sup: ['d', 'zzz', 'd'] });
assert.equal(s.entries.length, 1); assert.deepEqual(s.entries[0], { id: 'abc123', t: '2026-12-29 07:30', type: 'k', ml: 90, who: 'Filip', note: 'test', sup: ['d'], editedBy: '', editedAt: '' });
s = await api('addEntry', { id: 'abc123', t: '2026-12-29 08:00', type: 'k', ml: 50 }); assert.equal(s.entries.length, 1, 'idempotent');
s = await api('addEntry', { t: '2026-12-29 09:00', type: 's', who: 'Mama' }); assert.equal(s.entries[1].ml, null); assert.equal(s.entries[1].id.length, 10);
s = await api('addEntry', { t: '2026-12-29 10:00', type: 'o', sup: ['p', 's'] }); assert.deepEqual(s.entries[2].sup, ['p', 's']);
await rejects(api('addEntry', { t: '2026-12-29 10:00', type: 'o', sup: [] }), /aspoň jeden doplnok/);
await rejects(api('addEntry', { t: '2026-12-29 10:00', type: 'k', ml: 900 }), /1 – 500/);
await rejects(api('addEntry', { t: 'zle', type: 'k', ml: 90 }), /Neplatný čas/);
await rejects(api('addEntry', { t: '2026-12-29 10:00', type: 'x' }), /Neplatný typ/);
s = await api('updateEntry', { id: 'abc123', t: '2026-12-29 07:45', type: 'k', ml: 100, who: 'Mama', note: 'nova', sup: [] });
assert.equal(s.entries[0].ml, 100); assert.equal(s.entries[0].who, 'Filip', 'author stays'); assert.equal(s.entries[0].editedBy, 'Mama'); assert.match(s.entries[0].editedAt, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
await rejects(api('updateEntry', { id: 'nope', t: '2026-12-29 07:45', type: 'k', ml: 100 }), /nenašiel/);
s = await api('deleteEntry', s.entries[1].id); assert.equal(s.entries.length, 2);
s = await api('deleteEntry', 'nope'); assert.equal(s.entries.length, 2);
assert.equal(s.entries[0].id, 'abc123', 'insertion order kept');

// ---- growth + settings
s = await api('addGrowth', { id: 'gr0001', d: '2026-12-01', w: 5000.4, l: 58.26, note: 'x' }); assert.deepEqual(s.growth.rows[0], { id: 'gr0001', d: '2026-12-01', w: 5000, l: 58.3, note: 'x' });
await rejects(api('addGrowth', { d: '2026-12-01' }), /hmotnosť alebo dĺžku/); await rejects(api('addGrowth', { d: '2026-12-01', w: 100 }), /500/);
s = await api('updateGrowth', { id: 'gr0001', d: '2026-12-02', w: 5100, l: null }); assert.equal(s.growth.rows[0].l, null);
await rejects(api('updateGrowth', { id: 'zzz', d: '2026-12-02', w: 5100 }), /nenašlo/);
s = await api('deleteGrowth', 'gr0001'); assert.equal(s.growth.rows.length, 0);
s = await api('updateSettings', { name: 'Julia', birth: '2026-11-02', bw: 2900, bl: 47 }); assert.deepEqual(s.growth.settings, { name: 'Julia', birth: '2026-11-02', bw: 2900, bl: 47 });
await rejects(api('updateSettings', { name: 'x', birth: '2.11.2026' }), /dátum narodenia/); await rejects(api('updateSettings', { name: 'x', bw: 10 }), /medzi 500 a 8000/);
s = await api('updateSettings', { name: 'Julia', birth: '2026-11-02', bw: '', bl: null }); assert.equal(s.growth.settings.bw, null);

// ---- milestones
s = await api('addMilestone', { id: 'ms0001', d: '2026-12-10', icon: 'g_usmev', title: 'Prvy usmev', note: '' }); assert.equal(s.ms[0].icon, 'g_usmev');
s = await api('updateMilestone', { id: 'ms0001', d: '2026-12-11', icon: 'nezname!', title: 'Usmev' }); assert.equal(s.ms[0].icon, 'star');
await rejects(api('addMilestone', { d: '2026-12-10', title: '' }), /názov/); await rejects(api('updateMilestone', { id: 'q', d: '2026-12-10', title: 'a' }), /nenašiel/);
s = await api('deleteMilestone', 'ms0001'); assert.equal(s.ms.length, 0);

// ---- supplements
s = await api('addSup', { name: 'Železo, kvapky', icon: 'drop' }); assert.equal(s.sups.length, 4); assert.deepEqual(s.sups[3], { k: 'zelezokvap', n: 'Železo kvapky', i: 'drop', a: true });
s = await api('addSup', { name: 'zelezo kvapky' }); assert.equal(s.sups.length, 4, 'same name does not duplicate');
s = await api('removeSup', 'p'); assert.equal(s.sups.find(x => x.k === 'p').a, false);
s = await api('addSup', { name: 'Probiotika' }); assert.equal(s.sups.find(x => x.k === 'p').a, true, 'hidden is re-enabled');
s = await api('orderSups', ['s', 'd', 'p', 'zelezokvap']); assert.deepEqual(s.sups.map(x => x.k), ['s', 'd', 'p', 'zelezokvap']);
s = await api('removeSup', 'd'); s = await api('orderSups', ['zelezokvap', 'p', 's']); assert.deepEqual(s.sups.map(x => x.k), ['zelezokvap', 'd', 'p', 's'], 'hidden keeps its place');
await rejects(api('orderSups', ['s']), /nesedí/); await rejects(api('orderSups', 'x'), /Neplatné/);
await rejects(api('addSup', { name: ' ' }), /názov/);
s = await api('addSup', { name: 'Železo kvapky' }); assert.equal(s.sups.length, 4);
for (let i = 0; i < 11; i++) s = await api('addSup', { name: 'Lieky ' + i });
await rejects(api('addSup', { name: 'Navyše' }), /najviac 14/);

// ---- foods, teeth, health
s = await api('addFood', { id: 'fd0001', d: '2026-12-20', name: 'Mrkva', r: 'rash', note: 'a', who: 'Mama', t: '12:30' }); assert.deepEqual(s.foods[0], { id: 'fd0001', d: '2026-12-20', name: 'Mrkva', r: 'rash', note: 'a', who: 'Mama', t: '12:30' });
s = await api('updateFood', { id: 'fd0001', d: '2026-12-21', name: 'Mrkva', r: 'zle', note: '', t: '25:00' }); assert.equal(s.foods[0].r, 'ok'); assert.equal(s.foods[0].t, ''); assert.equal(s.foods[0].who, 'Mama');
await rejects(api('addFood', { d: '2026-12-20', name: '' }), /potraviny/); s = await api('deleteFood', 'fd0001'); assert.equal(s.foods.length, 0);
s = await api('setTooth', { code: '71', d: '2026-12-01', note: 'a' }); s = await api('setTooth', { code: '71', d: '2026-12-05', note: 'b' }); assert.equal(s.teeth.length, 1); assert.equal(s.teeth[0].d, '2026-12-05');
await rejects(api('setTooth', { code: '99', d: '2026-12-05' }), /Neplatný zub/); s = await api('clearTooth', '71'); assert.equal(s.teeth.length, 0);
s = await api('addHealth', { id: 'hl0001', d: '2026-12-02', t: 'v', key: 'hexa1', name: '', note: '' }); assert.equal(s.health[0].key, 'hexa1');
s = await api('updateHealth', { id: 'hl0001', d: '2026-12-03', t: 'q', key: 'hexa1', name: 'x' }); assert.equal(s.health[0].t, 'o');
await rejects(api('addHealth', { d: '2026-12-02', key: 'ZLE KEY' }), /kľúč/); await rejects(api('addHealth', { d: '2026-12-02' }), /názov/);
s = await api('deleteHealth', 'hl0001'); assert.equal(s.health.length, 0);

// ---- backup / restore (round trip with a state like the one from the old backend)
const old = {
  entries: [
    { id: 'h0001', t: '2026-11-03 06:10', type: 'k', ml: 60, who: 'Excel', note: '', sup: [], editedBy: '', editedAt: '' },
    { id: 'h0002', t: '2026-11-03 09:00', type: 's', ml: null, who: 'Mama', note: 'ok', sup: [], editedBy: 'Filip', editedAt: '2026-11-03 10:00' },
    { id: 'abcdef1234', t: '2026-11-03 12:00', type: 'k', ml: 80, who: 'Filip', note: '', sup: ['d', 'neexistuje'], editedBy: '', editedAt: '' },
    { id: 'bad', t: 'zly cas', type: 'k', ml: 10 }, { id: 'h0001', t: '2026-11-03 06:10', type: 'k', ml: 60 },
  ],
  growth: { settings: { name: 'Julia', birth: '2026-11-02', bw: 2900, bl: 47 }, rows: [{ id: 'g0001', d: '2026-11-02', w: 2900, l: 47, note: 'pôrod' }] },
  ms: [{ id: 'm1', d: '2026-11-10', icon: 'star', title: 'Doma', note: '' }], sups: [{ k: 'd', n: 'Vitamín D', i: 'sun', a: true }, { k: 'x1', n: 'Iné', i: 'pill', a: false }],
  foods: [{ id: 'f1', d: '2026-12-20', name: 'Jablko', r: 'ok', note: '', who: '', t: '' }], teeth: [{ code: '51', d: '2026-12-01', note: '' }],
  health: [{ id: 'z1', d: '2026-12-02', t: 'v', key: 'hexa1', name: 'Hexa', note: '' }], me: 'old@x',
};
await rejects(api('restoreState', { state: old }), /Neplatná záloha/);
s = await api('restoreState', { confirm: true, state: old });
assert.deepEqual(s.restore.counts, { entries: 3, growth: 1, ms: 1, sups: 2, foods: 1, teeth: 1, health: 1 }); assert.equal(s.restore.skipped, 2);
assert.deepEqual(s.entries.map(e => e.id), ['h0001', 'h0002', 'abcdef1234']); assert.deepEqual(s.entries[2].sup, ['d']); assert.equal(s.entries[1].editedBy, 'Filip');
assert.deepEqual(s.sups, [{ k: 'd', n: 'Vitamín D', i: 'sun', a: true }, { k: 'x1', n: 'Iné', i: 'pill', a: false }]); assert.equal(s.growth.settings.name, 'Julia'); assert.equal(s.me, 'papa@gmail.com');
const back = await api('getState'); delete back.me; delete back.restore;
const again = await api('restoreState', { confirm: true, state: back }); delete again.restore; delete again.me;
assert.deepEqual(again, back, 'restoring our own backup gives an identical state');
// large restore (chunking): 1000 entries
const big = { ...old, entries: Array.from({ length: 1000 }, (_, i) => ({ id: 'e' + i, t: '2026-10-01 00:00', type: 'k', ml: 1 + (i % 200), who: 'a', note: '', sup: [] })) };
s = await api('restoreState', { confirm: true, state: big }); assert.equal(s.entries.length, 1000); assert.equal(s.entries[999].id, 'e999');
// empty restore keeps default supplements
s = await api('restoreState', { confirm: true, state: {} }); assert.equal(s.entries.length, 0); assert.deepEqual(s.sups.map(x => x.k), ['d', 'p', 's']);

// ---- timing field
const t = await post({ fn: 'getState', token }); assert.equal(typeof t.ms, 'number'); assert.equal(t.cold, false);
console.log('worker.js: all tests passed');
