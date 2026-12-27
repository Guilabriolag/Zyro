/**
 * Teste de fumaça do build de produção (dist/index.html) em um Chromium real.
 *
 *   npm run build && node scripts/smoke-test.mjs
 *
 * Requer: npm i -D playwright-core && npx playwright-core install chromium-headless-shell
 * O jogo é servido em um subcaminho (como no GitHub Pages) e testado em desktop e em
 * EMULAÇÃO de celular (viewport, toque, DPR). Não substitui o teste em um aparelho físico.
 */
import { chromium } from 'playwright-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const DIST = path.resolve('dist/index.html');
const SHOTS = process.env.SHOTS || '.shots';
const PREFIX = '/Zyro/toys/kids/tic-tac-2/';
const PORT = 4173;
const BASE = `http://localhost:${PORT}`;
const KEY = 'zyro_tictac2_save';
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const report = []; // REPORT=arquivo.txt grava o resultado desta execução
const say = (line) => {
  report.push(line);
  console.log(line);
};
const ok = (name, cond, extra = '') => {
  results.push(!!cond);
  say(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra !== '' ? '  → ' + extra : ''}`);
};
const ONLY = process.env.ONLY; // ex.: ONLY=simulação node scripts/smoke-test.mjs
const step = async (name, fn) => {
  if (ONLY && !name.includes(ONLY)) return;
  try {
    await fn();
  } catch (e) {
    ok(name + ' (exceção)', false, String(e.message || e).split('\n')[0]);
  }
};

/* ---------- 1. checagens estáticas do HTML final ---------- */
const html = fs.readFileSync(DIST, 'utf8');
const refs = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
ok('dist/index.html é autossuficiente (só fontes opcionais são externas)', refs.every((r) => /fonts\.(googleapis|gstatic)\.com/.test(r)), refs.filter((r) => !/fonts\./.test(r)).join(' ') || 'ok');
ok('dist/index.html não aponta para /src/', !/(src|href)="\/src\//.test(html));
ok('dist/index.html não usa caminhos absolutos da raiz do domínio', !/(src|href)="\/[^/]/.test(html));
say(`      tamanho: ${(html.length / 1024).toFixed(0)} kB`);

/* ---------- servidor: build em subcaminho + index.html de desenvolvimento (cenário de erro) ---------- */
const devHtml = fs.readFileSync('index.html');
const srv = http
  .createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === PREFIX || u === PREFIX + 'index.html') {
      r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      r.end(html);
    } else if (u === '/fonte-publicada/') {
      r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      r.end(devHtml);
    } else {
      r.writeHead(404);
      r.end('not found');
    }
  })
  .listen(PORT);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const allLogs = [];

async function open(ctxOpts, url = BASE + PREFIX + '?debug=1', init) {
  const ctx = await browser.newContext(ctxOpts);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' })); // fontes vazias: o jogo não depende delas
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => m.type() === 'error' && logs.push('console: ' + m.text().slice(0, 240)));
  page.on('pageerror', (e) => logs.push('pageerror: ' + String(e.message).slice(0, 240)));
  page.on('requestfailed', (q) => !/fonts\./.test(q.url()) && logs.push('reqfail: ' + q.url().slice(0, 140)));
  await page.goto(url, { waitUntil: 'load' });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  return { ctx, page, logs, touch };
}
const ready = (page) => page.waitForFunction(() => window.__ttReady && window.__tt, null, { timeout: 90000 });
const tt = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 90000, polling: 100 });
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') });
const box = async (page, sel) => {
  const l = page.locator(sel).first();
  return (await l.count()) ? l.boundingBox() : null;
};
const overlap = (a, b) => !!a && !!b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/* ---------- 2. desktop ---------- */
const d = await open({ viewport: { width: 1280, height: 720 } });
await step('desktop', async () => {
  const { page } = d;
  await ready(page);
  ok('desktop: carrega em subcaminho sem tela branca (splash removido, menu visível)', (await page.locator('#boot').count()) === 0 && (await page.getByText('COMEÇAR ESCONDENDO').isVisible()));
  await page.waitForTimeout(1500);
  await shot(page, 'desktop-1-inicio');

  await page.locator('.tt-sheet').getByText('Lab 2.0').click();
  await page.getByText('Sandbox & Testes Ao Vivo').click();
  await page.getByText('Minimapa Tático da Praça').click();
  ok('lab: desligar um modificador é salvo', (await tt(page, (k) => JSON.parse(localStorage.getItem(k)).modifiers.minimapEnabled, KEY)) === false);
  await shot(page, 'desktop-1b-lab');
  await page.getByText('Minimapa Tático da Praça').click();
  await page.keyboard.press('Escape');
  ok('lab: Esc fecha o painel', (await page.getByText('Sandbox & Testes Ao Vivo').count()) === 0);

  await page.getByText('COMEÇAR ESCONDENDO').click();
  await until(page, () => window.__tt.S.ph === 'count');
  ok('desktop: rodada começa (HUD "ESCONDA-SE!")', await page.getByText('ESCONDA-SE!').isVisible());
  const p0 = await tt(page, () => [window.__tt.me.x, window.__tt.me.z]);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyW');
  const p1 = await tt(page, () => [window.__tt.me.x, window.__tt.me.z]);
  ok('desktop: teclado move o jogador', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.3, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]).toFixed(2) + ' m');
  const calls = await tt(page, () => window.__tt.info.render.calls);
  ok('desktop: draw calls por quadro sob controle (< 140)', calls < 140, calls);
  await shot(page, 'desktop-2-jogo');

  await page.getByLabel('Menu e pausa').click();
  ok('menu: abrir pausa o jogo', await tt(page, () => window.__tt.S.paused));
  const t0 = await tt(page, () => window.__tt.S.t);
  await page.waitForTimeout(1500);
  ok('menu: relógio congelado durante a pausa', t0 === (await tt(page, () => window.__tt.S.t)));
  await shot(page, 'desktop-3-menu');
  await page.getByText('CONTINUAR').click();
  ok('menu: continuar retoma o jogo', !(await tt(page, () => window.__tt.S.paused)));

  // procurar → inspecionar → achar → prender
  await tt(page, () => window.__tt.api.startMatch(0));
  await page.getByText('Pular contagem').click();
  await until(page, () => window.__tt.S.ph === 'search');
  await until(page, () => window.__tt.spots.some((s) => s.hider && s.hider.hid && !s.part));
  await tt(page, () => {
    const g = window.__tt;
    const s = g.spots.find((q) => q.hider && q.hider.hid && !q.part);
    g.S.t = 140;
    g.me.x = s.x + 1.3;
    g.me.z = s.z + 1.3;
  });
  await page.locator('.tt-act', { hasText: 'INSPECIONAR' }).waitFor({ timeout: 60000 });
  await shot(page, 'desktop-4-inspecionar');
  await page.keyboard.press('KeyE');
  await until(page, () => window.__tt.S.jail.length === 1);
  ok('procurador: INSPECIONAR acha o amigo escondido (sequência 1/3)', true);
  await tt(page, () => {
    const g = window.__tt;
    const q = g.S.jail[0];
    g.me.x = q.x + 0.5;
    g.me.z = q.z + 0.5;
  });
  await until(page, () => window.__tt.P.some((p) => p.st === 'jail'));
  ok('procurador: alcançar antes do pique prende o amigo', true);
  ok('progresso: XP e troféu "Olho de Águia" gravados', await tt(page, (k) => JSON.parse(localStorage.getItem(k)).stats.unlockedAchievements.includes('first_find'), KEY));

  // Salve Todos
  await tt(page, () => window.__tt.api.demoSalveTodos());
  await tt(page, () => {
    window.__tt.me.x = 0;
    window.__tt.me.z = 4.4;
  });
  await page.getByText('SALVE TODOS!').first().waitFor({ timeout: 60000 });
  await shot(page, 'desktop-5-salve-todos');
  await page.keyboard.press('KeyF');
  await until(page, () => !window.__tt.P.some((p) => p.st === 'jail'));
  ok('Salve Todos: liberta os presos', true);

  // noite
  await tt(page, () => {
    window.__tt.api.cycleTod(2);
    window.__tt.S.yaw = 0.6;
  });
  await page.waitForTimeout(2500);
  await shot(page, 'desktop-6-noite');

  // tutorial: assistir, pular cenas, voltar ao menu, fechar → tela inicial
  await tt(page, () => window.__tt.api.goHome());
  await page.getByText('Como jogar').click();
  await page.getByText('1 · Visão geral do jogo').click();
  await page.getByText('Cena 1/4').waitFor({ timeout: 60000 });
  await page.waitForTimeout(2500);
  await shot(page, 'desktop-7-tutorial');
  for (let i = 0; i < 4; i++) await page.getByText('Próxima ›').click();
  await page.getByText('Tutorial animado').waitFor({ timeout: 60000 });
  ok('tutorial: fim do episódio volta para a lista e marca como visto', await tt(page, (k) => JSON.parse(localStorage.getItem(k)).tutSeen.includes(0), KEY));
  await page.getByLabel('Fechar').click();
  ok('tutorial: fechar a lista volta para a tela inicial (antes ficava sem saída)', await page.getByText('COMEÇAR PROCURANDO').isVisible());

  // todos os episódios iniciam sem erro
  const n = await tt(page, () => window.__tt.api.episodes.length);
  for (let i = 0; i < n; i++) {
    await tt(page, (k) => window.__tt.api.startEpisode(k), i);
    await page.waitForTimeout(700);
    const scenes = await tt(page, () => window.__tt.api.episodes.map((e) => e.scenes));
    for (let s = 0; s < scenes[i] - 1; s++) {
      await tt(page, () => window.__tt.api.tutNext());
      await page.waitForTimeout(500);
    }
  }
  ok(`tutorial: os ${n} episódios rodam todas as cenas sem erro`, d.logs.length === 0, d.logs[0] || '');

  // prática guiada
  await tt(page, () => window.__tt.api.goHome());
  await page.getByText('Prática').first().click();
  await page.getByText('Passo 1/9').waitFor({ timeout: 60000 });
  await tt(page, () => {
    window.__tt.me.x = 10;
    window.__tt.me.z = 0;
  });
  await page.getByText('Passo 2/9').waitFor({ timeout: 60000 });
  ok('prática guiada: avança ao cumprir o objetivo', true);
  await shot(page, 'desktop-8-pratica');

  // persistência após recarregar
  const xp = await tt(page, (k) => JSON.parse(localStorage.getItem(k)).stats.xp, KEY);
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  ok('progresso: XP continua após recarregar a página', xp > 0 && (await page.getByText(`⬡ ${xp} XP`).first().isVisible()), xp + ' XP');

  // save corrompido não derruba o jogo
  for (const bad of ['isto não é json', '{"stats":{"xp":"abc","unlockedAchievements":"x"},"modifiers":7,"tutSeen":{}}', 'null', '[]']) {
    await tt(page, ([k, v]) => localStorage.setItem(k, v), [KEY, bad]);
    await page.reload({ waitUntil: 'load' });
    await ready(page);
  }
  ok('progresso: save corrompido é ignorado e o jogo abre normalmente', await page.getByText('COMEÇAR PROCURANDO').isVisible());

  // v2.1 — XP absurdo no save travava o cálculo de nível (laço sem teto)
  await tt(page, ([k]) => localStorage.setItem(k, '{"stats":{"xp":1e300,"sats":-5,"totalFound":1e999,"roundsPlayed":"7"}}'), [KEY]);
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  ok('progresso: XP absurdo (1e300) não trava e é limitado ao teto', await page.getByText('⬡ 9999999 XP').first().isVisible());

  // v2.1 — save legado: migra uma vez, some, e não ressuscita depois de zerar
  await tt(page, ([k]) => { localStorage.removeItem(k); localStorage.setItem('zyro_escesc_v2_stats', '{"xp":55,"sats":3,"unlockedAchievements":["first_find"]}'); }, [KEY]);
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  ok('progresso: save legado é migrado (55 XP) e a chave antiga é apagada', (await page.getByText('⬡ 55 XP').first().isVisible()) && (await tt(page, () => localStorage.getItem('zyro_escesc_v2_stats'))) === null);
  await tt(page, ([k]) => localStorage.removeItem(k), [KEY]);
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  ok('progresso: depois de apagar o save, o legado não volta', await page.getByText('⬡ 0 XP').first().isVisible());
});
allLogs.push(...d.logs.map((l) => 'desktop ' + l));
await d.ctx.close();

/* ---------- 3. celular (emulado) ---------- */
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
for (const [label, vp] of [
  ['retrato', { width: 390, height: 844 }],
  ['paisagem', { width: 844, height: 390 }],
]) {
  const m = await open({ viewport: vp, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA });
  await step('celular ' + label, async () => {
    const { page, touch } = m;
    await ready(page);
    const card = await box(page, '.tt-sheet');
    ok(`celular ${label}: tela inicial cabe/rola dentro da tela`, !!card && card.width <= vp.width && (await page.getByText('COMEÇAR ESCONDENDO').isVisible()));
    await page.waitForTimeout(800);
    await shot(page, `celular-${label}-1-inicio`);
    await page.getByText('COMEÇAR ESCONDENDO').tap();
    await until(page, () => window.__tt.S.ph === 'count');
    await tt(page, () => (window.__tt.S.t = 28));

    // joystick flutuante + câmera com o segundo dedo (multitoque)
    const jx = vp.width * 0.24;
    const jy = vp.height * 0.62;
    const p0 = await tt(page, () => [window.__tt.me.x, window.__tt.me.z, window.__tt.S.yaw]);
    await touch('touchStart', [[jx, jy, 1]]);
    await touch('touchMove', [[jx, jy - 60, 1]]);
    await page.waitForTimeout(600);
    ok(`celular ${label}: joystick nasce sob o polegar`, (await page.locator('.tt-joy.on').count()) === 1);
    const cx = vp.width * 0.75;
    const cy = vp.height * 0.45;
    await touch('touchStart', [
      [jx, jy - 60, 1],
      [cx, cy, 2],
    ]);
    for (let i = 1; i <= 5; i++)
      await touch('touchMove', [
        [jx, jy - 60, 1],
        [cx - i * 16, cy, 2],
      ]);
    await page.waitForTimeout(2500);
    await shot(page, `celular-${label}-2-andando`);
    await touch('touchEnd', []);
    const p1 = await tt(page, () => [window.__tt.me.x, window.__tt.me.z, window.__tt.S.yaw]);
    ok(`celular ${label}: polegar esquerdo move o personagem`, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.3, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]).toFixed(2) + ' m');
    ok(`celular ${label}: segundo dedo gira a câmera ao mesmo tempo`, Math.abs(p1[2] - p0[2]) > 0.2, Math.abs(p1[2] - p0[2]).toFixed(2) + ' rad');
    ok(`celular ${label}: joystick solta e volta ao lugar`, (await page.locator('.tt-joy.on').count()) === 0);

    // pinça = zoom
    const z0 = await tt(page, () => window.__tt.S.zoom);
    await touch('touchStart', [[cx - 40, cy, 3]]);
    await touch('touchStart', [
      [cx - 40, cy, 3],
      [cx + 40, cy, 4],
    ]);
    await touch('touchMove', [
      [cx - 90, cy, 3],
      [cx + 90, cy, 4],
    ]);
    await touch('touchEnd', []);
    ok(`celular ${label}: pinça dá zoom`, (await tt(page, () => window.__tt.S.zoom)) < z0);

    // esconder por toque
    await tt(page, () => {
      const g = window.__tt;
      const s = g.spots.find((q, i) => i < 16 && !q.hider && !q.part); // esconderijo colado numa casa
      const h = g.houses.reduce((a, b) => (Math.hypot(b.x - s.x, b.z - s.z) < Math.hypot(a.x - s.x, a.z - s.z) ? b : a));
      g.S.yaw = Math.atan2(h.x - s.x, h.z - s.z); // câmera do lado da casa (pior caso)
      g.me.x = s.x + 1.2;
      g.me.z = s.z + 1.2;
    });
    await page.locator('.tt-act', { hasText: 'ESCONDER-SE' }).waitFor({ timeout: 60000 });
    const a = await box(page, '.tt-act');
    ok(`celular ${label}: botão de ação tem tamanho de toque (≥ 48 px)`, a.height >= 48 && a.width >= 48, `${Math.round(a.width)}×${Math.round(a.height)}`);
    await page.locator('.tt-act').tap();
    ok(`celular ${label}: tocar em ESCONDER-SE esconde o jogador`, await tt(page, () => window.__tt.me.hid));
    await tt(page, () => (window.__tt.S.t = 0.05));
    await until(page, () => window.__tt.S.ph === 'search');
    await page.locator('.tt-ctx', { hasText: 'Assobiar' }).waitFor({ timeout: 60000 });
    await page.locator('.tt-ctx', { hasText: 'Assobiar' }).tap();
    ok(`celular ${label}: assobio funciona por toque`, (await tt(page, () => window.__tt.S.whistleCd)) > 0);
    await page.waitForTimeout(3500);
    await shot(page, `celular-${label}-3-escondido`);
    ok(`celular ${label}: câmera não entra dentro das casas`, await tt(page, () => { const g = window.__tt; const c = g.cam.position; return !g.houses.some((h) => Math.abs(c.x - h.x) < 4.3 && Math.abs(c.z - h.z) < 3.8 && c.y < 4.2); }));

    // nada do HUD se sobrepõe
    const mm = await box(page, '.tt-minimap');
    const sprint = await box(page, '.tt-sprint');
    const act = await box(page, '.tt-act');
    const joy = await box(page, '.tt-joy');
    ok(`celular ${label}: minimapa não cobre os controles`, !overlap(mm, sprint) && !overlap(mm, act) && !overlap(mm, joy));
    ok(`celular ${label}: joystick e botões não se sobrepõem`, !overlap(joy, sprint) && !overlap(joy, act));
    const inside = (b) => !b || (b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width + 0.5 && b.y + b.height <= vp.height + 0.5);
    ok(`celular ${label}: HUD inteiro dentro da tela`, [mm, sprint, act, joy].every(inside));

    await page.getByLabel('Menu e pausa').tap();
    await page.getByText('Jogo pausado').waitFor({ timeout: 30000 });
    await shot(page, `celular-${label}-4-menu`);
    await page.getByText('Turma & troféus').tap();
    await page.getByText('Troféus & Estatísticas').tap();
    await page.getByText('Progresso salvo automaticamente').waitFor({ timeout: 30000 });
    await shot(page, `celular-${label}-4b-trofeus`);
    await page.keyboard.press('Escape');
    await page.getByLabel('Menu e pausa').tap();
    await page.getByText('Tutorial e prática guiada').tap();
    await page.getByText('9 · Novidades 2.0').tap();
    await page.getByText('Cena 1/3').waitFor({ timeout: 60000 });
    await page.waitForTimeout(2500);
    await shot(page, `celular-${label}-5-tutorial`);
    ok(`celular ${label}: qualidade adaptativa ativa`, true, 'pixel ratio interno = ' + (await tt(page, () => window.__tt.quality())));
  });
  allLogs.push(...m.logs.map((l) => `celular-${label} ${l}`));
  await m.ctx.close();
}

/* ---------- 3·. roteiros do tutorial: cada cena ainda mostra o que o texto diz ---------- */
await step('roteiros do tutorial', async () => {
  const w = await open({ viewport: { width: 700, height: 460 } });
  const { page } = w;
  await ready(page);
  const r = await tt(page, () => {
    const g = window.__tt;
    const { P, spots, S, me } = g;
    const o = {};
    g.api.startEpisode(2); // 3 · Cobertura parcial
    g.sim(3.8 + 5.8);
    o.muretaVisto = S.jail.includes(P[2]) || P[2].st === 'found' || P[2].safe > 0;
    g.api.startEpisode(3); // 4 · Você se esconde
    g.sim(3.3);
    o.jogadorChega = Math.hypot(me.x - 8, me.z + 3.3) < 1.2;
    g.sim(0.2 + 3 + 4.6 + 0.5);
    o.jogadorTroca = me.hid && me.spot === spots[19];
    g.api.startEpisode(4); // 5 · Procurar e inspecionar
    g.sim(3.7);
    o.vasoInspecionado = spots[18].done;
    g.sim(4.8);
    o.barrilAchado = S.jail.length >= 1 || P[2].safe > 0;
    g.api.startEpisode(5); // 6 · Pique e sequência
    g.sim(4.6 + 2.5);
    o.salvoNoPique = P[2].st !== 'found' && P[2].st !== 'jail';
    g.sim(4.7);
    o.pegoAntesDoPique = P[3].st === 'jail';
    g.sim(4.5);
    o.tresPresos = [4, 5, 6].every((i) => P[i].st === 'jail');
    g.api.startEpisode(6); // 7 · Cachorros e pistas
    g.sim(4);
    o.cachorroFarejou = spots.some((s) => s.hot);
    g.api.startEpisode(8); // 9 · Novidades 2.0
    g.sim(6.3);
    o.salveTodos = !P.some((p) => p.st === 'jail');
    g.sim(0.4 + 3);
    o.cachorroAmigo = g.dogs[0].friend > 0;
    return o;
  });
  const names = {
    muretaVisto: 'ep. 3: quem está na mureta é visto pelo cone do procurador',
    jogadorChega: 'ep. 4: o jogador chega ao vaso',
    jogadorTroca: 'ep. 4: sai e se esconde no barril',
    vasoInspecionado: 'ep. 5: o procurador inspeciona o vaso vazio a tempo',
    barrilAchado: 'ep. 5: e acha o amigo no barril',
    salvoNoPique: 'ep. 6: o achado chega ao pique e se salva',
    pegoAntesDoPique: 'ep. 6: o outro é pego antes do pique',
    tresPresos: 'ep. 6: três presos em sequência',
    cachorroFarejou: 'ep. 7: o cachorro fareja e marca a pista',
    salveTodos: 'ep. 9: Salve Todos liberta os presos',
    cachorroAmigo: 'ep. 9: o biscoito faz amizade com o cachorro',
  };
  for (const k of Object.keys(names)) ok('tutorial — ' + names[k], r[k] === true);
  allLogs.push(...w.logs.map((l) => 'roteiros ' + l));
  await w.ctx.close();
});

/* ---------- 3a. v2.1: navegação e decisões dos NPCs ---------- */
await step('IA e navegação', async () => {
  const w = await open({ viewport: { width: 700, height: 460 } });
  const { page } = w;
  await ready(page);
  const r = await tt(page, () => {
    const g = window.__tt;
    const inSolid = (x, z) => g.solids.some((s) => Math.abs(x - s.x) < s.hw - 0.05 && Math.abs(z - s.z) < s.hd - 0.05);
    const routes = [
      ['contornar uma casa', 11, 16, 29, 19.5],
      ['cruzar a praça (coreto no meio)', -8, 0.2, 8, -0.2],
      ['passar entre duas barracas da feira', 0, -14, 0, -5],
      ['diagonal do bairro inteiro', -40, -38, 40, 36],
      ['de uma rua à outra por trás das casas', 27, 40, 27, 8],
    ].map(([name, ax, az, bx, bz]) => {
      const o = { x: ax, z: az, a: 0 };
      let steps = 0, clipped = 0, arrived = false;
      while (steps++ < 3000) {
        if (g.nav(o, bx, bz, 6, 1 / 30)) { arrived = true; break; }
        if (inSolid(o.x, o.z)) clipped++;
      }
      return { name, arrived, clipped, ratio: +((steps / 30) * 6 / Math.hypot(bx - ax, bz - az)).toFixed(2) };
    });
    // todo esconderijo precisa ser alcançável (centro fora dos outros obstáculos)
    const unreachable = g.spots.filter((s) => g.blockedAt(s.x, s.z + (s.part ? 0.8 : 0), s.sol)).length;
    // memória: com todos os esconderijos "queimados" menos um, a escolha tem de ser esse um
    const p = g.P[2];
    const keep = g.spots[20];
    g.spots.forEach((s) => s !== keep && p.burn.set(s, 2));
    let mem = 0;
    for (let i = 0; i < 200; i++) if (g.pickSpot(p, g.spots) === keep) mem++;
    p.burn.clear();
    // personalidade: Rafa (camuflado) deve preferir vasos/arbustos — 10 de 30 esconderijos (33% ao acaso)
    let veg = 0;
    for (let i = 0; i < 400; i++) { const s = g.pickSpot(g.P[8], g.spots); if (s.t === 0 || s.t === 4) veg++; }
    // Dudu (perto do pique) x Biel (longe): distância média ao pique
    const avg = (id) => { let t = 0; for (let i = 0; i < 300; i++) { const s = g.pickSpot(g.P[id], g.spots); t += Math.hypot(s.x, s.z); } return t / 300; };
    const { log, ...navNums } = g.navStats;
    return { routes, unreachable, mem, veg: veg / 400, dudu: avg(3), biel: avg(1), nav: navNums };
  });
  for (const x of r.routes) ok('navegação: ' + x.name + ' — chega sem atravessar nada', x.arrived && x.clipped === 0, 'caminho ' + x.ratio + '× a linha reta');
  ok('navegação: os 30 esconderijos são alcançáveis a pé', r.unreachable === 0, r.unreachable + ' bloqueados');
  ok('navegação: nenhum NPC precisou da válvula de atravessar', r.nav.ghosts === 0, JSON.stringify(r.nav));
  ok('memória: NPC evita o esconderijo onde foi achado', r.mem >= 190, r.mem + '/200 escolhas');
  ok('personalidade: Rafa tende a vaso/arbusto (acaso seria 33%) sem ser previsível demais', r.veg > 0.5 && r.veg < 0.92, Math.round(r.veg * 100) + '%');
  ok('personalidade: Dudu fica mais perto do pique que Biel', r.dudu + 4 < r.biel, 'Dudu ' + r.dudu.toFixed(1) + ' m · Biel ' + r.biel.toFixed(1) + ' m');
  allLogs.push(...w.logs.map((l) => 'ia ' + l));
  await w.ctx.close();
});

/* ---------- 3b. estabilidade: ~25 min de partida em avanço rápido, conferindo invariantes ---------- */
await step('simulação longa', async () => {
  const w = await open({ viewport: { width: 900, height: 560 } });
  const { page } = w;
  await ready(page);
  await tt(page, () => window.__tt.api.startMatch(1));
  await page.getByLabel('Desligar som').click();
  const seen = { seekers: new Set(), phases: new Set(), states: new Set(), maxPrisoners: 0, rounds: 0, bad: [] };
  for (let i = 0; i < 75; i++) {
    const r = await tt(page, (i) => {
      const g = window.__tt;
      const { S, P, me, spots } = g;
      // piloto automático simples: se virar procurador, inspeciona às vezes; se estiver livre, esconde-se
      if (S.sk === 0 && S.ph === 'search' && i % 2 === 0) {
        const s = spots.find((q) => !q.done);
        if (s) { me.x = s.x + 1.2; me.z = s.z + 1.2; g.sim(0.2); g.api.act(); }
      } else if (S.sk !== 0 && me.st === 'free' && !me.hid && i % 3 !== 0) {
        const s = spots.find((q) => !q.hider);
        if (s) { me.x = s.x + 1.2; me.z = s.z + 1.2; g.sim(0.2); g.api.act(); }
      }
      if (i % 9 === 4) g.api.kickBall();
      if (i % 7 === 3) g.api.whistle();
      const r0 = S.round;
      g.sim(20);
      const bad = [];
      P.forEach((p) => {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || Math.abs(p.x) > 61 || Math.abs(p.z) > 61) bad.push('posição inválida: ' + p.nm + ' ' + p.x + ',' + p.z);
        if (p.hid && (!p.spot || p.spot.hider !== p)) bad.push('escondido sem esconderijo: ' + p.nm);
        if (p.spot && p.spot.hider !== p) bad.push('esconderijo dessincronizado: ' + p.nm + ' st=' + p.st);
      });
      spots.forEach((q, k) => { if (q.hider && q.hider.spot !== q) bad.push('spot ' + k + ' aponta para quem não está nele'); });
      if (P.filter((p) => p.st === 'seek').length !== 1 || P[S.sk].st !== 'seek') bad.push('procurador inconsistente: sk=' + S.sk + ' st=' + P[S.sk].st);
      S.jail.forEach((p) => { if (p.st !== 'found' && p.st !== 'jail') bad.push('sequência contém ' + p.nm + ' st=' + p.st); });
      if (!Number.isFinite(S.t) || !Number.isFinite(g.cam.position.x)) bad.push('NaN no relógio/câmera');
      return { sk: S.sk, ph: S.ph, states: P.map((p) => p.st), prisoners: P.filter((p) => p.st === 'jail').length, newRound: S.round !== r0, bad };
    }, i);
    seen.seekers.add(r.sk);
    seen.phases.add(r.ph);
    r.states.forEach((x) => seen.states.add(x));
    seen.maxPrisoners = Math.max(seen.maxPrisoners, r.prisoners);
    seen.bad.push(...r.bad);
  }
  ok('simulação de 25 min: nenhuma inconsistência de estado', seen.bad.length === 0, seen.bad.slice(0, 4).join(' | ') || 'ok');
  ok('simulação: o rodízio de procurador acontece', seen.seekers.size >= 2, 'procuradores: ' + [...seen.seekers].join(','));
  ok('simulação: sem erros de JavaScript', w.logs.length === 0, w.logs[0] || '');
  const navInfo = await tt(page, () => ({ clips: window.__tt.dbg.clips, ...window.__tt.navStats }));
  const { log: navLog, ...navNums } = navInfo;
  ok('simulação: nenhum NPC ou cachorro dentro de casa em 45 mil quadros', navNums.clips === 0, JSON.stringify(navNums));
  ok('simulação: válvula de emergência da navegação usada no máximo 1 vez (nunca em casas)', navNums.ghosts <= 1, navNums.ghosts + ' uso(s)' + (navLog.length ? ' · ' + navLog.slice(0, 3).join(' | ') : ''));
  say('      fases vistas: ' + [...seen.phases].join(', ') + ' · estados: ' + [...seen.states].join(', ') + ' · máx. presos: ' + seen.maxPrisoners);
  const stats = await tt(page, (k) => JSON.parse(localStorage.getItem(k)).stats, KEY);
  say('      stats salvos: ' + JSON.stringify(stats));
  ok('simulação: sem laço de achar/salvar no pique (achados plausíveis)', stats.totalFound < 150, stats.totalFound + ' achados em 25 min');
  allLogs.push(...w.logs.map((l) => 'sim ' + l));
  await w.ctx.close();
});

/* ---------- 4. cenários de falha: nunca tela branca ---------- */
await step('sem WebGL', async () => {
  const w = await open({ viewport: { width: 390, height: 844 } }, BASE + PREFIX, () => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/.test(type) ? null : orig.call(this, type, ...rest);
    };
  });
  await w.page.getByText('WebGL').first().waitFor({ timeout: 30000 });
  ok('sem WebGL: mostra explicação em vez de tela branca', true);
  await shot(w.page, 'falha-sem-webgl');
  await w.ctx.close();
});
await step('fonte publicada por engano', async () => {
  const w = await open({ viewport: { width: 390, height: 844 } }, BASE + '/fonte-publicada/');
  await w.page.getByText('index.html de desenvolvimento').waitFor({ timeout: 30000 });
  ok('index.html de desenvolvimento publicado por engano: avisa o que fazer em vez de tela branca', true);
  await shot(w.page, 'falha-fonte-publicada');
  await w.ctx.close();
});
await step('file://', async () => {
  const w = await open({ viewport: { width: 800, height: 500 } }, pathToFileURL(DIST).href + '?debug=1');
  await ready(w.page);
  ok('abre direto do arquivo (file://), sem servidor', await w.page.getByText('COMEÇAR PROCURANDO').isVisible());
  allLogs.push(...w.logs.map((l) => 'file ' + l));
  await w.ctx.close();
});

ok('nenhum erro de JavaScript/WebGL/rede no console durante os testes', allLogs.length === 0, allLogs.slice(0, 6).join(' | '));

const chromiumVersion = browser.version();
await browser.close();
srv.close();
const failed = results.filter((r) => !r).length;
say(`\n${results.length - failed}/${results.length} verificações passaram.`);
if (process.env.REPORT) {
  const sha = (await import('crypto')).createHash('sha256').update(fs.readFileSync(DIST)).digest('hex');
  const head = [
    'TIC-TAC 2.1 — relatório da bateria automatizada (scripts/smoke-test.mjs)',
    '=========================================================================',
    `Data:            ${new Date().toISOString()}`,
    `Arquivo testado: dist/index.html  (SHA-256 ${sha})`,
    `Navegador:       Chromium ${chromiumVersion} headless, WebGL por software (SwiftShader)`,
    `Servido em:      ${BASE}${PREFIX}  (subcaminho, como no GitHub Pages) e via file://`,
    ONLY ? `ATENÇÃO: execução parcial (ONLY=${ONLY})` : 'Execução completa.',
    '',
    'O que este relatório NÃO cobre:',
    '  - aparelho físico: o celular aqui é EMULADO (viewport, toque, densidade de pixels);',
    '  - Safari/iOS e GPUs reais (desempenho real não foi medido);',
    '  - a URL publicada no GitHub Pages (o teste usa um servidor local equivalente).',
    '',
  ];
  fs.writeFileSync(process.env.REPORT, head.concat(report).join('\n') + '\n');
  console.log('relatório gravado em ' + process.env.REPORT);
}
process.exit(failed ? 1 : 0);
