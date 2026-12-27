import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * O protótipo original usava three r128 (sem gerenciamento de cor e com luzes "legadas").
 * Para preservar exatamente aquela paleta viva nas versões novas do three:
 *  - desligamos a conversão sRGB↔linear das cores;
 *  - multiplicamos a intensidade das luzes por PI (ver LIGHT_K).
 * O renderer usa LinearSRGBColorSpace na saída (configurado no engine).
 */
THREE.ColorManagement.enabled = false;
// PI reproduz o original; o fator 0.86 evita estourar o branco da praça e da faixa da rua.
export const LIGHT_K = Math.PI * 0.86;

const mats = new Map<number, THREE.MeshLambertMaterial>();
export function lambert(c: number): THREE.MeshLambertMaterial {
  let m = mats.get(c);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color: c });
    m.userData.shared = true; // cache do módulo: sobrevive a remontagens do motor
    mats.set(c, m);
  }
  return m;
}

/** Material único usado por toda geometria "assada" (cor por vértice). */
export const vertexMat = new THREE.MeshLambertMaterial({ vertexColors: true });
vertexMat.userData.shared = true;

export function bx(p: THREE.Object3D, w: number, h: number, d: number, c: number, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(c));
  m.position.set(x, y, z);
  p.add(m);
  return m;
}

export function cy(p: THREE.Object3D, rt: number, rb: number, h: number, c: number, x: number, y: number, z: number, s = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), lambert(c));
  m.position.set(x, y, z);
  p.add(m);
  return m;
}

export function sp(p: THREE.Object3D, r: number, c: number, x: number, y: number, z: number, ws = 10, hs = 8) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), lambert(c));
  m.position.set(x, y, z);
  p.add(m);
  return m;
}

/**
 * Funde todas as malhas Lambert descendentes de `root` em UMA malha com cor por vértice.
 * Reduz centenas de draw calls para um por objeto (ou um para o cenário estático inteiro).
 * Malhas marcadas com userData.keep ou com outro tipo de material ficam intactas.
 */
export function bake(root: THREE.Object3D, material: THREE.Material = vertexMat): THREE.Mesh | null {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m4 = new THREE.Matrix4();
  const geos: THREE.BufferGeometry[] = [];
  const victims: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.keep) return;
    const mat = m.material as THREE.MeshLambertMaterial;
    if (!mat || !mat.isMeshLambertMaterial) return;
    const g = m.geometry;
    g.applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld));
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = mat.color.r;
      col[i * 3 + 1] = mat.color.g;
      col[i * 3 + 2] = mat.color.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    geos.push(g);
    victims.push(m);
  });
  if (!geos.length) return null;
  const merged = mergeGeometries(geos, false);
  victims.forEach((v) => v.parent?.remove(v));
  geos.forEach((g) => g.dispose());
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, material);
  mesh.userData.keep = true;
  root.add(mesh);
  return mesh;
}

/**
 * Libera os recursos de GPU de um objeto removido da cena.
 * Geometrias/materiais marcados com userData.shared (caches do módulo) são preservados.
 * Com `materials = true` (desmontagem do motor) libera também os materiais próprios —
 * partículas, copas, ondas, anéis — que antes ficavam para trás a cada remontagem.
 */
export function disposeTree(o: THREE.Object3D, materials = false) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.geometry && !m.material) return;
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    if (materials && m.material) {
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if (!mat.userData.shared) mat.dispose();
      }
    }
  });
}
