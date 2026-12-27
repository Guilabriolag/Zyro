import type { Char, Dog, Spot, ToastKind } from './types';

export interface TutScene {
  t: string;
  d: number;
  /** câmera: [px,py,pz, lx,ly,lz] fixo, função, ou seguir personagem f com offset o */
  c: number[] | (() => number[]) | { f: number; o: number[] };
  hl?: [number, number] | number;
  en?: () => void;
  run?: (dt: number) => void;
  at?: [number, () => void][];
}

export interface Episode {
  n: string;
  icon: string;
  cone?: boolean;
  s: TutScene[];
}

export interface PracStep {
  t: string;
  g?: () => [number, number];
  en?: () => void;
  ok: () => boolean;
}

/** Tudo que os roteiros precisam do motor (o tutorial roda no jogo real). */
export interface TutCtx {
  S: { ph: string; jail: Char[]; jc: number; yaw: number };
  P: Char[];
  me: Char;
  spots: Spot[];
  dogs: Dog[];
  ball: { x: number; z: number; vx: number; vz: number };
  tr(sk: number, ph: string, o?: string): void;
  claim(i: number, si: number, off: number): void;
  hideAt(i: number, si: number): void;
  hideMe(si: number): void;
  pego(p: Char): void;
  over(h: Char, seeker: Char): void;
  act(): void;
  walk(o: { x: number; z: number; a?: number }, tx: number, tz: number, sp: number, dt: number): boolean;
  setTod(i: number): void;
  spawnEv(): void;
  toast(t: string, ms?: number, kind?: ToastKind): void;
  befriend(d: Dog): void;
  ping(x: number, z: number, color: number, max?: number): void;
  whistleFx(): void;
  kickFx(): void;
  pracTime(): number;
  pracYaw0(): number;
}

export function buildEpisodes(g: TutCtx): Episode[] {
  const { S, P, me, spots, dogs } = g;
  const at = (si: number): [number, number] => [spots[si].x, spots[si].z];

  return [
    {
      n: '1 · Visão geral do jogo',
      icon: '👀',
      s: [
        {
          t: 'Um procurador e dez escondidos. O procurador fica no pique (círculo amarelo) e conta até 30.',
          d: 4.5,
          c: [0, 34, 26, 0, 0, -2],
          hl: [0, 0],
          en: () => g.tr(1, 'tut', 'all'),
        },
        { t: 'Enquanto ele conta, todos correm para um esconderijo. É a hora de escolher bem.', d: 4.5, c: [0, 42, 10, 0, 0, -2] },
        {
          t: 'Acabou a contagem: o procurador sai para inspecionar os esconderijos.',
          d: 6,
          c: { f: 1, o: [0, 13, 12] },
          en: () => {
            S.ph = 'search';
          },
        },
        { t: 'Achou 3 em sequência? O primeiro achado vira o próximo procurador. É o rodízio!', d: 4, c: [0, 46, 20, 0, 0, 0] },
      ],
    },
    {
      n: '2 · Esconderijos',
      icon: '🪴',
      s: [16, 18, 19, 20, 21].map((si, k) => ({
        t:
          ['Arbusto', 'Vaso de planta', 'Barril', 'Caixote', 'Caçamba'][k] +
          ': o amigo corre até ele e desaparece de vista. O procurador precisa chegar perto e inspecionar.',
        d: 4,
        c: () => [spots[si].x + 6, 6, spots[si].z + 9, spots[si].x, 1, spots[si].z],
        hl: at(si),
        en: () => {
          if (k === 0) g.tr(1, 'tut');
          g.claim(2 + k, si, 5);
        },
      })),
    },
    {
      n: '3 · Cobertura parcial',
      icon: '🧱',
      cone: true,
      s: [
        {
          t: 'A mureta é cobertura parcial: o amigo fica atrás dela, mas continua visível.',
          d: 3.8,
          c: [-8, 7, 19, -8, 1, 8],
          hl: at(17),
          en: () => {
            g.tr(1, 'tut');
            g.claim(2, 17, 5);
          },
        },
        {
          t: 'Se ele entrar no campo de visão do procurador (cone amarelo), é achado sem precisar inspecionar.',
          d: 6,
          c: [2, 12, 16, -8, 1, 12],
          en: () => {
            S.ph = 'search';
            P[1].x = -8;
            P[1].z = 24;
            P[1].a = Math.PI;
            P[1].tgt = spots[17];
          },
        },
        { t: 'Prefira esconderijos fechados quando o procurador estiver perto.', d: 3, c: [0, 36, 26, 0, 0, -2] },
      ],
    },
    {
      n: '4 · Você se esconde',
      icon: '🙈',
      s: [
        {
          t: 'Quando outro é o procurador, você corre até um esconderijo e toca em ESCONDER-SE.',
          d: 3.4,
          c: { f: 0, o: [0, 12, 12] },
          hl: at(18),
          en: () => g.tr(1, 'tut', 'me'),
          run: (dt) => {
            g.walk(me, 8, -3.3, 6, dt);
          },
        },
        { t: 'Escondido! Ninguém te vê. Fique quieto até o procurador passar.', d: 3, c: [8, 7, 6, 8, 1, -5], hl: at(18), en: () => g.hideMe(18) },
        {
          t: 'Quer trocar de lugar? Toque em SAIR e corra para outro esconderijo.',
          d: 4.6,
          c: { f: 0, o: [0, 12, 12] },
          hl: at(19),
          en: () => g.act(),
          run: (dt) => {
            g.walk(me, -7.3, -5.3, 6, dt);
          },
        },
        {
          t: 'E se esconde de novo. Pode repetir quantas vezes quiser; os amigos também fazem isso.',
          d: 3.2,
          c: [-9, 7, 3, -9, 1, -7],
          hl: at(19),
          en: () => g.hideMe(19),
        },
      ],
    },
    {
      n: '5 · Procurar e inspecionar',
      icon: '🔎',
      s: [
        {
          t: 'O procurador vai até um esconderijo e INSPECIONA. No vaso não há ninguém: fica marcado com um cone cinza.',
          d: 3.8,
          c: { f: 1, o: [5, 10, 12] },
          hl: at(18),
          en: () => {
            g.tr(1, 'search');
            P[1].x = 0;
            P[1].z = -4;
            g.hideAt(2, 19);
            P[1].tgt = spots[18];
          },
        },
        {
          t: 'No barril tem alguém! O amigo é ACHADO.',
          d: 4.8,
          c: { f: 1, o: [0, 10, 12] },
          hl: at(19),
          en: () => {
            P[1].tgt = spots[19];
          },
        },
        { t: 'Conta 1 de 3 em sequência. Agora o amigo precisa correr até o pique.', d: 3.4, c: [0, 30, 18, -3, 0, -2], hl: [0, 0] },
      ],
    },
    {
      n: '6 · Pique e sequência',
      icon: '🟡',
      cone: true,
      s: [
        {
          t: 'Achado! Quem é achado corre sozinho até o pique (círculo amarelo) para se salvar.',
          d: 4.6,
          c: [4, 24, 20, 3, 0, -3],
          hl: [0, 0],
          en: () => {
            g.tr(1, 'search');
            g.hideAt(2, 18);
            P[1].x = 4;
            P[1].z = -9;
            P[1].tgt = spots[18];
          },
        },
        { t: 'Chegou antes de ser alcançado: está salvo, e a sequência zera.', d: 2.6, c: [4, 24, 20, 3, 0, -3] },
        {
          t: 'Se o procurador alcançar o amigo antes do pique, ele é pego e fica preso.',
          d: 4.8,
          c: [-12, 12, 8, -12, 0, -6],
          hl: 3,
          en: () => {
            S.jail = [];
            g.hideAt(3, 21);
            P[1].x = -11;
            P[1].z = -3;
            P[1].tgt = spots[21];
          },
          at: [
            [
              2.2,
              () => {
                if (P[3].st === 'found') {
                  P[1].x = P[3].x + 0.7;
                  P[1].z = P[3].z + 0.7;
                }
              },
            ],
          ],
        },
        {
          t: 'Achar 3 em sequência, sem ninguém se salvar no meio: o PRIMEIRO achado bate cara e vira o procurador.',
          d: 7,
          c: [0, 36, 22, 0, 0, -3],
          hl: 4,
          en: () => {
            S.jail = [];
            S.jc = 0;
            g.hideAt(4, 16);
            g.hideAt(5, 20);
            g.hideAt(6, 17);
          },
          at: [
            [0.4, () => (g.over(P[4], P[1]), g.pego(P[4]))],
            [1.8, () => (g.over(P[5], P[1]), g.pego(P[5]))],
            [3.2, () => (g.over(P[6], P[1]), g.pego(P[6]))],
            [4.2, () => g.toast(`3 em sequência! ${P[4].nm} bate cara e será o próximo procurador.`, 2600, 'warn')],
          ],
        },
      ],
    },
    {
      n: '7 · Cachorros e pistas',
      icon: '🐕',
      s: [
        {
          t: 'Dois cachorros circulam pelo bairro. Quando farejam alguém por perto, latem, mas não dizem onde.',
          d: 5.5,
          c: () => [dogs[0].x + 4, 6, dogs[0].z + 8, dogs[0].x, 1, dogs[0].z],
          en: () => {
            g.tr(1, 'search');
            g.hideAt(2, 19);
            P[1].x = 6;
            P[1].z = -2;
            P[1].tgt = spots[22];
            const d = dogs[0];
            d.x = d.tx = -3;
            d.z = d.tz = -4;
            d.w = 9;
            d.cd = 0.8;
            d.friend = 0;
            dogs[1].x = 40;
            dogs[1].z = 40;
          },
        },
        {
          t: 'O latido é uma pista: o procurador também ouve e vai conferir a região.',
          d: 6,
          c: { f: 1, o: [0, 12, 12] },
          en: () => {
            P[1].tgt = null;
          },
        },
        {
          t: 'Esconderijos ocupados também balançam de vez em quando. Observe com atenção!',
          d: 4.4,
          c: [14, 5, 14, 14, 1, 6],
          hl: at(20),
          en: () => {
            g.tr(1, 'search');
            g.hideAt(3, 20);
            P[1].x = -20;
            P[1].z = -4;
            P[1].tgt = spots[23];
          },
          at: [
            [0.3, () => (spots[20].wob = 1.4)],
            [2.4, () => (spots[20].wob = 1.4)],
          ],
        },
      ],
    },
    {
      n: '8 · Horários e eventos',
      icon: '🌇',
      s: [
        {
          t: 'O horário muda a cada rodada: manhã…',
          d: 2.6,
          c: [0, 36, 26, 0, 0, 0],
          en: () => {
            g.tr(1, 'tut');
            g.setTod(0);
          },
        },
        { t: '…tardezinha…', d: 2.6, c: [0, 36, 26, 0, 0, 0], en: () => g.setTod(1) },
        { t: '…e noite: postes e janelas acesos, vagalumes e a lanterna do procurador.', d: 3.6, c: [0, 30, 22, 0, 0, 0], en: () => g.setTod(2) },
        {
          t: 'Eventos passam pela rua: sorveteiro com jingle, pipoqueiro buzinando, algodão doce. Andar colado ao carrinho te esconde do procurador!',
          d: 8,
          c: [-10, 5, 12, 0, 1, 0],
          en: () => {
            g.setTod(0);
            g.spawnEv();
          },
          at: [[3.5, () => g.spawnEv()]],
        },
      ],
    },
    {
      n: '9 · Novidades 2.0',
      icon: '✨',
      s: [
        {
          t: 'SALVE TODOS! Com amigos presos no pique, alguém livre corre até o círculo amarelo e liberta a turma inteira.',
          d: 6.5,
          c: [0, 24, 19, 0, 0, -1],
          hl: [0, 0],
          en: () => {
            g.tr(1, 'search');
            g.pego(P[2]);
            g.pego(P[3]);
            S.jail = [P[2], P[3]];
            P[1].x = -36;
            P[1].z = -30;
            P[1].tgt = spots[1];
            const r = P[4];
            r.st = 'rescue';
            r.hid = false;
            r.vis = true;
            r.m.visible = true;
            r.x = 15;
            r.z = 7;
          },
        },
        {
          t: 'Biscoito pro Caramelo: perto de um cachorro, toque em DAR BISCOITO. Ele ganha um coração e vai farejar longe do seu esconderijo.',
          d: 5.5,
          c: () => [dogs[0].x + 3, 4.5, dogs[0].z + 7, dogs[0].x, 0.8, dogs[0].z],
          en: () => {
            g.tr(1, 'search', 'me');
            g.hideMe(19);
            const d = dogs[0];
            d.x = d.tx = -5.5;
            d.z = d.tz = -4.5;
            d.w = 1.4;
            d.cd = 99;
            d.friend = 0;
            dogs[1].x = 40;
            dogs[1].z = 40;
            P[1].x = 30;
            P[1].z = 30;
            P[1].tgt = spots[1];
          },
          at: [[1.2, () => g.befriend(dogs[0])]],
        },
        {
          t: 'Escondido, você pode ASSOBIAR para provocar (vale XP). E a bola da praça faz barulho ao ser chutada: o procurador vai conferir!',
          d: 6,
          c: { f: 0, o: [2, 9, 11] },
          en: () => {
            g.ball.x = me.x + 2.2;
            g.ball.z = me.z + 1.2;
            g.ball.vx = g.ball.vz = 0;
          },
          at: [
            [0.9, () => g.whistleFx()],
            [3.2, () => g.kickFx()],
          ],
        },
      ],
    },
  ];
}

export function buildPractice(g: TutCtx): PracStep[] {
  const { S, P, me, spots } = g;
  const at = (si: number): [number, number] => [spots[si].x, spots[si].z];
  return [
    { t: 'Mova o personagem com o joystick (ou WASD) até o círculo branco.', g: () => [10, 0], ok: () => Math.hypot(me.x - 10, me.z) < 1.8 },
    { t: 'Arraste o dedo na tela (ou o mouse) para girar a câmera. Dê uma voltinha.', ok: () => Math.abs(S.yaw - g.pracYaw0()) > 1.0 },
    { t: 'Vá até o vaso (círculo branco) e toque em ESCONDER-SE.', g: () => at(18), ok: () => me.hid && me.spot === spots[18] },
    { t: 'Escondido! Agora toque em SAIR para deixar o esconderijo.', ok: () => !me.hid },
    { t: 'Trocar de lugar vale! Corra até o barril e esconda-se nele.', g: () => at(19), ok: () => me.hid && me.spot === spots[19] },
    {
      t: 'Agora você é o procurador! Vá ao vaso (círculo branco) e toque em INSPECIONAR.',
      g: () => at(18),
      en: () => {
        g.tr(0, 'search', 'me');
        me.x = 0;
        me.z = -5;
        me.a = 0;
        g.hideAt(2, 19);
        P[2].fs = 2.6;
        S.jail = [];
      },
      ok: () => spots[18].done,
    },
    { t: 'Vazio! Agora o barril: parece ter alguém. Inspecione.', g: () => at(19), ok: () => S.jail.length >= 1 || P[2].st !== 'hide' },
    { t: 'Achado! Corra atrás (segure CORRER ou Shift) antes que chegue ao pique!', g: () => [0, 0], ok: () => P[2].st !== 'found' },
    { t: 'Prática concluída! Agora é jogar de verdade. Boa sorte!', ok: () => g.pracTime() > 3.5 },
  ];
}
