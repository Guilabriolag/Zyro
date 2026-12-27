import { FRIENDS_DATA } from '../data/gameIdeas';
import type { Char, Dog, Spot } from './types';

/**
 * Decisões dos NPCs: onde se esconder, onde procurar e o que lembrar.
 * Regras locais e baratas (nada de IA externa): cada criança pontua os esconderijos
 * livres com o seu próprio gosto + bom senso comum + memória das últimas rodadas.
 */

export interface BrainCtx {
  dogs: Dog[];
  seeker: () => Char;
  searching: () => boolean;
  night: () => boolean;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Quanto maior, mais o acaso pesa na escolha do esconderijo. */
const TEMPERATURE = 6;

/** Gosto pessoal por um esconderijo — coerente com o "jeito" de cada um na tela da Turma. */
function taste(id: number, s: Spot, c: BrainCtx): number {
  const dPique = Math.hypot(s.x, s.z);
  switch (id) {
    case 1: // Biel, velocista: longe — confia na corrida até o pique
      return dPique * 0.22;
    case 2: // Malu, ninja: coladinha nas casas
      return s.i < 16 ? 7 : 0;
    case 3: // Dudu, rei do Salve Todos: perto do pique, pronto para o resgate
      return -dPique * 0.28;
    case 4: // Lia, estrategista: reaproveita lugares que o procurador já olhou
      return s.done ? 12 : 0;
    case 5: {
      // Cauã, amigo do Caramelo: sabe por onde os cães farejam e fica longe
      let dd = 99;
      for (const d of c.dogs) dd = Math.min(dd, Math.hypot(s.x - d.x, s.z - d.z));
      return Math.min(dd, 25) * 0.4;
    }
    case 6: // Nina, DJ da feirinha
      return -Math.hypot(s.x, s.z + 9.5) * 0.3;
    case 7: // Téo, fã de pipoca: perto da rua, por onde passa o pipoqueiro
      return -Math.min(Math.abs(s.x), Math.abs(s.z)) * 0.5;
    case 8: // Rafa, camuflado: vasos e arbustos
      return s.t === 0 || s.t === 4 ? 7 : 0;
    case 9: // Gabi, fantasma da noite: no escuro arrisca até mureta
      return c.night() ? dPique * 0.2 + (s.part ? 16 : 0) : dPique * 0.12;
    case 10: // Gui, criador da praça: conhece os cantos do centro
      return s.i >= 16 ? 6 : 0;
    default:
      return 0;
  }
}

/** Escolhe um esconderijo livre para `p`. */
export function pickSpot(p: Char, free: Spot[], c: BrainCtx): Spot | null {
  if (!free.length) return null;
  const caution = 1 - (FRIENDS_DATA[p.id]?.boldness ?? 0.7);
  const searching = c.searching();
  const sk = c.seeker();
  // Nota de cada esconderijo e sorteio ponderado (softmax): o gosto é tendência, não regra.
  const scores: number[] = [];
  let top = -1e9;
  for (const s of free) {
    let sc = taste(p.id, s, c);
    if (searching) {
      // trocando de lugar no meio da rodada: longe do procurador, sem atravessar o bairro inteiro
      sc += Math.min(Math.hypot(s.x - sk.x, s.z - sk.z), 30) * (0.15 + caution * 0.5);
      sc -= Math.hypot(s.x - p.x, s.z - p.z) * 0.25;
    }
    if (s.part) sc -= 4 + caution * 14; // mureta é cobertura parcial: os cautelosos evitam
    sc -= (p.burn.get(s) || 0) * 30; // memória: foi achado aqui nas últimas rodadas
    scores.push(sc);
    if (sc > top) top = sc;
  }
  let total = 0;
  for (let i = 0; i < scores.length; i++) total += scores[i] = Math.exp((scores[i] - top) / TEMPERATURE);
  let r = Math.random() * total;
  for (let i = 0; i < scores.length; i++) if ((r -= scores[i]) <= 0) return free[i];
  return free[free.length - 1];
}

/** Próximo esconderijo que um procurador NPC vai conferir. */
export function pickSearchTarget(p: Char, spots: Spot[]): Spot | null {
  let best: Spot | null = null;
  let b = 1e9;
  for (const s of spots) {
    if (s.done) continue;
    // perto primeiro, com acaso; pista de latido/assobio pesa muito; palpite de rodadas anteriores pesa um pouco
    const score = Math.hypot(s.x - p.x, s.z - p.z) + rnd(0, 30) - (s.hot ? 45 : 0) - (p.hunch.get(s) || 0) * 9;
    if (score < b) {
      b = score;
      best = s;
    }
  }
  return best;
}

/** Guarda uma lembrança por `rounds` rodadas. */
export function remember(mem: Map<Spot, number>, s: Spot, rounds = 2) {
  mem.set(s, rounds);
}

/** Chamado a cada nova rodada: as lembranças vão se apagando. */
export function fade(mem: Map<Spot, number>) {
  mem.forEach((v, k) => {
    if (v <= 1) mem.delete(k);
    else mem.set(k, v - 1);
  });
}
