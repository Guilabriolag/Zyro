# TIC-TAC 2.1 — Esconde-Esconde do Bairro

Microcosmo social interativo 3D feito com **React 19 + TypeScript + Three.js + Tailwind CSS**, empacotado em um **HTML único autossuficiente** via `vite-plugin-singlefile` para publicação direta no **GitHub Pages**.

---

## ⚠️ Por que apareceu "Este é o index.html de desenvolvimento"?

O arquivo `index.html` da **raiz** do projeto aponta para `/src/main.tsx`. Navegadores (e o GitHub Pages) **não executam `.tsx` diretamente**.

Você precisa publicar o arquivo **compilado** `dist/index.html`, que já contém todo o React, Three.js e CSS embutidos inline dentro de um único arquivo HTML.

---

## 🚀 Como Publicar no GitHub Pages (3 Formas)

### Opção 1 — Sem instalar nada (direto pelo navegador!)
1. Abra o jogo no preview desta plataforma.
2. Clique no botão verde **Lab 2.1** (no topo ou na tela inicial).
3. No rodapé do modal, clique em **"Baixar index.html pronto (GitHub Pages)"**.
4. No seu repositório **`Zyro`**, substitua o arquivo `toys/kids/esc-esc/index.html` pelo `index.html` que acabou de baixar e faça commit!

### Opção 2 — Compilando no seu computador (1 arquivo final)
```bash
npm install
npm run build
node scripts/verify-build.mjs
```
Copie **apenas** o arquivo gerado `dist/index.html` para o seu repositório:
```text
Zyro/toys/kids/esc-esc/index.html
```
Faça `git add`, `git commit` e `git push`.

### Opção 3 — Deploy Automático com GitHub Actions
Este projeto já inclui o workflow `.github/workflows/deploy-pages.yml`. Se você subir o projeto inteiro em um repositório próprio no GitHub:
1. Vá em **Settings → Pages → Build and deployment → Source**.
2. Selecione **GitHub Actions**.
3. A cada `push` na branch `main`, o GitHub executa `npm ci && npm run build` automaticamente e publica o `dist/index.html` pronto!
