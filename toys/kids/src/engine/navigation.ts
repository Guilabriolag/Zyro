import * as THREE from 'three';
import type { CharEntity, SolidBox, TreeCanopyRef } from './types';

const WORLD_LIMIT = 59.5;
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function collidesWithSolids(
  x: number,
  z: number,
  solids: SolidBox[],
  radius: number = 0.5,
  ignoreSpotCoords?: { x: number; z: number } | null
): boolean {
  for (let i = 0; i < solids.length; i++) {
    const b = solids[i];
    if (
      ignoreSpotCoords &&
      b.kind === 'spot' &&
      Math.abs(b.x - ignoreSpotCoords.x) < 0.25 &&
      Math.abs(b.z - ignoreSpotCoords.z) < 0.25
    ) {
      continue;
    }
    if (Math.abs(x - b.x) < b.hw + radius && Math.abs(z - b.z) < b.hd + radius) {
      return true;
    }
  }
  return false;
}

/**
 * Moves a character toward (tx, tz) with obstacle collision & local angular steering
 * so NPCs smoothly walk around houses, bandstand, trees and fairground stalls.
 */
export function steerMove(
  actor: CharEntity,
  tx: number,
  tz: number,
  speed: number,
  dt: number,
  solids: SolidBox[],
  ignoreSpotCoords?: { x: number; z: number } | null,
  arriveRadius: number = 0.55
): boolean {
  const dx = tx - actor.x;
  const dz = tz - actor.z;
  const dist = Math.hypot(dx, dz);
  if (dist < arriveRadius) return true;

  const step = Math.min(speed * dt, dist);
  const desiredAngle = Math.atan2(dx, dz);
  const lookAhead = Math.max(0.85, step * 2.5);

  // Check if stuck (moved very little over 0.7s) -> flip preferred detour side
  const movedSinceCheck = Math.hypot(actor.x - actor.mem.prevX, actor.z - actor.mem.prevZ);
  actor.mem.stuckTimer += dt;
  if (actor.mem.stuckTimer > 0.65) {
    if (movedSinceCheck < 0.35) {
      actor.mem.avoidSideSign = -actor.mem.avoidSideSign;
    }
    actor.mem.prevX = actor.x;
    actor.mem.prevZ = actor.z;
    actor.mem.stuckTimer = 0;
  }

  const side = actor.mem.avoidSideSign || 1;
  // Candidate steering offsets: straight, then slight/medium/wide detours favoring current side
  const offsets = [0, 0.65 * side, -0.65 * side, 1.2 * side, -1.2 * side, 1.85 * side, -1.85 * side];

  let chosenAngle = desiredAngle;
  let foundClear = false;

  for (let i = 0; i < offsets.length; i++) {
    const ang = desiredAngle + offsets[i];
    const probeX = actor.x + Math.sin(ang) * lookAhead;
    const probeZ = actor.z + Math.cos(ang) * lookAhead;
    if (!collidesWithSolids(probeX, probeZ, solids, 0.48, ignoreSpotCoords)) {
      chosenAngle = ang;
      foundClear = true;
      break;
    }
  }

  const vx = Math.sin(chosenAngle) * step;
  const vz = Math.cos(chosenAngle) * step;

  let nx = actor.x + vx;
  let nz = actor.z + vz;

  // Axis-separated fallback collision resolution (never clip into houses)
  if (!foundClear || collidesWithSolids(nx, nz, solids, 0.46, ignoreSpotCoords)) {
    const xBlocked = collidesWithSolids(nx, actor.z, solids, 0.46, ignoreSpotCoords);
    const zBlocked = collidesWithSolids(actor.x, nz, solids, 0.46, ignoreSpotCoords);
    if (xBlocked) nx = actor.x;
    if (zBlocked) nz = actor.z;
  }

  actor.x = cl(nx, -WORLD_LIMIT, WORLD_LIMIT);
  actor.z = cl(nz, -WORLD_LIMIT, WORLD_LIMIT);

  // Smooth facing rotation toward actual motion
  const movedX = actor.x - (nx - vx);
  const movedZ = actor.z - (nz - vz);
  if (Math.hypot(movedX, movedZ) > 0.002) {
    actor.a = chosenAngle;
  } else {
    actor.a = desiredAngle;
  }

  return Math.hypot(tx - actor.x, tz - actor.z) < arriveRadius;
}

/**
 * Simple obstacle-aware walking for non-CharEntity actors (dogs & shoppers).
 */
export function steerSimpleActor(
  actor: { x: number; z: number; a?: number },
  tx: number,
  tz: number,
  speed: number,
  dt: number,
  solids: SolidBox[]
): boolean {
  const dx = tx - actor.x;
  const dz = tz - actor.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.45) return true;

  const step = Math.min(speed * dt, dist);
  const ang = Math.atan2(dx, dz);
  const vx = Math.sin(ang) * step;
  const vz = Math.cos(ang) * step;

  let nx = actor.x + vx;
  let nz = actor.z + vz;
  if (collidesWithSolids(nx, actor.z, solids, 0.42)) nx = actor.x;
  if (collidesWithSolids(actor.x, nz, solids, 0.42)) nz = actor.z;

  actor.x = cl(nx, -WORLD_LIMIT, WORLD_LIMIT);
  actor.z = cl(nz, -WORLD_LIMIT, WORLD_LIMIT);
  actor.a = ang;

  // If completely blocked on both axes, consider arrived so actor picks a new destination
  if (nx === actor.x && nz === actor.z) return true;
  return Math.hypot(tx - actor.x, tz - actor.z) < 0.5;
}

/**
 * 2D Segment vs AABB intersection test for real Line-of-Sight occlusion
 * (prevents seekers from seeing players through houses or the central bandstand).
 */
function segmentIntersectsBox(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  b: SolidBox
): boolean {
  const minX = b.x - b.hw;
  const maxX = b.x + b.hw;
  const minZ = b.z - b.hd;
  const maxZ = b.z + b.hd;

  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dz = z2 - z1;

  const checks: [number, number][] = [
    [-dx, x1 - minX],
    [dx, maxX - x1],
    [-dz, z1 - minZ],
    [dz, maxZ - z1],
  ];

  for (let i = 0; i < 4; i++) {
    const [p, q] = checks[i];
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

export function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  solids: SolidBox[]
): boolean {
  for (let i = 0; i < solids.length; i++) {
    const b = solids[i];
    if (!b.blocksSight) continue;
    if (segmentIntersectsBox(x1, z1, x2, z2, b)) return false;
  }
  return true;
}

/**
 * Pulls the camera smoothly closer to the player if a house sits between them,
 * preventing the camera from clipping inside buildings.
 */
export function resolveCameraObstacles(
  playerX: number,
  playerZ: number,
  desiredCam: THREE.Vector3,
  solids: SolidBox[]
): void {
  const dx = desiredCam.x - playerX;
  const dz = desiredCam.z - playerZ;
  const totalDist = Math.hypot(dx, dz);
  if (totalDist < 2) return;

  // Sample 5 points along the camera boom; if a house blocks, pull camera forward
  for (let step = 1; step <= 5; step++) {
    const frac = step / 5;
    const sx = playerX + dx * frac;
    const sz = playerZ + dz * frac;
    let blocked = false;
    for (let i = 0; i < solids.length; i++) {
      const b = solids[i];
      if (b.kind !== 'house') continue;
      if (Math.abs(sx - b.x) < b.hw + 0.65 && Math.abs(sz - b.z) < b.hd + 0.65) {
        blocked = true;
        break;
      }
    }
    if (blocked) {
      const safeFrac = Math.max(0.32, (step - 0.85) / 5);
      desiredCam.x = playerX + dx * safeFrac;
      desiredCam.z = playerZ + dz * safeFrac;
      desiredCam.y = Math.max(3.2, desiredCam.y * (0.72 + 0.28 * safeFrac));
      return;
    }
  }
}

/**
 * Makes tree canopies translucent when they stand between the camera and the player.
 */
export function updateTreeOcclusion(
  playerX: number,
  playerZ: number,
  camPos: THREE.Vector3,
  trees: TreeCanopyRef[]
): void {
  const segX = camPos.x - playerX;
  const segZ = camPos.z - playerZ;
  const segLenSq = segX * segX + segZ * segZ || 1;

  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i];
    const t = cl(((tr.x - playerX) * segX + (tr.z - playerZ) * segZ) / segLenSq, 0, 1);
    const closestX = playerX + segX * t;
    const closestZ = playerZ + segZ * t;
    const dist = Math.hypot(tr.x - closestX, tr.z - closestZ);
    const shouldFade = t > 0.08 && t < 0.95 && dist < 2.6;
    const targetOpacity = shouldFade ? 0.34 : 1.0;

    for (let m = 0; m < tr.materials.length; m++) {
      const mat = tr.materials[m];
      if (Math.abs(mat.opacity - targetOpacity) > 0.02) {
        mat.transparent = targetOpacity < 0.99;
        mat.opacity = targetOpacity;
      }
    }
  }
}
