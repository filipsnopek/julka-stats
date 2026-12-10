import { store } from './util.js';

export type ThemeMode = 'auto' | 'light' | 'dark';
const orig=new WeakMap<CSSMediaRule,string>();
const BG: Record<string, string> = { light: '#fff6ec', dark: '#15181b' };

export function getTheme(): ThemeMode {const v=store('theme');return v==='light'||v==='dark'?v:'auto'}

/** Pravidlá `@media (prefers-color-scheme:dark)` prepíšeme na „vždy“ / „nikdy“, auto ich vráti späť. */
export function applyTheme(mode: ThemeMode = getTheme()): void {
  const sys = matchMedia('(prefers-color-scheme:dark)').matches;
  for(const sheet of Array.from(document.styleSheets)){
    let rules: CSSRuleList;try{rules=sheet.cssRules}catch{continue}
    for(const r of Array.from(rules)){
      if(!(r instanceof CSSMediaRule)||!(orig.has(r)||/prefers-color-scheme:\s*dark/.test(r.conditionText)))continue;
      if(!orig.has(r))orig.set(r,r.media.mediaText);
      r.media.mediaText=mode==='auto'?orig.get(r)!:mode==='dark'?'all':'not all';
    }
  }
  const eff=mode==='auto'?(sys?'dark':'light'):mode;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',BG[eff]);
  document.documentElement.dataset.theme=eff;
}
export function setTheme(mode: ThemeMode): void {store('theme',mode);applyTheme(mode)}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{if(getTheme()==='auto')applyTheme('auto')});
