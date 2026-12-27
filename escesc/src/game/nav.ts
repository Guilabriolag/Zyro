import type { Solid } from './types';

/**
 * Navegação dos NPCs (crianças, cachorros, fregueses da feira).
 *
 * Antes eles andavam em linha reta até o destino e atravessavam casas, árvores e barracas.
 * Agora, em três camadas — todas baratas, sem grade nem pathfinding pesado:
 *
 *  1. Rota: se a linha até o destino cruza um obstáculo, mira a quina que dá o menor caminho.
 *     Obstáculos encostados (um esconderijo colado numa casa, uma barraca ao lado de um barril)
 *     formam um GRUPO e são contornados pela caixa envolvente do grupo — sem isso o NPC
 *     ficava em laço entre duas quinas dentro do "L".
 *  2. Colisão: o passo desliza pelas paredes (mesma regra por eixos usada pelo jogador).
 *     Quem está dentro de um obstáculo (saindo do esconderijo) pode sair dele, mas não entrar em outro.
 *  3. Válvula de segurança: preso → tenta um desvio curto; destino inalcançável → desiste;
 *     em último caso atravessa por um instante. O jogo nunca trava por causa de um NPC encurralado.
 */

export interface Mover {
  x: number;
  z: number;
  a?: number;
}

interface NavState {
  /** obstáculo sendo contornado e a quina escolhida (compromisso: não fica trocando de lado) */
  sol: Solid | null;
  fx: number;
  fz: number;
  /** destino e melhor distância já alcançada (vigia de progresso) */
  tx: number;
  tz: number;
  bestD: number;
  bestT: number;
  /** ponto intermediário atual */
  wx: number;
  wz: number;
  wt: number;
  still: number;
  tries: number;
  calm: number;
  ghost: number;
  /** último quadro em que este NPC navegou (uma pausa = viagem nova) */
  frame: number;
}

interface Cluster {
  box: Solid;
  members: Solid[];
}

export const NPC_RADIUS = 0.42;
const LIMIT = 59;

export function createNav(solids: Solid[]) {
  const R = NPC_RADIUS;
  const states = new WeakMap<object, NavState>();
  const stats = { detours: 0, escapes: 0, giveUps: 0, ghosts: 0, log: [] as string[] };
  let frame = 0;
  /** Chamar uma vez por quadro de simulação. */
  const tick = () => {
    frame++;
  };

  const inside = (x: number, z: number, s: Solid, m: number) => Math.abs(x - s.x) < s.hw + m && Math.abs(z - s.z) < s.hd + m;
  const overlap = (a: Solid, b: Solid, m: number) => Math.abs(a.x - b.x) < a.hw + b.hw + m && Math.abs(a.z - b.z) < a.hd + b.hd + m;
  const bbox = (list: Solid[]): Solid => {
    let x0 = 1e9;
    let x1 = -1e9;
    let z0 = 1e9;
    let z1 = -1e9;
    for (const s of list) {
      x0 = Math.min(x0, s.x - s.hw);
      x1 = Math.max(x1, s.x + s.hw);
      z0 = Math.min(z0, s.z - s.hd);
      z1 = Math.max(z1, s.z + s.hd);
    }
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2 };
  };

  // Grupos: obstáculos sem passagem confortável entre si (vão menor que ~60 cm úteis) viram um só para o planejamento.
  const clusters: Cluster[] = solids.map((s) => ({ box: s, members: [s] }));
  for (let merged = true; merged; ) {
    merged = false;
    outer: for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        if (overlap(clusters[i].box, clusters[j].box, 2 * R + 0.6)) {
          const members = clusters[i].members.concat(clusters[j].members);
          clusters[i] = { box: bbox(members), members };
          clusters.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }

  function blockedAt(x: number, z: number, ignore?: Solid | null) {
    for (const s of solids) if (s !== ignore && inside(x, z, s, R)) return true;
    return false;
  }

  /** O passo para (x,z) entra em algum obstáculo em que (ox,oz) ainda NÃO estava? */
  function stepBlocked(x: number, z: number, ox: number, oz: number, ignore?: Solid | null) {
    for (const s of solids) {
      if (s === ignore || !inside(x, z, s, R)) continue;
      if (!inside(ox, oz, s, R)) return true;
    }
    return false;
  }

  /** Onde o segmento A→B entra na caixa de `s` expandida por `m`: t em [0,1], ou -1 se não cruza. */
  function segT(ax: number, az: number, bx: number, bz: number, s: Solid, m: number) {
    let t0 = 0;
    let t1 = 1;
    const dx = bx - ax;
    const dz = bz - az;
    const lox = s.x - s.hw - m;
    const hix = s.x + s.hw + m;
    const loz = s.z - s.hd - m;
    const hiz = s.z + s.hd + m;
    if (Math.abs(dx) < 1e-9) {
      if (ax <= lox || ax >= hix) return -1;
    } else {
      let a = (lox - ax) / dx;
      let b = (hix - ax) / dx;
      if (a > b) [a, b] = [b, a];
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 >= t1) return -1;
    }
    if (Math.abs(dz) < 1e-9) {
      if (az <= loz || az >= hiz) return -1;
    } else {
      let a = (loz - az) / dz;
      let b = (hiz - az) / dz;
      if (a > b) [a, b] = [b, a];
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 >= t1) return -1;
    }
    return t0;
  }

  /**
   * Primeiro obstáculo cruzado pelo segmento A→B (ou null se o caminho está livre).
   * Um grupo conta como uma caixa só, a não ser que a origem ou o destino estejam dentro dela
   * (ex.: o destino é o esconderijo colado na casa) — aí valem os membros, um a um.
   */
  function firstBlock(ax: number, az: number, bx: number, bz: number, ignore?: Solid | null, skip?: Solid | null): Solid | null {
    let best: Solid | null = null;
    let bt = 2;
    const test = (s: Solid) => {
      if (s === ignore || s === skip) return;
      if (inside(ax, az, s, R) || inside(bx, bz, s, R)) return; // saindo de dentro dele / destino dentro: a colisão resolve
      const t = segT(ax, az, bx, bz, s, R);
      if (t >= 0 && t < bt) {
        bt = t;
        best = s;
      }
    };
    for (const c of clusters) {
      if (c.members.length === 1 || inside(ax, az, c.box, R) || inside(bx, bz, c.box, R)) c.members.forEach(test);
      else test(c.box);
    }
    return best;
  }

  /** Melhor quina de `s` para contornar rumo a (tx,tz): menor caminho total, sem cruzar o próprio obstáculo. */
  function corner(ox: number, oz: number, s: Solid, tx: number, tz: number, ignore?: Solid | null): [number, number] | null {
    const ex = s.hw + R + 0.3;
    const ez = s.hd + R + 0.3;
    let best: [number, number] | null = null;
    let bc = 1e9;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = s.x + sx * ex;
        const cz = s.z + sz * ez;
        const d1 = Math.hypot(cx - ox, cz - oz);
        if (d1 < 0.3) continue;
        if (Math.abs(cx) > LIMIT || Math.abs(cz) > LIMIT) continue;
        if (segT(ox, oz, cx, cz, s, R - 0.02) >= 0) continue;
        if (blockedAt(cx, cz, ignore)) continue;
        // quina com outro obstáculo no caminho custa mais (evita empate entre os dois lados)
        const cost = d1 + Math.hypot(tx - cx, tz - cz) + (firstBlock(ox, oz, cx, cz, ignore, s) ? 5 : 0);
        if (cost < bc) {
          bc = cost;
          best = [cx, cz];
        }
      }
    }
    return best;
  }

  /**
   * Saída de dentro de um grupo (ex.: deixando um esconderijo colado numa casa): quina da caixa do
   * grupo que dá o menor caminho e é alcançável sem cruzar um membro em que o NPC não está.
   */
  function exitCorner(ox: number, oz: number, g: Cluster, tx: number, tz: number, ignore?: Solid | null): [number, number] | null {
    const ex = g.box.hw + R + 0.3;
    const ez = g.box.hd + R + 0.3;
    let best: [number, number] | null = null;
    let bc = 1e9;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = g.box.x + sx * ex;
        const cz = g.box.z + sz * ez;
        if (Math.abs(cx) > LIMIT || Math.abs(cz) > LIMIT || blockedAt(cx, cz, ignore)) continue;
        if (g.members.some((m) => m !== ignore && !inside(ox, oz, m, R) && segT(ox, oz, cx, cz, m, R - 0.02) >= 0)) continue;
        const cost = Math.hypot(cx - ox, cz - oz) + Math.hypot(tx - cx, tz - cz);
        if (cost < bc) {
          bc = cost;
          best = [cx, cz];
        }
      }
    }
    return best;
  }

  /** Ponto livre sorteado dentro de um retângulo (destinos de cães e fregueses). */
  function freePoint(x0: number, x1: number, z0: number, z1: number): [number, number] {
    let x = 0;
    let z = 0;
    for (let i = 0; i < 12; i++) {
      x = x0 + Math.random() * (x1 - x0);
      z = z0 + Math.random() * (z1 - z0);
      if (!blockedAt(x, z)) break;
    }
    return [x, z];
  }

  /** Ponto livre mais próximo possível de (x,z). */
  function freeNear(x: number, z: number): [number, number] {
    for (let i = 0; i < 16 && blockedAt(x, z); i++) {
      const r = 1 + i * 0.5;
      const a = Math.random() * Math.PI * 2;
      const nx = Math.max(-LIMIT, Math.min(LIMIT, x + Math.cos(a) * r));
      const nz = Math.max(-LIMIT, Math.min(LIMIT, z + Math.sin(a) * r));
      if (!blockedAt(nx, nz)) return [nx, nz];
    }
    return [x, z];
  }

  /**
   * Dá um passo de `o` rumo a (tx,tz) desviando de obstáculos. Retorna true ao chegar
   * (ou ao desistir de um destino que fica dentro de um obstáculo).
   * `ignore`: obstáculo que é o próprio destino (o esconderijo onde vai entrar, o coreto do pique).
   */
  function nav(o: Mover, tx: number, tz: number, spd: number, dt: number, ignore?: Solid | null): boolean {
    if (Math.hypot(tx - o.x, tz - o.z) < 0.4) return true;
    let st = states.get(o);
    if (!st) {
      st = { sol: null, fx: 0, fz: 0, tx, tz, bestD: 1e9, bestT: 0, wx: 0, wz: 0, wt: 0, still: 0, tries: 0, calm: 0, ghost: 0, frame };
      states.set(o, st);
    }
    // ficou um tempo sem navegar (escondido, preso, esperando): começa uma viagem nova, sem herdar plano nem contagem
    if (frame - st.frame > 1) {
      st.sol = null;
      st.wt = 0;
      st.bestD = 1e9;
      st.bestT = 0;
      st.still = 0;
    }
    st.frame = frame;
    // destino mudou de lugar: o plano antigo não vale mais
    const jump = Math.hypot(tx - st.tx, tz - st.tz);
    if (jump > 2) {
      st.sol = null;
      st.wt = 0;
    }
    // vigia de progresso — só para destino PARADO (perseguir quem foge na mesma velocidade não é estar preso)
    if (jump > 0.05) {
      st.bestD = 1e9;
      st.bestT = 0;
    }
    st.tx = tx;
    st.tz = tz;

    let gx = tx;
    let gz = tz;
    if (st.ghost > 0) st.ghost -= dt;
    else {
      if (st.wt > 0) {
        st.wt -= dt;
        // larga o desvio ao alcançá-lo ou assim que a linha reta ficar livre
        if (Math.hypot(st.wx - o.x, st.wz - o.z) < 0.35 || !firstBlock(o.x, o.z, tx, tz, ignore)) st.wt = 0;
      }
      if (st.wt <= 0) {
        let b = firstBlock(o.x, o.z, tx, tz, ignore);
        if (!b) st.sol = null;
        else {
          // dentro de um grupo e com o destino fora dele: primeiro sai do grupo pela quina certa
          const home = clusters.find((g) => g.members.length > 1 && inside(o.x, o.z, g.box, R) && !inside(tx, tz, g.box, R));
          const out = home ? exitCorner(o.x, o.z, home, tx, tz, ignore) : null;
          if (home && out) b = home.box;
          // mantém a quina já escolhida para este obstáculo enquanto não a alcançar
          let c: [number, number] | null = b === st.sol && Math.hypot(st.fx - o.x, st.fz - o.z) > 0.35 ? [st.fx, st.fz] : out || corner(o.x, o.z, b, tx, tz, ignore);
          if (c) {
            if (b !== st.sol) stats.detours++;
            st.sol = b;
            st.fx = c[0];
            st.fz = c[1];
            // a quina pode estar atrás de outro obstáculo: contorna esse primeiro
            const b2 = firstBlock(o.x, o.z, c[0], c[1], ignore, b);
            if (b2) c = corner(o.x, o.z, b2, c[0], c[1], ignore) || c;
            st.wx = c[0];
            st.wz = c[1];
            st.wt = 2.5;
          }
        }
      }
      if (st.wt > 0) {
        gx = st.wx;
        gz = st.wz;
      }
    }

    const dx = gx - o.x;
    const dz = gz - o.z;
    const d = Math.hypot(dx, dz) || 1;
    const len = Math.min(spd * dt, d);
    let nx = o.x + (dx / d) * len;
    let nz = o.z + (dz / d) * len;
    if (st.ghost <= 0) {
      if (stepBlocked(nx, o.z, o.x, o.z, ignore)) nx = o.x;
      if (stepBlocked(o.x, nz, o.x, o.z, ignore)) nz = o.z;
      if (stepBlocked(nx, nz, o.x, o.z, ignore)) {
        nx = o.x;
        nz = o.z;
      }
    }
    nx = Math.max(-60, Math.min(60, nx));
    nz = Math.max(-60, Math.min(60, nz));
    const moved = Math.hypot(nx - o.x, nz - o.z);
    if (moved > 1e-4) o.a = Math.atan2(nx - o.x, nz - o.z);
    o.x = nx;
    o.z = nz;

    const dNow = Math.hypot(tx - o.x, tz - o.z);
    if (dNow < st.bestD - 0.5) {
      st.bestD = dNow;
      st.bestT = 0;
    } else st.bestT += dt;
    const lost = st.bestT > 5 && st.ghost <= 0;
    if (lost) {
      st.bestT = 0;
      st.sol = null;
    }

    // preso? (quase não andou em relação ao que deveria, ou anda sem chegar a lugar nenhum)
    if (moved < spd * dt * 0.25 || lost) {
      st.still += lost ? 1 : dt;
      st.calm = 0;
      if (st.still > 0.7) {
        st.still = 0;
        st.tries++;
        if (stats.log.length < 40) stats.log.push(`${lost ? 'sem-progresso' : 'parado'} #${st.tries} em (${o.x.toFixed(1)},${o.z.toFixed(1)}) → (${tx.toFixed(1)},${tz.toFixed(1)})`);
        if (blockedAt(tx, tz, ignore)) {
          // o destino está dentro de um obstáculo: chegou o mais perto que dá — desiste em vez de atravessar
          st.tries = 0;
          stats.giveUps++;
          return true;
        }
        if (st.tries >= 3) {
          st.tries = 0;
          st.wt = 0;
          st.ghost = 1.2;
          stats.ghosts++;
        } else {
          const p = freePoint(o.x - 3.5, o.x + 3.5, o.z - 3.5, o.z + 3.5);
          st.wx = p[0];
          st.wz = p[1];
          st.wt = 0.9;
          stats.escapes++;
        }
      }
    } else {
      st.still = Math.max(0, st.still - dt * 2);
      st.calm += dt;
      if (st.calm > 3) st.tries = 0;
    }
    return false;
  }

  /** O ponto fica dentro da caixa de um grupo de obstáculos encostados? (pode ser um "bolso" difícil de sair) */
  const inGroup = (x: number, z: number) => clusters.some((g) => g.members.length > 1 && inside(x, z, g.box, R));

  return { nav, tick, blockedAt, inGroup, freePoint, freeNear, stats, groups: clusters.filter((c) => c.members.length > 1).length };
}
