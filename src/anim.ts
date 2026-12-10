/** Drobné animácie (Web Animations API). Pri nastavení „znížený pohyb“ v systéme sa nič nehýbe. */
import { ic } from './icons.js';

const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Predošlý stav fľašky na „Dnes“, aby sa mlieko dolialo len pri zmene. */
let prev: { ml: number; frac: number } | null = null;

// rozmery fľašky (rovnaké ako v bottleSvg): mlieko siaha od dna (100) po hladinu, výška = 66 × podiel
const BOT_H = 66;
const level = (frac: number): number => BOT_H * Math.max(0.04, Math.min(1, frac));

/** Prebiehajúca animácia: pri ďalšom vykreslení (napr. po odpovedi servera) sa obnoví od správneho okamihu. */
let running: { start: number; dy: number; delta: number } | null = null;
const MILK_MS = 900, BUBBLE_MS = 1400;

/** Po vykreslení „Dnes“: mlieko sa plynulo dolieva na novú hladinu a pri pridaní vyskočí „+N ml“. */
export function animateBottle(ml: number, frac: number): void {
  const old = prev;
  prev = { ml, frac };
  if (reduced()) return;
  if (!old || old.ml !== ml || old.frac !== frac) {
    running = { start: Date.now(), dy: level(frac) - level(old ? old.frac : 0), delta: old ? ml - old.ml : 0 };
  }
  if (!running) return;
  const elapsed = Date.now() - running.start;
  if (elapsed >= BUBBLE_MS) { running = null; return; }
  const milk = document.querySelector<SVGElement>('#p-today .summary .milk');
  if (milk && elapsed < MILK_MS) {
    const a = milk.animate(
      [{ transform: `translateY(${running.dy}px)` }, { transform: 'translateY(0)' }],
      { duration: MILK_MS, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    a.currentTime = elapsed;
  }
  const card = document.querySelector<HTMLElement>('#p-today .summary');
  if (card && running.delta > 0) {
    const b = document.createElement('span');
    b.className = 'plusml';
    b.textContent = `+${running.delta} ml`;
    card.appendChild(b);
    const a = b.animate(
      [{ transform: 'translateY(8px) scale(.7)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.1)', opacity: 1, offset: 0.25 },
       { transform: 'translateY(-40px) scale(1)', opacity: 0 }],
      { duration: BUBBLE_MS, easing: 'ease-out' },
    );
    a.currentTime = elapsed;
    a.onfinish = () => b.remove();
  }
}

const COLORS = ['#ff7fa6', '#ffc83d', '#3f9be0', '#5fd0a0', '#b8a4f5'];

/** Krátky výbuch farebných bodiek (míľnik, rekord). */
export function confetti(): void {
  if (reduced()) return;
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;overflow:hidden';
  document.body.appendChild(box);
  const cx = window.innerWidth / 2, cy = window.innerHeight * 0.38;
  for (let i = 0; i < 30; i++) {
    const p = document.createElement('i');
    const s = 6 + Math.random() * 7;
    p.style.cssText = `position:absolute;left:${cx}px;top:${cy}px;width:${s}px;height:${s * (Math.random() < 0.5 ? 1 : 0.5)}px;border-radius:${Math.random() < 0.5 ? '50%' : '2px'};background:${COLORS[i % COLORS.length]}`;
    box.appendChild(p);
    const ang = Math.random() * Math.PI * 2, dist = 90 + Math.random() * 150;
    const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 40;
    p.animate(
      [{ transform: 'translate(0,0) rotate(0)', opacity: 1 },
       { transform: `translate(${dx}px,${dy}px) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.55 },
       { transform: `translate(${dx * 1.15}px,${dy + 140}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }],
      { duration: 1100 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' },
    );
  }
  setTimeout(() => box.remove(), 1700);
}

/* ---------- animácie pri zmene obrazovky (grafy, čísla, uvítanie) ---------- */

let freshAt = 0;
/** Zavolá sa pri zmene záložky/pohľadu/mesiaca a pri prvom načítaní: nasledujúce vykreslenie sa oživí. */
export function markFresh(): void { freshAt = Date.now(); }
export const isFresh = (): boolean => !reduced() && Date.now() - freshAt < 800;

/** Stĺpce grafov vyrastú zdola. */
export function growBars(root: HTMLElement): void {
  root.querySelectorAll<SVGElement>('rect.cfeed, rect.cpoop').forEach((r, i) => {
    r.style.transformBox = 'fill-box';
    r.style.transformOrigin = '50% 100%';
    r.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
      { duration: 600, delay: Math.min(i * 18, 500), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  });
}

// celý text je číslo + prípadne jedna jednotka (napr. „426 ml“, „3,5“, „1 240 ml“)
const NUM = /^([−+-]?)(\d+(?:[\s ]\d{3})*)([.,]\d+)?(\s*(?:ml|g|cm|kg|×|%)?)$/;

/** Čísla v kartách sa krátko dopočítajú od nuly. */
export function countUp(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('.stat b, .bc-main b, .mini b').forEach(el => {
    if (el.children.length) return;
    const m = NUM.exec((el.textContent || '').trim());
    if (!m) return;
    const dec = m[3] ? m[3].length - 1 : 0, sep = m[3] ? m[3][0] : ',';
    const target = Number(m[2].replace(/[\s ]/g, '') + (m[3] ? '.' + m[3].slice(1) : ''));
    if (!isFinite(target) || target === 0) return;
    const fmt = (v: number) => m[1] + v.toLocaleString('sk-SK', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[4];
    const final = el.textContent!;
    const t0 = performance.now(), dur = 750;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k >= 1 ? final : fmt(target * e);
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = fmt(0);
    requestAnimationFrame(step);
    void sep;
  });
}

/** Macko pozdraví pri prvom otvorení v danom dni. */
export function welcome(name: string): void {
  if (reduced()) return;
  const d = document.createElement('div');
  d.className = 'hello';
  d.setAttribute('aria-hidden', 'true');
  d.innerHTML = `<span class="hbear">${ic('teddy')}</span><span class="hbub"></span>`;
  d.lastElementChild!.textContent = name ? `Ahoj, ${name}!` : 'Ahoj!';
  document.body.appendChild(d);
  const a = d.animate(
    [{ transform: 'translateY(-30px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.12 },
     { transform: 'none', opacity: 1, offset: 0.85 }, { transform: 'translateY(-20px)', opacity: 0 }],
    { duration: 3200, easing: 'ease-out' });
  a.onfinish = () => d.remove();
}
