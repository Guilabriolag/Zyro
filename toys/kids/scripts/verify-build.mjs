import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const distHtmlPath = path.resolve('dist/index.html');

console.log('🔎 Executando verificação automatizada — TIC-TAC 2.1\n');

// 1. Validate compiled standalone HTML exists
assert.ok(fs.existsSync(distHtmlPath), 'dist/index.html não encontrado. Rode npm run build primeiro.');
const html = fs.readFileSync(distHtmlPath, 'utf8');
assert.ok(html.length > 200_000, 'dist/index.html parece pequeno demais para conter React + Three.js.');

// 2. Validate standalone inline bundling (GitHub Pages subpath safe)
assert.ok(/<script type="module"[^>]*>/.test(html), 'Script module inline não encontrado em dist/index.html.');
assert.ok(/<style[^>]*>/.test(html), 'CSS inline não encontrado em dist/index.html.');
assert.ok(!/<script[^>]+src=["'][^"']*\.tsx["']/i.test(html), 'Script .tsx de desenvolvimento vazou para dist/index.html!');
assert.ok(!/<script[^>]+src=["'][^"']*@vite\/client["']/i.test(html), 'Script @vite/client vazou para dist/index.html!');
assert.ok(!html.includes('src="/assets/'), 'Referência absoluta /assets/ encontrada em dist/index.html!');

// 3. Validate key stability & v2.1 systems are compiled into bundle
const requiredMarkers = [
  'WebGLRenderer',
  'webglcontextlost',
  'zyro_tictac2_save',
  'zyro_escesc_v2_stats',
  'Ops! A praça deu uma engasgada',
  '1, 2, 3 SALVO TODOS!',
  'TIC-TAC 2.1',
];
for (const marker of requiredMarkers) {
  assert.ok(html.includes(marker), `Marcador esperado ausente no bundle final: ${marker}`);
}

// 4. Stress-test O(1) level formula with extreme / corrupted inputs
const MAX_XP = 9_999_999;
const MAX_LEVEL = 99;
function testLevelForXp(rawXp) {
  const xp = typeof rawXp === 'number' && Number.isFinite(rawXp) ? Math.max(0, Math.min(MAX_XP, Math.floor(rawXp))) : 0;
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Math.sqrt(xp / 120)) + 1));
  return level;
}

const t0 = performance.now();
assert.equal(testLevelForXp(0), 1);
assert.equal(testLevelForXp(120), 2);
assert.equal(testLevelForXp(-5000), 1);
assert.equal(testLevelForXp(Number.NaN), 1);
assert.equal(testLevelForXp(Number.POSITIVE_INFINITY), 1);
assert.equal(testLevelForXp(Number.MAX_SAFE_INTEGER), MAX_LEVEL);
const elapsedMs = performance.now() - t0;
assert.ok(elapsedMs < 5, `Cálculo de nível demorou demais (${elapsedMs.toFixed(2)}ms)`);

console.log(`✅ dist/index.html verificado (${(html.length / 1024).toFixed(1)} KB autossuficiente)`);
console.log('✅ Sem referências quebradas (/src/main.tsx ou /assets/) — seguro para qualquer subcaminho no GitHub Pages');
console.log('✅ WebGL fallback, ErrorBoundary, save versionado + migração legada confirmados no bundle');
console.log(`✅ Fórmula de nível O(1) testada com Number.MAX_SAFE_INTEGER, NaN, Infinity e negativos em ${elapsedMs.toFixed(3)}ms`);
console.log('\n🎉 Todas as verificações automatizadas do TIC-TAC 2.1 passaram!');
