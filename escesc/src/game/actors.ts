import * as THREE from 'three';
import { bx, cy, sp, bake } from './kit';

const shadowGeo = new THREE.CircleGeometry(0.55, 16);
shadowGeo.userData.shared = true;
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false });
shadowMat.userData.shared = true;

/** Sombra "blob" barata: dá peso aos personagens sem custo de shadow map. */
export function addShadow(h: THREE.Group, scale = 1) {
  const s = new THREE.Mesh(shadowGeo, shadowMat);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.13;
  s.scale.setScalar(scale);
  s.userData.keep = true;
  h.add(s);
  h.userData.shadow = s;
}

/** Personagem "cápsula" do jogo original + acessório 3D. Vira 1 draw call (+ sombra). */
export function makeChar(c: number, accessory?: string): THREE.Group {
  const h = new THREE.Group();
  cy(h, 0.4, 0.4, 0.8, c, 0, 0.7, 0, 12);
  sp(h, 0.4, c, 0, 1.1, 0, 12, 8);
  sp(h, 0.4, c, 0, 0.3, 0, 12, 8);
  for (const e of [-1, 1]) sp(h, 0.07, 0x111111, 0.15 * e, 1.18, 0.34);
  cy(h, 0.41, 0.41, 0.2, 0xffffff, 0, 0.7, 0, 12);

  if (accessory === 'cap') {
    cy(h, 0.41, 0.42, 0.16, 0x223344, 0, 1.42, 0, 12);
    bx(h, 0.45, 0.06, 0.35, 0x223344, 0, 1.38, 0.34);
  } else if (accessory === 'bow') {
    bx(h, 0.28, 0.16, 0.12, 0xff4081, -0.14, 1.48, 0);
    bx(h, 0.28, 0.16, 0.12, 0xff4081, 0.14, 1.48, 0);
    sp(h, 0.08, 0xffffff, 0, 1.48, 0);
  } else if (accessory === 'crown') {
    cy(h, 0.32, 0.28, 0.24, 0xffd700, 0, 1.52, 0, 6);
  } else if (accessory === 'strawhat') {
    cy(h, 0.65, 0.65, 0.06, 0xe6c27a, 0, 1.42, 0, 14);
    cy(h, 0.34, 0.38, 0.22, 0xd4ad60, 0, 1.52, 0, 12);
  } else if (accessory === 'headphones') {
    bx(h, 0.12, 0.26, 0.24, 0x222222, -0.42, 1.18, 0);
    bx(h, 0.12, 0.26, 0.24, 0x222222, 0.42, 1.18, 0);
    bx(h, 0.84, 0.08, 0.12, 0x222222, 0, 1.5, 0);
  } else if (accessory === 'glasses') {
    bx(h, 0.55, 0.12, 0.08, 0x111111, 0, 1.19, 0.38);
  } else if (accessory === 'beanie') {
    sp(h, 0.38, 0x2e6b34, 0, 1.35, 0);
    sp(h, 0.12, 0xffffff, 0, 1.68, 0);
  } else if (accessory === 'star') {
    cy(h, 0.25, 0.25, 0.2, 0xffd54f, 0, 1.52, 0, 5);
  } else if (accessory === 'bandana') {
    cy(h, 0.415, 0.415, 0.11, 0xd63a3a, 0, 1.3, 0, 12);
    bx(h, 0.2, 0.14, 0.12, 0xd63a3a, 0, 1.28, -0.44);
  } else if (accessory === 'visor') {
    cy(h, 0.42, 0.42, 0.08, 0x38c6d9, 0, 1.38, 0, 12);
    bx(h, 0.52, 0.04, 0.3, 0x38c6d9, 0, 1.36, 0.42);
  }

  bake(h);
  addShadow(h);
  return h;
}

/** Cachorro caramelo. O modelo original olha para +X; o grupo interno o alinha para +Z. */
export function makeDog(collar: number): THREE.Group {
  const outer = new THREE.Group();
  const h = new THREE.Group();
  h.rotation.y = -Math.PI / 2;
  outer.add(h);
  bx(h, 0.9, 0.5, 0.4, 0x9a6a3a, 0, 0.55, 0);
  sp(h, 0.28, 0x9a6a3a, 0.55, 0.8, 0);
  bx(h, 0.15, 0.3, 0.1, 0x5a3a1a, 0.62, 1.05, 0.15);
  bx(h, 0.15, 0.3, 0.1, 0x5a3a1a, 0.62, 1.05, -0.15);
  cy(h, 0.22, 0.22, 0.08, collar, 0.38, 0.7, 0, 8);
  for (const [a, b] of [
    [-0.3, 0.15],
    [-0.3, -0.15],
    [0.3, 0.15],
    [0.3, -0.15],
  ])
    bx(h, 0.1, 0.35, 0.1, 0x7a4a2a, a, 0.18, b);
  bake(h);

  const tail = bx(h, 0.34, 0.09, 0.09, 0x7a4a2a, -0.17, 0, 0);
  tail.userData.keep = true;
  const pivot = new THREE.Group();
  pivot.position.set(-0.45, 0.75, 0);
  pivot.rotation.z = -0.5;
  h.add(pivot);
  pivot.add(tail);

  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5277 }));
  heart.position.set(0, 1.5, 0.5);
  heart.visible = false;
  heart.userData.keep = true;
  outer.add(heart);

  outer.userData.heart = heart;
  outer.userData.tail = pivot;
  addShadow(outer, 1.1);
  return outer;
}

/** Bola de futebol: grupo externo (posição) + interno (rotação em torno do centro). */
export function makeBall(): { g: THREE.Group; roll: THREE.Group } {
  const g = new THREE.Group();
  const roll = new THREE.Group();
  roll.position.y = 0.36;
  g.add(roll);
  sp(roll, 0.36, 0xfafafa, 0, 0, 0, 14, 12);
  for (const [x, y, z] of [
    [0, 0.31, 0],
    [0.3, 0.04, 0],
    [-0.3, 0.04, 0],
    [0, 0.04, 0.3],
    [0, 0.04, -0.3],
    [0, -0.31, 0],
  ])
    sp(roll, 0.11, 0x1a1a1a, x, y, z, 8, 6);
  bake(roll);
  addShadow(g, 0.7);
  return { g, roll };
}
