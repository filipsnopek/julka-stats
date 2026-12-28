import { $ } from './util.js';

/** Meranie rýchlosti volaní servera: celkový čas, čas práce servera a zvyšok (sieť + štart Apps Scriptu). */
interface PerfRow { fn: string; total: number; srv: number | null; cold: boolean; t: number }
const KEY = 'jk_perf';
const MAX = 80;
let rows: PerfRow[] = [];
try { rows = (JSON.parse(localStorage.getItem(KEY) || '[]') as PerfRow[]).filter(r => r && typeof r.total === 'number'); } catch { rows = []; }

export function perfAdd(fn: string, total: number, srv: number | undefined, cold: boolean | undefined): void {
  rows.push({ fn, total: Math.round(total), srv: typeof srv === 'number' ? srv : null, cold: !!cold, t: Date.now() });
  if (rows.length > MAX) rows = rows.slice(-MAX);
  try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch { /* nič */ }
}
export function perfClear(): void { rows = []; try { localStorage.removeItem(KEY); } catch { /* nič */ } }

const avg = (a: number[]): number => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const median = (a: number[]): number => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const sec = (ms: number): string => (ms / 1000).toFixed(1).replace('.', ',') + ' s';

interface Agg { fn: string; n: number; total: number; srv: number | null; rest: number | null; max: number; cold: number }
function aggregate(): Agg[] {
  const by = new Map<string, PerfRow[]>();
  for (const r of rows) { const l = by.get(r.fn); if (l) l.push(r); else by.set(r.fn, [r]); }
  return [...by.entries()].map(([fn, l]) => {
    const sv = l.filter(r => r.srv !== null);
    return { fn, n: l.length, total: avg(l.map(r => r.total)), srv: sv.length ? avg(sv.map(r => r.srv as number)) : null,
      rest: sv.length ? avg(sv.map(r => r.total - (r.srv as number))) : null, max: Math.max(...l.map(r => r.total)), cold: l.filter(r => r.cold).length };
  }).sort((a, b) => b.n - a.n);
}

/** Text na skopírovanie (pre ladenie). */
export function perfText(): string {
  const a = aggregate();
  return 'volanie | počet | priemer celkom | server | sieť+štart | max | po pauze\n' + a.map(x =>
    [x.fn, x.n, Math.round(x.total) + ' ms', x.srv === null ? '–' : Math.round(x.srv) + ' ms', x.rest === null ? '–' : Math.round(x.rest) + ' ms', x.max + ' ms', x.cold].join(' | ')).join('\n');
}

export function paintPerf(): void {
  const el = $('perfBox');
  if (!rows.length) { el.innerHTML = '<p class="sub" style="margin:0">Zatiaľ nič nezmerané. Používaj appku a vráť sa sem.</p>'; return; }
  const a = aggregate();
  const med = median(rows.map(r => r.total));
  const cold = rows.filter(r => r.cold).length;
  const hasSrv = rows.some(r => r.srv !== null);
  el.innerHTML = `<p class="sub" style="margin:0 0 8px">Posledných ${rows.length} volaní: typicky <b>${sec(med)}</b>, najdlhšie ${sec(Math.max(...rows.map(r => r.total)))}`
    + (hasSrv ? `, po dlhšej pauze (10 min+) ${cold}×.` : '. Server zatiaľ nehlási svoj čas (nasaď nový Code.gs a Api.gs).') + '</p>'
    + '<div class="perft"><div class="perfh"><span>Volanie</span><span>Počet</span><span>Celkom</span><span>Server</span><span>Sieť + štart</span></div>'
    + a.map(x => `<div><span>${x.fn === 'getState' ? 'načítanie' : x.fn}</span><span>${x.n}</span><span>${sec(x.total)}</span><span>${x.srv === null ? '–' : sec(x.srv)}</span><span>${x.rest === null ? '–' : sec(x.rest)}</span></div>`).join('') + '</div>'
    + '<p class="sub" style="margin:8px 0 0"><b>Server</b> = ako dlho pracoval skript (čítanie tabuľky). <b>Sieť + štart</b> = cesta k Googlu a prebudenie skriptu (Apps Script má stálu réžiu okolo 1 – 1,5 s). Ak je veľké Server, pomáha cache, ak Sieť + štart, je to Google.</p>';
}
