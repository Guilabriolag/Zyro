# Tic-Tac 2.1 · Esconde-Esconde do Bairro

Esconde-esconde 3D de rua (React + Vite + Three.js + Tailwind). O build gera **um único arquivo HTML**
com todo o JavaScript e CSS embutidos — é esse arquivo que deve ser publicado.

## Quero só publicar

A pasta **`release/`** já traz tudo pronto, sem precisar instalar nada:

| Arquivo | O que é |
| --- | --- |
| `release/tic-tac-2.html` | **O jogo.** HTML único, pronto para o GitHub Pages. |
| `release/RELATORIO-TESTES.txt` | Resultado real da bateria automatizada rodada sobre esse mesmo arquivo. |
| `release/LEIA-ME.txt` | Passo a passo, tamanho e SHA-256 (o mesmo do relatório). |

1. Copie `release/tic-tac-2.html` para o repositório do site, por exemplo `Zyro/toys/kids/tic-tac-2.html`
   (pode renomear e colocar em qualquer pasta).
2. Commit + push.
3. Abra `https://SEU-USUARIO.github.io/Zyro/toys/kids/tic-tac-2.html`.

> **Regra de ouro:** nunca publique o `index.html` da raiz do projeto nem a pasta `src/`.
> O `index.html` da raiz aponta para `/src/main.tsx`, que o navegador não executa — resultado: tela branca.

## Desenvolver

```bash
npm install        # uma vez
npm run dev        # desenvolvimento (http://localhost:5173)
npm run build      # gera dist/index.html (arquivo único)
node scripts/make-release.mjs   # copia o build para release/ (com SHA-256)
```

### Publicação automática (opcional)

`.github/workflows/deploy-pages.yml` publica só a pasta `dist/` a cada push. Use **apenas em um
repositório dedicado ao jogo**, com *Settings → Pages → Source: GitHub Actions*. Dentro do repositório
`Zyro` isso substituiria o site inteiro pelo jogo. (Este workflow não foi executado por mim.)

### Se aparecer tela branca (ou mensagem de erro) depois de publicar

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Tela branca; no console, 404 em `/src/main.tsx` | Foi publicado o código-fonte, não o build | Publique `release/tic-tac-2.html` |
| Mensagem "Este é o index.html de desenvolvimento" | Idem (o `index.html` novo detecta e avisa) | Publique `release/tic-tac-2.html` |
| Mensagem "Seu navegador não liberou o 3D (WebGL)" | WebGL desativado/bloqueado no aparelho | Atualizar navegador, fechar abas, desligar economia de energia |
| Versão antiga continua aparecendo | Cache do GitHub Pages/navegador (até ~10 min) | Recarregar sem cache ou abrir com `?v=2` no fim da URL |

## O que mudou na 2.1 (estabilidade e inteligência)

**Estabilidade**
- **Nível por fórmula fechada.** Antes `levelFor()` usava um laço sem teto: um XP gigante no save
  (ex.: `1e300`) travava a página. Agora é uma conta direta, e todo número do save tem teto (9.999.999).
- **Save legado.** A chave antiga (`zyro_escesc_v2_stats`) é migrada uma única vez e apagada; "zerar
  progresso" e a tela de recuperação de erro limpam as duas chaves (antes o save antigo "ressuscitava").
- **Memória de GPU.** Ao desmontar o motor, além das geometrias são liberados os materiais próprios
  (56 partículas, copas, ondas, anéis). Materiais do cache compartilhado são preservados de propósito.
- **Pique.** Um herói de Salve Todos por vez (havia uma brecha no mesmo quadro).

**Inteligência dos NPCs**
- **Navegação com colisão** (`src/game/nav.ts`). Amigos, procurador, cachorros e fregueses não
  atravessam mais casas, árvores, barracas e o coreto: contornam pelas quinas, deslizam nas paredes e
  tratam obstáculos encostados como um grupo. Há uma válvula de emergência para nunca travar o jogo.
- **Memória** (`src/game/brain.ts`). Quem é achado evita aquele esconderijo por duas rodadas; o
  procurador guarda palpites de onde achou alguém.
- **Jeitos diferentes de brincar.** Cada criança pontua os esconderijos com um gosto próprio (Biel
  longe, Dudu perto do pique, Malu colada nas casas, Rafa em vasos e arbustos, Cauã longe dos cães…),
  com sorteio ponderado: é tendência, não regra. A tela **Turma** mostra o jeito de cada um.
- **Pular contagem / inspeção.** O procurador para no canto do esconderijo usado no jogo original;
  se esse canto está bloqueado, usa o canto livre mais distante do pique (corrida justa).

## Estrutura

```
index.html                 entrada de desenvolvimento (splash + detector de erro de carregamento)
release/                   build pronto para publicar + relatório de testes
src/
  main.tsx                 monta o React dentro de um ErrorBoundary
  App.tsx                  liga motor 3D ↔ interface (estado do HUD, modais, toasts)
  game/
    engine.ts              coordenador: regras da partida, câmera, entrada, loop, HUD, minimapa
    nav.ts                 navegação dos NPCs (rota por quinas, colisão, anti-travamento)
    brain.ts               decisões dos NPCs (onde esconder, onde procurar, memória)
    world.ts               cenário (praça, casas, feirinha, esconderijos) fundido em poucas malhas
    actors.ts              personagens, cachorros, bola
    tutorial.ts            roteiros dos 9 episódios e da prática guiada
    kit.ts                 primitivas 3D, cache de materiais, fusão de geometria, liberação de recursos
    types.ts               contratos entre motor e interface
  components/              Hud, Overlays (início, pausa, tutorial, prática, erros), Lab, Turma & Troféus
  state/progress.ts        salvamento (localStorage, validado, versionado, com teto), níveis
  data/gameIdeas.ts        turma, troféus, modificadores, textos do Lab
  utils/soundEngine.ts     áudio procedural (Web Audio)
scripts/
  smoke-test.mjs           bateria automatizada sobre o build (Chromium real)
  make-release.mjs         copia o build para release/
```

`engine.ts` ainda é o maior arquivo. A divisão começou pelos dois sistemas que mais vão crescer
(navegação e decisões); os próximos candidatos naturais são eventos de rua e interações (cães, bola).

## Salvamento

Chave `localStorage`: **`zyro_tictac2_save`** — JSON `{ v, stats, modifiers, muted, tutSeen }`.
Todo valor lido é validado e limitado; um save corrompido ou adulterado é saneado em vez de quebrar o
jogo. Em aba anônima / armazenamento bloqueado o jogo funciona, avisa na tela de troféus e o progresso
vale só até fechar a página.

O ZyroLog (mesma origem no GitHub Pages) **consegue** ler essa chave, mas essa leitura ainda não foi
implementada do lado dele — hoje não existe integração, só compatibilidade.

## Testes

```bash
npm i -D playwright-core && npx playwright-core install chromium-headless-shell   # uma vez
npm run build && node scripts/smoke-test.mjs
REPORT=release/RELATORIO-TESTES.txt node scripts/smoke-test.mjs   # grava o relatório
ONLY=simulação node scripts/smoke-test.mjs                        # roda só uma seção
```

O teste abre o **build de produção** servido em um subcaminho (como no GitHub Pages) e verifica:
inicialização, teclado, toque e multitoque (joystick flutuante, câmera, pinça), esconder / inspecionar /
prender / Salve Todos, pausa, os 9 episódios do tutorial **e se cada cena ainda mostra o que o texto
diz**, prática guiada, persistência, saves corrompidos e adulterados, save legado, navegação dos NPCs
(rotas, alcance dos 30 esconderijos), memória e personalidade, 25 minutos de partida simulada com
invariantes de estado e contagem quadro a quadro de NPC dentro de casa, ausência de WebGL, publicação
do `index.html` errado e abertura via `file://`.

**Limites honestos:** o celular é *emulado* (viewport, toque e densidade de pixels em Chromium, com
WebGL por software). Não foram testados aparelho físico, Safari/iOS, desempenho em GPU real nem a URL
publicada. Roteiro sugerido em um celular de verdade (2 minutos): abrir a URL publicada, jogar uma
rodada escondendo e outra procurando, girar o aparelho, trocar de app e voltar, conferir o som após o
primeiro toque.

Parâmetros de URL: `?debug=1` (expõe `window.__tt` para inspeção e simulação acelerada) e `?hq=1`
(desliga a redução automática de resolução).

## Controles

| | Celular | Teclado/mouse |
| --- | --- | --- |
| Mover | polegar na metade esquerda (o joystick nasce sob o dedo) | WASD / setas |
| Câmera | arrastar no lado direito · pinça = zoom | arrastar · roda = zoom |
| Correr | segurar **CORRER** | Shift ou Espaço |
| Ação (esconder / sair / inspecionar) | botão verde | E |
| Assobiar / Escutar | botão contextual | Q |
| Salve Todos · Biscoito · Bola | botões contextuais | F · G · B |
| Pausa / menu | ☰ | Esc |
