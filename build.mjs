// Zostaví aplikáciu: skontroluje a skompiluje TypeScript (tsc) a spojí moduly do jedného súboru app.js.
// Použitie: node build.mjs   (alebo npm run build)
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';

execSync((process.env.TSC || 'npx tsc') + ' -p .', { stdio: 'inherit' });

// poradie je dôležité len pre konštanty, ktoré sa vyhodnocujú hneď pri načítaní (funkcie sa „zdvihnú“)
const order = ['util', 'anim', 'icons', 'config', 'state', 'fresh', 'toast', 'perf', 'auth', 'api', 'sync', 'today', 'stats',
  'growth', 'milestones', 'render', 'form', 'who', 'theme', 'datefield', 'supmgr', 'settings', 'stage', 'foods', 'health', 'events', 'main'];

// poistka: každý modul v src/ musí byť v zozname, inak by v app.js chýbal
const missing = readdirSync('src').filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts') && f !== 'types.ts')
  .map(f => f.slice(0, -3)).filter(m => !order.includes(m));
if (missing.length) throw new Error('Moduly chýbajú v poradí v build.mjs: ' + missing.join(', '));

let out = '/* Vygenerované súborom build.mjs zo src/*.ts – needituj ručne. */\n(function () {\n"use strict";\n';
for (const m of order) {
  let js = readFileSync(`build/${m}.js`, 'utf8');
  js = js.replace(/^import .*;\r?\n/gm, '').replace(/^export (?=(async function|function|const|let|var|class)\b)/gm, '');
  if (/^(import|export) /m.test(js)) throw new Error(`Nespracované import/export v ${m}.js`);
  out += `\n/* --- ${m}.ts --- */\n` + js;
}
out += '\n})();\n';
writeFileSync('app.js', out);
rmSync('build', { recursive: true, force: true });
console.log('app.js hotový (' + out.length + ' znakov)');
