import type { CharEntity, NpcMemory, SolidBox, SoundStimulus, SpotEntity } from './types';
import { hasLineOfSight } from './navigation';

export function createInitialMemory(id: number): NpcMemory {
  return {
    burnedSpotIdxs: new Set<number>(),
    lastSpotIdx: null,
    lastHeardX: 0,
    lastHeardZ: 0,
    suspicionTimer: 0,
    avoidSideSign: id % 2 === 0 ? 1 : -1,
    stuckTimer: 0,
    prevX: 0,
    prevZ: 0,
  };
}

/**
 * Layer 1 — Visual Perception (Vision cone + mobile vendor cover + building occlusion).
 */
export function canSeekerSee(
  seeker: CharEntity,
  target: CharEntity,
  solids: SolidBox[],
  targetInVendorCover: boolean
): boolean {
  if (!target.vis) return false;
  if (targetInVendorCover) return false;

  const dx = target.x - seeker.x;
  const dz = target.z - seeker.z;
  const d = Math.hypot(dx, dz);
  if (d >= 11.2) return false;

  // Immediate close proximity behind/beside seeker (< 1.8m) counts as spotted
  const inCone = d < 1.8 || (Math.sin(seeker.a) * dx + Math.cos(seeker.a) * dz) / (d || 1) > Math.cos(0.9);
  if (!inCone) return false;

  return hasLineOfSight(seeker.x, seeker.z, target.x, target.z, solids);
}

/**
 * Layer 2 — Acoustic Perception:
 * Propagates barks, whistles and soccer ball kicks into NPC memory.
 */
export function notifyAcousticStimulus(
  stimulus: SoundStimulus,
  seeker: CharEntity,
  allChars: CharEntity[],
  spots: SpotEntity[]
): void {
  // If NPC is seeking and hears the noise within hearing radius, update acoustic memory
  if (seeker.id !== 0) {
    const distToSeeker = Math.hypot(stimulus.x - seeker.x, stimulus.z - seeker.z);
    if (distToSeeker < stimulus.radius + 26) {
      seeker.mem.lastHeardX = stimulus.x;
      seeker.mem.lastHeardZ = stimulus.z;
      seeker.mem.suspicionTimer = stimulus.source === 'ball' ? 9 : 12;

      // Mark closest uninspected spot near the noise as hot so seeker pivots smoothly
      let bestSpot: SpotEntity | null = null;
      let bestD = 15;
      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        if (s.done) continue;
        const d = Math.hypot(s.x - stimulus.x, s.z - stimulus.z);
        if (d < bestD) {
          bestD = d;
          bestSpot = s;
        }
      }
      if (bestSpot) {
        bestSpot.hot = true;
        // Redirect seeker if it isn't already right next to its current target
        if (!seeker.tgt || Math.hypot(seeker.tgt.x - seeker.x, seeker.tgt.z - seeker.z) > 6) {
          seeker.tgt = bestSpot;
        }
      }
    }
  }

  // Layer 3 — Contextual reaction for hidden NPCs:
  // If a dog barks right next to a cautious/strategic NPC, shorten its relocate timer so it slips away
  if (stimulus.source === 'bark') {
    for (let i = 1; i < allChars.length; i++) {
      const p = allChars[i];
      if (p.st !== 'hide' || p.id === seeker.id) continue;
      const dist = Math.hypot(p.x - stimulus.x, p.z - stimulus.z);
      if (dist < 11 && (p.archetype === 'sombra' || p.archetype === 'estrategista' || p.archetype === 'parceiro')) {
        p.rl = Math.min(p.rl, 3.2);
      }
    }
  }
}

/**
 * Layer 3 — Behavioral Memory + Archetype-Based Spot Selection.
 * Each child evaluates available spots according to personality, burned spots, seeker & dog positions.
 */
export function pickSpotForNpc(
  npc: CharEntity,
  spots: SpotEntity[],
  seeker: CharEntity,
  dogs: { x: number; z: number }[]
): SpotEntity | null {
  const available = spots.filter((s) => !s.hider);
  if (available.length === 0) return null;

  let bestSpot = available[0];
  let bestScore = -1e9;

  for (let i = 0; i < available.length; i++) {
    const s = available[i];
    let score = Math.random() * 14; // organic variety

    const distToPique = Math.hypot(s.x, s.z);
    const distToSeeker = Math.hypot(s.x - seeker.x, s.z - seeker.z);
    const distFromSelf = Math.hypot(s.x - npc.x, s.z - npc.z);

    // Behavioral memory: strongly avoid repeating the exact last spot or burned spots
    if (npc.mem.lastSpotIdx === s.idx) score -= 28;
    if (npc.mem.burnedSpotIdxs.has(s.idx)) score -= 34;

    // General survival: prefer spots not right on top of seeker
    score += Math.min(24, distToSeeker * 0.65);
    score -= distFromSelf * 0.14;

    switch (npc.archetype) {
      case 'velocista':
        // Biel: medium distance to Pique for fast breakout runs
        score += distToPique > 10 && distToPique < 24 ? 14 : 0;
        break;
      case 'sombra':
        // Malu: strongly prefers closed cover away from center streets
        if (s.part) score -= 24;
        if (Math.abs(s.x) > 8 && Math.abs(s.z) > 8) score += 16;
        break;
      case 'heroi':
        // Dudu & Gui: stay within striking range of Pique (11m..23m) for "Salve Todos!"
        score += distToPique >= 10 && distToPique <= 23 ? 18 : -6;
        if (s.part) score -= 8;
        break;
      case 'estrategista':
        // Lia: hates partial cover, picks opposite quadrant from seeker
        if (s.part) score -= 35;
        if (s.x * seeker.x <= 0 || s.z * seeker.z <= 0) score += 14;
        break;
      case 'parceiro':
        // Cauã: avoids dogs' current patrol positions
        for (let d = 0; d < dogs.length; d++) {
          const dd = Math.hypot(s.x - dogs[d].x, s.z - dogs[d].z);
          if (dd < 14) score -= 18;
        }
        break;
      case 'provocador':
        // Nina & Téo: love being near fairground (z < 0) or main street
        if (s.z < -4 && Math.abs(s.x) < 16) score += 15;
        break;
      case 'camuflado':
        // Rafa & Gabi: love bushes (t===4) and potted plants (t===0), hate muretas
        if (s.t === 4 || s.t === 0) score += 20;
        if (s.part) score -= 26;
        break;
    }

    if (score > bestScore) {
      bestScore = score;
      bestSpot = s;
    }
  }

  npc.mem.lastSpotIdx = bestSpot.idx;
  return bestSpot;
}

/**
 * Seeker NPC Target Selection using 3-layer perception (hot acoustic spots, suspicion area, proximity).
 */
export function pickNextSearchTarget(seeker: CharEntity, spots: SpotEntity[]): SpotEntity | null {
  let best: SpotEntity | null = null;
  let bestCost = 1e9;

  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    if (s.done) continue;

    let cost = Math.hypot(s.x - seeker.x, s.z - seeker.z) + Math.random() * 22;
    if (s.hot) cost -= 48;

    // Acoustic memory bias: favor spots near the last heard sound
    if (seeker.mem.suspicionTimer > 0) {
      const distToSound = Math.hypot(s.x - seeker.mem.lastHeardX, s.z - seeker.mem.lastHeardZ);
      if (distToSound < 16) {
        cost -= 32;
      }
    }

    // Archetype nuance when NPC is seeker
    if (seeker.archetype === 'estrategista' && !s.part) {
      cost -= 6; // checks closed cover methodically
    }

    if (cost < bestCost) {
      bestCost = cost;
      best = s;
    }
  }
  return best;
}

/**
 * Coordinated "Salve Todos!" check:
 * Ensures at most ONE NPC runs for a heroic rescue at a time (prevents redundant simultaneous rescues).
 */
export function shouldAttemptCoordinatedRescue(
  npc: CharEntity,
  seeker: CharEntity,
  allChars: CharEntity[],
  jailCount: number,
  salveTodosEnabled: boolean
): boolean {
  if (!salveTodosEnabled || jailCount < 1) return false;
  if (npc.boldness < 0.72) return false;

  // Check if another NPC is already attempting a rescue right now
  for (let i = 1; i < allChars.length; i++) {
    if (allChars[i].st === 'rescue') return false;
  }

  const seekerDistFromPique = Math.hypot(seeker.x, seeker.z);
  const npcDistFromPique = Math.hypot(npc.x, npc.z);

  // Only attempt if seeker is far enough from the Pique that the rescue is tactically viable
  const minSeekerGap = jailCount >= 2 ? 17 : 23;
  if (seekerDistFromPique < minSeekerGap) return false;
  if (npcDistFromPique > seekerDistFromPique + 3) return false;

  const chancePerTick = npc.archetype === 'heroi' ? 0.008 : 0.003;
  return Math.random() < chancePerTick;
}
