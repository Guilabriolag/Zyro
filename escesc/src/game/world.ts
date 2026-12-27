import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bx, cy, sp, bake, lambert, vertexMat } from './kit';
import type { Solid } from './types';

export interface Canopy {
  x: number;
  y: number;
  z: number;
  r: number;
  mat: THREE.MeshLambertMaterial;
}

export interface SpotDef {
  x: number;
  z: number;
  t: number;
  m: THREE.Group;
  sol: Solid;
}

/** Esconderijos: 0 vaso · 1 barril · 2 caixote · 3 caçamba · 4 arbusto · 5 mureta (parcial). */
function mkSpot(t: number): THREE.Group {
  const h = new THREE.Group();
  if (t === 0) {
    cy(h, 0.45, 0.35, 0.7, 0xa5693c, 0, 0.35, 0);
    for (let k = 0; k < 6; k++) sp(h, 0.34, 0x3f9a48, Math.cos(k) * 0.3, 0.95 + Math.sin(k * 2) * 0.1, Math.sin(k) * 0.3);
  } else if (t === 1) {
    cy(h, 0.6, 0.6, 1.2, 0x8a5b34, 0, 0.6, 0);
    cy(h, 0.62, 0.62, 0.1, 0x333333, 0, 0.4, 0);
    cy(h, 0.62, 0.62, 0.1, 0x333333, 0, 0.9, 0);
  } else if (t === 2) {
    bx(h, 1.3, 1.1, 1.3, 0xc79a5a, 0, 0.55, 0);
    bx(h, 1.35, 0.12, 0.3, 0x8a6a3a, 0, 0.9, 0);
    bx(h, 1, 0.9, 1, 0xd8ac6a, 1.1, 0.45, 0.5);
  } else if (t === 3) {
    bx(h, 2.6, 1.5, 1.4, 0x3f7a4a, 0, 0.85, 0);
    bx(h, 2.7, 0.15, 1.5, 0x2a5434, 0, 1.65, 0);
  } else if (t === 4) {
    sp(h, 0.8, 0x2f8a3c, 0, 0.7, 0);
    sp(h, 0.6, 0x3f9a48, 0.7, 0.5, 0.2);
    sp(h, 0.55, 0x3f9a48, -0.6, 0.5, -0.2);
  } else {
    bx(h, 3, 0.9, 0.4, 0xb8b2a4, 0, 0.45, 0);
    bx(h, 3.1, 0.12, 0.5, 0x8a8478, 0, 0.95, 0);
  }
  bake(h);
  return h;
}

/**
 * Monta o bairro (mesma planta do jogo original). Todo o cenário estático é fundido
 * em uma única malha; só ficam separados os objetos que animam (esconderijos, copas, anel do pique).
 */
export function buildWorld(sc: THREE.Scene) {
  const root = new THREE.Group();
  const solids: Solid[] = [];
  const canopies: Canopy[] = [];
  const winGeos: THREE.BufferGeometry[] = [];
  const bulbGeos: THREE.BufferGeometry[] = [];

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), lambert(0x6fb458));
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  bx(root, 8, 0.05, 120, 0x555c63, 0, 0.03, 0);
  bx(root, 120, 0.05, 8, 0x555c63, 0, 0.03, 0);
  for (let i = -55; i <= 55; i += 8) {
    bx(root, 0.25, 0.06, 3, 0xf0e6a8, 0, 0.07, i);
    bx(root, 3, 0.06, 0.25, 0xf0e6a8, i, 0.07, 0);
  }
  cy(root, 12, 12, 0.08, 0xcdbf9a, 0, 0.06, 0, 32);

  // Pique (círculo amarelo)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.9, 4.2, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.11;
  sc.add(ring);

  // 16 casas
  const roofC = [0xc0553f, 0x3f78c0, 0xd2a13e, 0x8a5ac0];
  [
    [20, 16],
    [34, 16],
    [20, 32],
    [34, 32],
  ].forEach(([ax, az], q) =>
    [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].forEach(([sx, sz], k) => {
      const x = ax * sx;
      const z = az * sz;
      const h = new THREE.Group();
      h.position.set(x, 0, z);
      root.add(h);
      const f = sz > 0 ? -1 : 1;
      bx(h, 8, 4.2, 7, [0xf2e6cf, 0xdfe8f2, 0xf2d6d6, 0xe2f0d4][(q + k) % 4], 0, 2.1, 0);
      cy(h, 0, 6.4, 2.4, roofC[(q + k) % 4], 0, 5.4, 0, 4).rotation.y = Math.PI / 4;
      bx(h, 1.2, 2.2, 0.1, 0x6b4a2f, 0, 1.1, 3.55 * f);
      const wg = new THREE.BoxGeometry(1.4, 1, 0.1);
      wg.translate(x + 2.4, 2.4, z + 3.55 * f);
      winGeos.push(wg);
      solids.push({ x, z, hw: 4.3, hd: 3.8 });
    })
  );

  // Árvores: tronco no cenário estático; copa separada para poder ficar translúcida diante da câmera
  function tree(x: number, z: number, s: number) {
    cy(root, 0.25 * s, 0.32 * s, 2.2 * s, 0x7a5230, x, 1.1 * s, z);
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    sp(c, 1.5 * s, 0x3f9a48, 0, 3.2 * s, 0).scale.y = 0.9;
    sp(c, 1.1 * s, 0x4fb257, 0.6 * s, 3.9 * s, 0.3 * s);
    const mat = vertexMat.clone();
    mat.userData.shared = false; // material próprio desta copa: é liberado junto com o motor
    mat.transparent = true;
    bake(c, mat);
    sc.add(c);
    canopies.push({ x, y: 3.4 * s, z, r: 1.9 * s, mat });
    solids.push({ x, z, hw: 0.5, hd: 0.5 });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.4;
    tree(Math.cos(a) * 9.5, Math.sin(a) * 9.5, 1 + (i % 3) * 0.2);
  }
  [
    [-20, -8],
    [22, 8],
    [-8, -22],
    [8, 26],
    [-30, 8],
    [30, -8],
    [8, -40],
    [-8, 40],
  ].forEach(([x, z], i) => tree(x, z, 1.1 + (i % 2) * 0.3));

  // Coreto
  cy(root, 2.6, 2.6, 0.3, 0xdad1b8, 0, 0.2, 0, 16);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283;
    cy(root, 0.1, 0.1, 2.6, 0xf2f2f2, Math.cos(a) * 2.2, 1.6, Math.sin(a) * 2.2, 6);
  }
  cy(root, 0, 3.2, 1.4, 0xc0553f, 0, 3.6, 0, 12);
  const coreto: Solid = { x: 0, z: 0, hw: 2.6, hd: 2.6 };
  solids.push(coreto);

  // Postes da praça
  [
    [8.2, 8.2],
    [-8.2, 8.2],
    [8.2, -8.2],
    [-8.2, -8.2],
  ].forEach(([lx, lz]) => {
    cy(root, 0.08, 0.12, 3.8, 0x2b3035, lx, 1.9, lz, 8);
    const bg = new THREE.SphereGeometry(0.28, 10, 8);
    bg.translate(lx, 3.95, lz);
    bulbGeos.push(bg);
  });

  // Bancos e canteiros
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.283 + 0.78;
    const b = new THREE.Group();
    b.position.set(Math.cos(a) * 6.4, 0, Math.sin(a) * 6.4);
    b.rotation.y = -a + 1.57;
    root.add(b);
    bx(b, 2, 0.15, 0.6, 0x8a5b34, 0, 0.55, 0);
    bx(b, 2, 0.5, 0.1, 0x8a5b34, 0, 0.9, -0.3);
    bx(b, 0.12, 0.5, 0.5, 0x333333, -0.8, 0.25, 0);
    bx(b, 0.12, 0.5, 0.5, 0x333333, 0.8, 0.25, 0);
  }
  [
    [-4, 3.4],
    [4.4, -3.4],
    [2.5, 4.5],
    [-3.5, -4.5],
  ].forEach(([x, z], i) => {
    cy(root, 0.9, 0.9, 0.3, 0x7a5230, x, 0.18, z, 12);
    for (let k = 0; k < 6; k++) sp(root, 0.22, [0xff6b8a, 0xffd54f, 0xff9a3c][(i + k) % 3], x + Math.cos(k) * 0.5, 0.5, z + Math.sin(k) * 0.5);
  });

  // Feirinha
  const stallXs = [-8, -3, 2, 7];
  stallXs.forEach((x, i) => {
    const s = new THREE.Group();
    s.position.set(x, 0, -9.5);
    root.add(s);
    bx(s, 3, 0.9, 1.4, 0x9a7048, 0, 0.45, 0);
    for (const sx of [-1.4, 1.4]) cy(s, 0.06, 0.06, 2.4, 0x555555, sx, 1.2, -0.6, 6);
    bx(s, 3.4, 0.12, 2.2, [0xe05a4a, 0x4aa0e0, 0xf0c040, 0x5ac06a][i], 0, 2.4, -0.2).rotation.x = 0.18;
    for (let k = 0; k < 4; k++) sp(s, 0.22, [0xe05a4a, 0xf0a030, 0x6ac05a][k % 3], -1 + k * 0.65, 1.05, 0);
    solids.push({ x, z: -9.5, hw: 1.7, hd: 0.9 });
  });

  // Esconderijos (mesma ordem/índices do original — o tutorial depende deles)
  const spots: SpotDef[] = [];
  const addSpot = (x: number, z: number) => {
    const t = spots.length % 6;
    const m = mkSpot(t);
    m.position.set(x, 0, z);
    sc.add(m);
    spots.push({ x, z, t, m, sol: { x, z, hw: 0.8, hd: 0.8 } });
  };
  solids.slice(0, 16).forEach((s, i) => addSpot(s.x + (i % 2 ? 5.6 : -5.6), s.z + ((i % 3) - 1) * 1.5));
  [
    [8, 8],
    [-8, 8],
    [8, -5],
    [-9, -7],
    [14, 6],
    [-14, -7],
    [7, -14],
    [-3, 13],
    [13, -14],
    [-13, 13],
    [6, 24],
    [-7, -26],
    [26, 6],
    [-26, -6],
  ].forEach((p) => addSpot(p[0], p[1]));
  const houses = solids.slice(0, 16);
  spots.forEach((s) => solids.push(s.sol));

  // Funde o cenário estático inteiro em 1 draw call
  bake(root);
  sc.add(root);

  // Janelas e lâmpadas: 1 malha cada, com material que "acende" à noite
  const windowMat = new THREE.MeshBasicMaterial({ color: 0x8ac4e8 });
  const wins = mergeGeometries(winGeos, false);
  if (wins) sc.add(new THREE.Mesh(wins, windowMat));
  winGeos.forEach((g) => g.dispose());
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xdbe6ec });
  const bulbs = mergeGeometries(bulbGeos, false);
  if (bulbs) sc.add(new THREE.Mesh(bulbs, bulbMat));
  bulbGeos.forEach((g) => g.dispose());

  // Vagalumes: uma única nuvem de pontos
  const FF = 26;
  const ffBase = new Float32Array(FF * 4);
  const ffPos = new Float32Array(FF * 3);
  for (let i = 0; i < FF; i++) {
    ffBase[i * 4] = (Math.random() - 0.5) * 56;
    ffBase[i * 4 + 1] = (Math.random() - 0.5) * 56;
    ffBase[i * 4 + 2] = Math.random() * 6.28;
    ffBase[i * 4 + 3] = 0.6 + Math.random() * 0.8;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({ color: 0xc8ff7a, size: 0.32, sizeAttenuation: true, fog: false }));
  fireflies.frustumCulled = false;
  fireflies.visible = false;
  sc.add(fireflies);
  const updateFireflies = (t: number) => {
    for (let i = 0; i < FF; i++) {
      const ph = ffBase[i * 4 + 2];
      ffPos[i * 3] = ffBase[i * 4] + Math.sin(t * 0.9 + ph) * 0.9;
      ffPos[i * 3 + 1] = 0.7 + Math.abs(Math.cos(t * 0.6 * ffBase[i * 4 + 3] + ph)) * 1.3;
      ffPos[i * 3 + 2] = ffBase[i * 4 + 1] + Math.cos(t * 0.9 + ph) * 0.9;
    }
    ffGeo.attributes.position.needsUpdate = true;
  };

  return { solids, houses, coreto, spots, canopies, ring, ringMat, windowMat, bulbMat, fireflies, updateFireflies, stallXs };
}
