/**
 * Copia o build de produção para release/ — a pasta que vai junto no ZIP do projeto.
 *
 *   npm run build && node scripts/make-release.mjs
 *
 * release/tic-tac-2.html é o arquivo a publicar (HTML único, autossuficiente).
 * O SHA-256 gravado aqui é o mesmo que aparece no relatório de testes: assim dá para
 * conferir que o arquivo publicado é exatamente o que foi testado.
 */
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';

const SRC = 'dist/index.html';
if (!fs.existsSync(SRC)) {
  console.error('dist/index.html não existe. Rode "npm run build" antes.');
  process.exit(1);
}
const buf = fs.readFileSync(SRC);
const sha = crypto.createHash('sha256').update(buf).digest('hex');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const dep = (n) => (pkg.dependencies?.[n] || pkg.devDependencies?.[n] || '?').replace(/^[\^~]/, '');

fs.mkdirSync('release', { recursive: true });
fs.writeFileSync('release/tic-tac-2.html', buf);
fs.writeFileSync(
  'release/LEIA-ME.txt',
  [
    'TIC-TAC 2.1 — Esconde-Esconde do Bairro',
    '========================================',
    '',
    'tic-tac-2.html  → ESTE é o arquivo para publicar. HTML único: JavaScript e CSS já estão dentro dele.',
    '',
    'Como publicar no GitHub Pages:',
    '  1. Copie tic-tac-2.html para o repositório do site (ex.: Zyro/toys/kids/tic-tac-2.html).',
    '     Pode renomear e colocar em qualquer pasta.',
    '  2. Commit + push.',
    '  3. Abra https://SEU-USUARIO.github.io/Zyro/toys/kids/tic-tac-2.html',
    '',
    'Não publique o index.html da raiz do projeto nem a pasta src/ — isso dá tela branca.',
    '',
    `Gerado em:  ${new Date().toISOString()}`,
    `Tamanho:    ${(buf.length / 1024).toFixed(0)} kB (${(zlib.gzipSync(buf).length / 1024).toFixed(0)} kB com gzip, que é como o GitHub Pages entrega)`,
    `SHA-256:    ${sha}`,
    `Build:      vite ${dep('vite')} · react ${dep('react')} · three ${dep('three')}`,
    '',
    'RELATORIO-TESTES.txt (quando presente) traz o resultado da bateria automatizada rodada sobre',
    'este mesmo arquivo — confira se o SHA-256 de lá é igual ao daqui.',
    '',
  ].join('\n')
);
console.log(`release/tic-tac-2.html  ${(buf.length / 1024).toFixed(0)} kB  sha256 ${sha.slice(0, 16)}…`);
