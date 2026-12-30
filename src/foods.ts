import { syncDates } from './datefield.js';
import { shortDate } from './growth.js';
import { ic } from './icons.js';
import { render } from './render.js';
import { stage, slotName, TSLOTS } from './stage.js';
import { S } from './state.js';
import { applyState, mutate, refresh } from './sync.js';
import { toast } from './toast.js';
import type { Entry, Food, FoodInput, FoodReact } from './types.js';
import { $, cleanTxt, esc, nowTime, todayKey, uid } from './util.js';

const REACT: Record<FoodReact, { n: string; cls: string }> = {
  ok: { n: 'V poriadku', cls: 'ok' }, no: { n: 'Nechutilo', cls: '' },
  tummy: { n: 'Bruško', cls: 'warn' }, rash: { n: 'Vyrážka', cls: 'warn' },
};
/** Katalóg bežných príkrmov pre našepkávanie pri písaní. */
const CAT = ['Mrkva', 'Tekvica', 'Tekvica hokkaido', 'Zemiak', 'Batát', 'Cuketa', 'Brokolica', 'Karfiol', 'Hrášok', 'Fazuľka zelená', 'Cvikla', 'Paštrnák', 'Petržlen', 'Zeler', 'Špenát', 'Kaleráb', 'Kukurica', 'Paradajka', 'Uhorka', 'Paprika', 'Šošovica', 'Cícer', 'Fazuľa',
  'Jablko', 'Hruška', 'Banán', 'Broskyňa', 'Marhuľa', 'Slivka', 'Melón', 'Čučoriedky', 'Maliny', 'Jahody', 'Hrozno', 'Kivi', 'Mango', 'Avokádo', 'Pomaranč', 'Mandarínka', 'Ananás', 'Čerešne', 'Višne',
  'Ryža', 'Ovsené vločky', 'Krupica', 'Pohánka', 'Kuskus', 'Jačmenná kaša', 'Kukuričná kaša', 'Cestoviny', 'Chlieb', 'Pečivo', 'Pšeničná kaša', 'Špaldová kaša', 'Proso',
  'Kuracie mäso', 'Morčacie mäso', 'Králičie mäso', 'Hovädzie mäso', 'Bravčové mäso', 'Teľacie mäso', 'Pečeň', 'Losos', 'Treska', 'Pstruh', 'Vajce', 'Žĺtok',
  'Zemiaková kaša', 'Mrkvová kaša', 'Mrkvové pyré', 'Jablkové pyré', 'Banánové pyré', 'Zeleninové pyré', 'Ovocné pyré', 'Zeleninový vývar', 'Mäsový vývar', 'Zeleninová polievka', 'Kuracia polievka', 'Šošovicová polievka', 'Pórová polievka', 'Ryžová kaša', 'Krupicová kaša', 'Ovsená kaša', 'Kukuričná kaša', 'Rizoto', 'Bryndza', 'Cottage syr', 'Parené knedlíčky', 'Halušky', 'Lokše', 'Palacinky', 'Žemľa', 'Rožok', 'Piškóty', 'Sucháre', 'Mleté mäso', 'Mäsové guľky', 'Pečeň', 'Jogurt', 'Tvaroh', 'Syr', 'Maslo', 'Kefír', 'Olivový olej', 'Arašidové maslo', 'Tahini', 'Mandle', 'Orechy', 'Patizón', 'Topinambur', 'Artičoka', 'Jarná cibuľka', 'Hlíva', 'Olivy', 'Bylinky', 'Kôpor', 'Petržlenová vňať', 'Tekvicové semienka', 'Slnečnicové semienka', 'Kaki', 'Mučenka', 'Dula', 'Moruše', 'Šípky', 'Aronia', 'Kravské mlieko', 'Kozie mlieko', 'Acidko', 'Cmar', 'Zakysaná smotana', 'Šľahačka', 'Ghee', 'Ricotta', 'Mascarpone', 'Smotanový syr', 'Eidam', 'Parmezán', 'Mozzarella', 'Ovčí syr', 'Parenica', 'Oštiepok', 'Korbáčik', 'Feta', 'Kozí syr', 'Biely jogurt', 'Ovocný jogurt', 'Syrová nátierka', 'Tvarohová nátierka', 'Tvarohový krém', 'Mliečna ryža'];
const SUG = ['Mrkva', 'Tekvica', 'Zemiak', 'Jablko', 'Hruška', 'Banán', 'Brokolica', 'Cuketa', 'Batát', 'Ryža', 'Kuracie mäso', 'Karfiol', 'Hrášok', 'Broskyňa', 'Ovsené vločky', 'Jogurt'];
const norm = (v: string): string => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
/** Ikona potraviny podľa názvu (bez diakritiky a veľkosti písmen). Čo nemá obrázok, dostane lyžičku. */
const FOOD_ICONS: [string, string][] = [ ['koziemlieko', 'kozie mlieko|kozie'], ['slahacka', 'slahacka'], ['kremovysyr', 'smotanovy syr|kremovy syr|cream cheese|mascarpone|syrova natierka|tvarohova natierka|tvarohovy krem|taveny syr'], ['ricotta', 'ricotta'], ['parmezan', 'parmezan|tvrdy syr|grana padano'], ['eidam', 'eidam|edam|gouda'], ['feta', 'feta|balkansky syr|kozi syr'], ['parenica', 'parenica'], ['ostiepok', 'ostiepok'], ['korbacik', 'korbacik|korbacky'], ['ghee', 'ghee|prepustene maslo'], ['acidko', 'acidko|cmar|acidofilne mlieko|zincica'], ['patizon', 'patizon'], ['topinambur', 'topinambur|slnecnicovy hlavovy'], ['olivy', 'olivy|oliva'], ['bylinky', 'bylinky|kopor|petrzlenova vnat|vnat|pazitka|bazalka|petrzlenova nat'], ['tekvicovesemienka', 'tekvicove semienka|tekvicove jadra'], ['slnecnicovesemienka', 'slnecnicove semienka|slnecnicove jadra'], ['kaki', 'kaki|sharon'], ['mucenka', 'mucenka|maracuja'], ['dula', 'dula|dule'], ['morusa', 'morusa|moruse'], ['sipky', 'sipky|sipka|sipkovy lekvar'], ['aronia', 'aronia'], ['visne', 'visne|visna'], ['mandle', 'mandle|mandla'], ['kefir', 'kefir'], ['proso', 'proso|prosova kasa'], ['kasa', 'kasa|kasicka|psenicna kasa|spaldova kasa|ryzova kasa'], ['tahini', 'tahini|sezamova pasta'], ['bryndza', 'bryndza|ovci syr'], ['cottage', 'cottage syr|cottage|zrnity syr|zrnity tvaroh'], ['sezam', 'sezam|sezamove semienka'], ['pletienka', 'pletienka|pecivo|vianocka'], ['kyslakapusta', 'kysla kapusta'], ['chia', 'chia|chia semienka|lanove semienka|lan'],
 ['zeleninovapolievka', 'zeleninova polievka|polievka'], ['kuraciapolievka', 'kuracia polievka'], ['sosovicovapolievka', 'sosovicova polievka'], ['rizoto', 'rizoto'], ['halusky', 'halusky|bryndzove halusky'], ['lokse', 'lokse|loksa'], ['knedlicky', 'parene knedlicky|parene knedliky'], ['zemla', 'zemla|zemle'], ['mrkvovakasa', 'mrkvova kasa|mrkvove pyre'],['jogurt', 'jogurt'], ['tvaroh', 'tvaroh'], ['syr', 'syr'], ['mozzarella', 'mozzarella'], ['maslo', 'maslo'], ['smotana', 'smotana'], ['kravskemlieko', 'kravske mlieko|mlieko'], ['olivovyolej', 'olivovy olej'], ['arasidovemaslo', 'arasidove maslo'], ['mandlovemaslo', 'mandlove maslo'], ['vlasskeorechy', 'vlasske orechy|orechy'], ['hummus', 'hummus'], ['ovocnypudding', 'ovocny puding|puding'], ['lekvar', 'lekvar'], ['ovocnepyre', 'ovocne pyre|pyre'], ['kuracie', 'kuracie maso|kuracie|kura'], ['moracie', 'moracie maso|moracie|morcacie maso|morcacie'], ['hovadzie', 'hovadzie maso|hovadzie'], ['bravcove', 'bravcove maso|bravcove'], ['kralik', 'kralik|kralicie maso'], ['telacie', 'telacie maso|telacie'], ['pecen', 'pecen'], ['losos', 'losos'], ['treska', 'treska'], ['pstruh', 'pstruh'], ['tuniak', 'tuniak'], ['rybiefile', 'rybie file|ryba'], ['vajce', 'vajce|vajicko'], ['zltok', 'zltok'], ['sunka', 'sunka'], ['tofu', 'tofu'], ['mletemaso', 'mlete maso'], ['masovyvyvar', 'masovy vyvar|vyvar'], ['zeleninovyvyvar', 'zeleninovy vyvar'], ['masoveguzky', 'masove gulky|gulky'], ['ryza', 'ryza'], ['ovsenevlocky', 'ovsene vlocky|ovsena kasa|vlocky'], ['krupicovakasa', 'krupicova kasa|krupica'], ['pohanka', 'pohanka'], ['kuskus', 'kuskus'], ['cestoviny', 'cestoviny|testoviny'], ['chlieb', 'chlieb'], ['rozok', 'rozok'], ['suchare', 'suchare|sucharok'], ['piskoty', 'piskoty'], ['palacinka', 'palacinka|palacinky'], ['ryzovechrumky', 'ryzove chrumky'], ['kukuricnakasa', 'kukuricna kasa'], ['jacmennakasa', 'jacmenna kasa'], ['spalda', 'spalda'], ['lievance', 'lievance'], ['knedla', 'knedla|knedlik'], ['zemiakovakasa', 'zemiakova kasa|zemiakove pyre'], ['jablko', 'jablko'], ['hruska', 'hruska'], ['banan', 'banan'], ['broskyna', 'broskyna'], ['marhula', 'marhula'], ['slivka', 'slivka'], ['cucoriedky', 'cucoriedky|cucoriedka'], ['jahody', 'jahody|jahoda'], ['maliny', 'maliny|malina'], ['cresne', 'cresne|ceresne|cresna'], ['hrozno', 'hrozno'], ['melon', 'melon'], ['dyna', 'dyna'], ['mango', 'mango'], ['avokado', 'avokado'], ['pomaranc', 'pomaranc'], ['kivi', 'kivi'], ['ananas', 'ananas'], ['citron', 'citron'], ['figa', 'figa'], ['mrkva', 'mrkva'], ['tekvica', 'tekvica|tekvica hokaido'], ['zemiak', 'zemiak|zemiaky'], ['batat', 'batat'], ['brokolica', 'brokolica'], ['karfiol', 'karfiol'], ['cuketa', 'cuketa'], ['hrasok', 'hrasok|hrach'], ['spenat', 'spenat'], ['paradajka', 'paradajka'], ['uhorka', 'uhorka'], ['kukurica', 'kukurica'], ['paprika', 'paprika'], ['cvikla', 'cvikla'], ['zeler', 'zeler'], ['petrzlen', 'petrzlen'], ['sosovica', 'sosovica'], ['fazula', 'fazula|fazulka'], ['cicer', 'cicer'], ['cibula', 'cibula|cibulka'], ['nektarinka', 'nektarinka'], ['mandarinka', 'mandarinka|mandarinky'], ['grapefruit', 'grapefruit'], ['cerveneribezle', 'cervene ribezle|ribezle'], ['cierneribezle', 'cierne ribezle'], ['egres', 'egres'], ['cernice', 'cernice|ostruziny'], ['brusnice', 'brusnice'], ['susenslivky', 'susene slivky|sliviek'], ['hrozienka', 'hrozienka'], ['datle', 'datle'], ['susenemarhule', 'susene marhule'], ['papaja', 'papaja'], ['kokos', 'kokos'], ['granatovejablko', 'granatove jablko'], ['lici', 'lici'], ['mirabelka', 'mirabelka'], ['pomelo', 'pomelo'], ['rakytnik', 'rakytnik'], ['limetka', 'limetka'], ['kalerab', 'kalerab'], ['kel', 'kel'], ['ruzickovykel', 'ruzickovy kel'], ['bielakapusta', 'biela kapusta|kapusta'], ['cervenakapusta', 'cervena kapusta'], ['salat', 'salat'], ['rukola', 'rukola'], ['mangold', 'mangold'], ['fenikel', 'fenikel'], ['por', 'por'], ['cesnak', 'cesnak'], ['redkovka', 'redkovka|redkev'], ['spargla', 'spargla'], ['baklazan', 'baklazan'], ['sampinony', 'sampinony|sampinon'], ['hrib', 'hrib|huby|hliva|hlivy'], ['zelenafazulka', 'zelena fazulka|fazulka zelena'], ['edamame', 'edamame'], ['pastinak', 'pastinak|pastrnak'], ['articok', 'articok|articoka']];
const FOOD_MAP: [string, string][] = FOOD_ICONS.flatMap(([slug, names]) => names.split('|').map((n): [string, string] => [n, slug])).sort((a, b) => b[0].length - a[0].length);
export function foodIc(name: string): string {
  const n = norm(name);
  const hit = FOOD_MAP.find(([k]) => n === k) || FOOD_MAP.find(([k]) => n.startsWith(k + ' ') || n.endsWith(' ' + k));
  return hit ? 'g_f_' + hit[1] : 'g_ui_lyzicka';
}
const fDlg = (): HTMLDialogElement => $<HTMLDialogElement>('fDlg');


/* ---------- alergény a nové potraviny ---------- */
/** Bežné alergény; potravina sa priradí podľa názvu (bez diakritiky). Je to len orientačné priradenie podľa slov v názve. */
const ALG: { k: string; n: string; ic: string; re: RegExp }[] = [
  { k: 'vajce', n: 'Vajce', ic: 'g_f_vajce', re: /vajc|vajic|zltok|bielok|omelet/ },
  { k: 'arasidy', n: 'Arašidy', ic: 'g_f_arasidovemaslo', re: /arasid/ },
  { k: 'mlieko', n: 'Mliečne výrobky', ic: 'g_f_jogurt', re: /jogurt|tvaroh|\bsyr|mozzarell|^maslo|smotan|kravske mlieko|^mlieko|kefir/ },
  { k: 'lepok', n: 'Lepok (pšenica)', ic: 'g_f_chlieb', re: /chlieb|rozok|cestovin|testovin|suchar|piskot|krupic|kuskus|psenic|spald|jacmen|palacink|lievanc|knedl/ },
  { k: 'ryby', n: 'Ryby', ic: 'g_f_rybiefile', re: /\bryb|losos|treska|pstruh|tuniak|makrel|sardin/ },
  { k: 'orechy', n: 'Orechy', ic: 'g_f_vlasskeorechy', re: /orech|orechy|mandl|lieskov|kesu|pistac/ },
  { k: 'sezam', n: 'Sezam', ic: 'g_f_sezam', re: /sezam|tahini/ },
  { k: 'soja', n: 'Sója', ic: 'g_f_tofu', re: /\bsoj|tofu/ },
];
const algOf = (name: string): string[] => { const n = norm(name); return ALG.filter(a => a.re.test(n)).map(a => a.k); };
const algDate = (d: string): string => `${+d.slice(8, 10)}. ${+d.slice(5, 7)}.`;

/** Karta alergénov a nových potravín v pohľade Príkrmy. */
function algCard(): string {
  const tk = todayKey(), first = new Map<string, Food>();
  [...S.foods].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).forEach(f => { const k = norm(f.name); if (!first.has(k)) first.set(k, f); });
  const week = [...first.values()].filter(f => { const dd = Math.round((+new Date(tk) - +new Date(f.d)) / 864e5); return dd >= 0 && dd < 7; });
  const cells = ALG.map(a => {
    const hit = S.foods.filter(f => algOf(f.name).includes(a.k)).sort((x, y) => (x.d < y.d ? -1 : 1));
    const bad = hit.some(f => f.r === 'tummy' || f.r === 'rash');
    const cls = !hit.length ? '' : bad ? 'warn' : 'ok';
    const sub = !hit.length ? 'ešte nie' : bad ? 'reakcia, spýtaj sa pediatra' : 'od ' + algDate(hit[0].d);
    return `<div class="${cls}">${ic(a.ic)}<span><b>${a.n}</b><small>${sub}</small></span></div>`;
  }).join('');
  return `<h2>Alergény</h2><div class="card"><div class="alg">${cells}</div>
    <p class="sub" style="margin:0 14px 8px;padding-top:4px">Nové potraviny tento týždeň: <b>${week.length}</b>${week.length ? ' (' + week.map(f => esc(f.name)).join(', ') + ')' : ''}.
    </p><p class="fine" style="margin:0 14px 12px">Odporúčanie: nové potraviny zavádzať po jednej s odstupom 2 – 3 dní. O zaradení alergénov sa poraď s pediatrom.</p></div>`;
}

const BAD_N: Record<string, string> = { tummy: 'bruško', rash: 'vyrážka' };
/** „2× bruško, 1× vyrážka“ z reakčných záznamov. */
function reactSummary(list: Food[]): string {
  return (['tummy', 'rash'] as const).map(k => [k, list.filter(f => f.r === k).length] as const).filter(x => x[1]).map(x => `${x[1]}× ${BAD_N[x[0]]}`).join(', ');
}
/** Karta Reakcie: potraviny s bruškom alebo vyrážkou; opakované reakcie sú zvýraznené. */
function reactCard(): string {
  const m = new Map<string, { n: string; l: Food[] }>();
  S.foods.filter(f => f.r === 'tummy' || f.r === 'rash').forEach(f => { const k = norm(f.name), e = m.get(k) || { n: f.name, l: [] }; e.l.push(f); m.set(k, e); });
  if (!m.size) return '';
  const rows = [...m.values()].sort((a, b) => b.l.length - a.l.length || (a.n < b.n ? -1 : 1)).map(e => {
    const rep = e.l.length > 1, last = e.l.map(f => f.d).sort().slice(-1)[0];
    return `<li><div class="row"><span class="ico o" style="background:var(--feed-soft)">${ic(foodIc(e.n))}</span><span class="rmain"><b>${esc(e.n)}</b><small>${reactSummary(e.l)} · naposledy ${shortDate(last)}</small></span>${rep ? '<span class="pill fr warn">Opakuje sa</span>' : ''}</div></li>`;
  }).join('');
  return `<h2>Reakcie</h2><div class="card"><ul class="list">${rows}</ul></div>`;
}
/** Upozornenie v dialógu, keď sa pridáva nový alergén alebo ďalšia nová potravina krátko po predošlej. */
function paintHint(): void {
  const box = $('fHint'), name = $<HTMLInputElement>('fN').value.trim();
  if (!name || S.fedit) { box.hidden = true; return; }
  const key = norm(name), msgs: string[] = [];
  const known = S.foods.some(f => norm(f.name) === key);
  const bad = S.foods.filter(f => norm(f.name) === key && (f.r === 'tummy' || f.r === 'rash'));
  if (bad.length) msgs.push(`⚠ Pri tejto potravine už bola reakcia: ${reactSummary(bad)}.`);
  if (!known) {
    const al = algOf(name);
    al.forEach(k => {
      const a = ALG.find(x => x.k === k)!;
      if (!S.foods.some(f => algOf(f.name).includes(k))) msgs.push(`${a.n} je bežný alergén a zatiaľ ho nemáte vyskúšaný. Zaraď ho po dohode s pediatrom, prvýkrát v malom množstve.`);
    });
    const tk = todayKey(), recent = S.foods.filter(f => { const dd = Math.round((+new Date(tk) - +new Date(f.d)) / 864e5); return dd >= 0 && dd <= 2 && !S.foods.some(g => g !== f && norm(g.name) === norm(f.name) && g.d < f.d); });
    if (recent.length) msgs.push(`Nedávno ste začali s ${esc(recent[recent.length - 1].name)}. Pri nových potravinách sa zvyčajne čaká 2 – 3 dni, aby bolo vidieť reakciu.`);
  }
  box.hidden = !msgs.length; box.innerHTML = msgs.join('<br>');
}

/** Riadky príkrmov z daného dňa: t = čas (prázdny, ak ho záznam nemá). */
export function foodItems(day: string): { t: string; html: string }[] {
  if (stage() === 'baby') return [];
  return S.foods.filter(f => f.d === day).map(f => {
    const r = REACT[f.r] || REACT.ok, meta = [f.t || '', esc(f.who || '')].filter(Boolean).join(' · ');
    return { t: f.t || '', html: `<li><button type="button" class="row${String(f.id).startsWith('tmp') ? ' pending' : ''}" data-editf="${esc(f.id)}"><span class="ico o" style="background:var(--feed-soft)">${ic(foodIc(f.name))}</span>
      <span class="rmain"><b>${esc(f.name)}</b><small>${stage() === 'toddler' ? (slotName(f.t || '') || 'jedlo') : 'príkrm'}${meta ? ' · ' + meta : ''}</small>${f.note ? `<small class="fnote">${esc(f.note)}</small>` : ''}</span><span class="pill fr ${r.cls}">${r.n}</span></button></li>` };
  });
}

/** Zoznam dňa: príkrmy bez času navrchu, ostatné od najnovšieho podľa času. */
export function dayRows(day: string, items: Entry[], rowHtml: (e: Entry) => string): string {
  const fs = foodItems(day);
  const timed = [...fs.filter(f => f.t).map(f => ({ t: f.t, html: f.html })), ...items.map(e => ({ t: e.t.slice(11), html: rowHtml(e) }))];
  timed.sort((a, b) => (a.t < b.t ? 1 : a.t > b.t ? -1 : 0));
  return fs.filter(f => !f.t).map(f => f.html).join('') + timed.map(x => x.html).join('');
}

/** Pohľad Príkrmy v Štatistikách. */
export function statsP(): string {
  const list = [...S.foods].sort((a, b) => (a.d === b.d ? (a.id < b.id ? 1 : -1) : a.d < b.d ? 1 : -1));
  const names = new Set(list.map(f => norm(f.name)));
  const bad = list.filter(f => f.r === 'tummy' || f.r === 'rash').length;
  const FLIM = 10, fAll = !!S.gAll?.f;
  const rows = (fAll ? list : list.slice(0, FLIM)).map(f => {
    const r = REACT[f.r] || REACT.ok;
    return `<li><button type="button" class="row${String(f.id).startsWith('tmp') ? ' pending' : ''}" data-editf="${esc(f.id)}"><span class="ico o" style="background:var(--feed-soft)">${ic(foodIc(f.name))}</span>
      <span class="rmain"><b>${esc(f.name)}</b><small>${shortDate(f.d)}${f.t ? ' · ' + f.t : ''}${f.note ? ' · ' + esc(f.note) : ''}</small></span>
      <span class="pill fr ${r.cls}">${r.n}</span></button></li>`;
  }).join('');
  const td = stage() === 'toddler';
  return `<h2 style="margin-top:12px">${td ? 'Jedlo' : 'Príkrmy'}</h2>
    <button type="button" class="btn primary block" data-addf>＋ Nová potravina</button>
    <div class="grid5" style="margin-top:12px;grid-template-columns:1fr 1fr"><div class="card stat"><small>Vyskúšané</small><b>${names.size}</b><span>${names.size === 1 ? 'potravina' : names.size >= 2 && names.size <= 4 ? 'potraviny' : 'potravín'}</span></div>
    <div class="card stat"><small>S reakciou</small><b>${bad}</b><span>bruško alebo vyrážka</span></div></div>
    ${algCard()}
    ${reactCard()}
    ${list.length ? `<h2>Vyskúšané potraviny</h2><div class="card"><ul class="list">${rows}</ul>${list.length > FLIM ? `<button type="button" class="more" data-gall="f">${fAll ? 'Zobraziť menej' : 'Zobraziť všetky (' + list.length + ')'}</button>` : ''}</div>`
      : (td ? '<p class="sub" style="margin:14px 4px">Zatiaľ nič. Zapíš sem každú novú potravinu a ako ju dieťatko prijalo.</p>' : '<p class="sub" style="margin:14px 4px">Zatiaľ nič. Príkrmy sa zvyčajne začínajú okolo 6. mesiaca. Zapíš sem každú novú potravinu a ako ju dieťatko prijalo.</p>')}`;
}

function paintReact(): void {
  $('fR').innerHTML = (Object.keys(REACT) as FoodReact[]).map(k => `<button type="button" role="radio" aria-checked="${S.fr === k}" data-r="${k}">${REACT[k].n}</button>`).join('');
}
function paintSug(): void {
  const have = new Set(S.foods.map(f => norm(f.name))), q = norm($<HTMLInputElement>('fN').value);
  let list: string[];
  $('fSug').classList.toggle('quick', !q);
  if (!q) {
    // rýchla voľba: najčastejšie zapisované potraviny (pri rovnosti tie z poslednej doby), potom nevyskúšané základné
    const cnt = new Map<string, { n: string; c: number; last: string }>();
    S.foods.forEach(f => { const k = norm(f.name), e = cnt.get(k) || { n: f.name, c: 0, last: '' }; e.c++; if (f.d > e.last) { e.last = f.d; e.n = f.name; } cnt.set(k, e); });
    const top = [...cnt.values()].sort((a, b) => b.c - a.c || (a.last < b.last ? 1 : -1)).map(e => e.n);
    list = [...top, ...SUG.filter(n => !have.has(norm(n)))].slice(0, 14);
  }
  else {
    // našepkávanie: najprv už zapísané potraviny, potom katalóg; začiatok slova pred inou zhodou
    const seen = new Set<string>(), all: string[] = [];
    [...S.foods.map(f => f.name), ...CAT].forEach(n => { const k = norm(n); if (!seen.has(k)) { seen.add(k); all.push(n); } });
    const hit = all.filter(n => norm(n).includes(q) && norm(n) !== q);
    list = [...hit.filter(n => norm(n).startsWith(q)), ...hit.filter(n => !norm(n).startsWith(q))].slice(0, 8);
  }
  $('fSug').innerHTML = list.map(n => `<button type="button" data-n="${esc(n)}">${ic(foodIc(n))}${esc(n)}${q && have.has(norm(n)) ? ' <i class="tried">✓</i>' : ''}</button>`).join('');
  $('fSug').hidden = !list.length;
}

export function openFood(init: Partial<FoodInput>): void {
  S.fedit = init.id || null;
  S.fr = init.r || 'ok';
  $('fTitle').textContent = init.id ? 'Upraviť potravinu' : 'Nová potravina';
  $<HTMLInputElement>('fN').value = init.name || '';
  $<HTMLInputElement>('fD').value = init.d || todayKey();
  $<HTMLInputElement>('fT').value = init.id ? (init.t || '') : (init.t || nowTime());
  $<HTMLInputElement>('fNote').value = init.note || '';
  $('fErr').textContent = '';
  syncDates(); paintReact(); paintSug(); paintHint();
  if (init.id) $('fSug').hidden = true;
  $('fDel').hidden = !init.id; $('fDel').textContent = 'Zmazať záznam'; $('fDel').dataset.sure = '';
  fDlg().showModal();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export async function saveFood(ev: Event): Promise<void> {
  ev.preventDefault();
  const name = cleanTxt($<HTMLInputElement>('fN').value, 40), d = $<HTMLInputElement>('fD').value, t = $<HTMLInputElement>('fT').value;
  if (!name) { $('fErr').textContent = 'Napíš názov potraviny.'; return; }
  if (!d) { $('fErr').textContent = 'Vyplň dátum.'; return; }
  const f: FoodInput = { d, t, name, r: S.fr, note: cleanTxt($<HTMLInputElement>('fNote').value, 200), who: S.who };
  const id = S.fedit, reopen = (): void => openFood(Object.assign({ id }, f));
  fDlg().close();
  if (id) {
    const old = S.foods.find(x => x.id === id);
    S.foods = S.foods.map(x => (x.id === id ? Object.assign({}, x, f) : x)); render();
    const st = await mutate('updateFood', Object.assign({ id }, f), () => { if (old) S.foods = S.foods.map(x => (x.id === id ? old : x)); render(); reopen(); });
    if (st) { applyState(st); render(); }
  } else {
    const tmp: Food = Object.assign({ id: 'tmpf' + (++S.tmpN) }, f) as Food;
    S.foods = [...S.foods, tmp]; render();
    const st = await mutate('addFood', Object.assign({ id: uid() }, f), () => { S.foods = S.foods.filter(x => x !== tmp); render(); reopen(); });
    if (st) { applyState(st); render(); toast(name + ' zapísané'); }
  }
}

export async function deleteFood(): Promise<void> {
  const b = $('fDel');
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Naozaj zmazať? Klepni znova'; return; }
  const id = S.fedit; fDlg().close();
  S.foods = S.foods.filter(x => x.id !== id); render();
  const st = await mutate('deleteFood', id, () => { void refresh(); });
  if (st) { applyState(st); render(); }
}

export function initFoods(): void {
  $('fCancel').onclick = () => fDlg().close();
  $('fDel').onclick = () => { void deleteFood(); };
  $('fR').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-r]');
    if (b) { S.fr = b.dataset.r as FoodReact; paintReact(); }
  });
  $('fN').addEventListener('input', () => { paintSug(); paintHint(); });
  $('fSug').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-n]');
    if (b) { $<HTMLInputElement>('fN').value = b.dataset.n!; paintSug(); paintHint(); }
  });
}

/** Návrh „ako včera“: najbližšie jedlo dňa (do aktuálneho času), ktoré dnes ešte nie je zapísané a včera bolo. */
export function yesterdayOffer(): { slot: number; name: string; names: string[] } | null {
  const tk = todayKey(), y = new Date(); y.setDate(y.getDate() - 1);
  const yk = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
  const nt = nowTime(); let cur = TSLOTS.findIndex(s => nt < s[3]); if (cur < 0) cur = TSLOTS.length - 1;
  const inSlot = (f: Food, i: number): boolean => !!f.t && f.t >= (i ? TSLOTS[i - 1][3] : '00:00') && f.t < TSLOTS[i][3];
  for (let i = cur; i >= 0; i--) {
    if (S.foods.some(f => f.d === tk && inSlot(f, i))) continue;
    const ys = S.foods.filter(f => f.d === yk && inSlot(f, i));
    if (ys.length) return { slot: i, name: TSLOTS[i][0], names: ys.map(f => f.name) };
  }
  return null;
}
export async function copyYesterday(slot: number): Promise<void> {
  const o = yesterdayOffer(); if (!o || o.slot !== slot) return;
  const tk = todayKey(), y = new Date(); y.setDate(y.getDate() - 1);
  const yk = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
  const lo = slot ? TSLOTS[slot - 1][3] : '00:00', hi = TSLOTS[slot][3], nt = nowTime();
  const src = S.foods.filter(f => f.d === yk && f.t && f.t >= lo && f.t < hi).sort((a, b) => ((a.t || '') < (b.t || '') ? -1 : 1));
  for (const s of src) {
    const f: FoodInput = { d: tk, t: (s.t || '') > nt ? nt : (s.t || ''), name: s.name, r: 'ok', note: '', who: S.who };
    const tmp: Food = Object.assign({ id: 'tmpf' + (++S.tmpN) }, f) as Food;
    S.foods = [...S.foods, tmp]; render();
    const st = await mutate('addFood', Object.assign({ id: uid() }, f), () => { S.foods = S.foods.filter(x => x !== tmp); render(); });
    if (st) { applyState(st); render(); }
  }
  toast(o.name + ' ako včera zapísané');
}
