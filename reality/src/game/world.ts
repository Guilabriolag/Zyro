import * as THREE from 'three';
import {
  BASE_SPAWNS,
  CAMP_POS,
  ClueNode,
  DroneNode,
  HAZARDS,
  ResNode,
  ResourceType,
  SectorBiome,
  WATER_Y,
} from './types';

export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function terrainHeight(x: number, z: number, biome: SectorBiome | null): number {
  const hillAmp = biome ? biome.hillAmp : 2.5;
  const canalAmp = biome ? biome.canalAmp : 3.2;
  const rubble =
    Math.sin(x * 0.06) * Math.cos(z * 0.05) * hillAmp +
    Math.sin(x * 0.15 + z * 0.09) * 0.85;
  const canal = Math.exp(-(z * z) / 38) * canalAmp;
  return rubble - canal;
}

export interface WorldMaterials {
  steel: THREE.MeshLambertMaterial;
  steelDark: THREE.MeshLambertMaterial;
  panelBlue: THREE.MeshLambertMaterial;
  cyanGlow: THREE.MeshBasicMaterial;
  amberGlow: THREE.MeshBasicMaterial;
  redGlow: THREE.MeshBasicMaterial;
  greenGlow: THREE.MeshBasicMaterial;
  coolantGlow: THREE.MeshLambertMaterial;
  podWhite: THREE.MeshLambertMaterial;
  hazardMat: THREE.MeshBasicMaterial;
}

export function createMaterials(): WorldMaterials {
  return {
    steel: new THREE.MeshLambertMaterial({ color: 0x4b5563, flatShading: true }),
    steelDark: new THREE.MeshLambertMaterial({ color: 0x1f2937, flatShading: true }),
    panelBlue: new THREE.MeshLambertMaterial({ color: 0x1e3a5f, flatShading: true }),
    cyanGlow: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
    amberGlow: new THREE.MeshBasicMaterial({ color: 0xffb830 }),
    redGlow: new THREE.MeshBasicMaterial({ color: 0xff3d5a }),
    greenGlow: new THREE.MeshBasicMaterial({ color: 0x10b981 }),
    coolantGlow: new THREE.MeshLambertMaterial({
      color: 0x06b6d4,
      emissive: 0x083344,
    }),
    podWhite: new THREE.MeshLambertMaterial({ color: 0xcbd5e1, flatShading: true }),
    hazardMat: new THREE.MeshBasicMaterial({
      color: 0xff3d5a,
      transparent: true,
      opacity: 0.35,
      wireframe: true,
    }),
  };
}

export function buildTerrain(
  sc: THREE.Scene,
  biome: SectorBiome,
  mats: WorldMaterials
): void {
  const g = new THREE.PlaneGeometry(220, 220, 100, 100);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const cols: number[] = [];

  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const h = terrainHeight(x, z, biome);
    p.setY(i, h);

    const wet = Math.exp(-(z * z) / 38);
    const hueBase = biome.id === 'canal' ? 0.54 : biome.id === 'torre' ? 0.6 : 0.57;
    const c = new THREE.Color().setHSL(
      hueBase + Math.sin(x * 0.08) * 0.02,
      0.18 + wet * 0.25,
      0.11 + h * 0.015 + wet * 0.04
    );
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();

  sc.add(
    new THREE.Mesh(
      g,
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    )
  );

  // Subtle holographic sector grid lines
  const grid = new THREE.GridHelper(200, 40, 0x00f0ff, 0x0c2438);
  grid.position.y = 0.05;
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.14;
  sc.add(grid);

  // Coolant canal liquid
  const wg = new THREE.PlaneGeometry(220, 15, 1, 1);
  wg.rotateX(-Math.PI / 2);
  const w = new THREE.Mesh(
    wg,
    new THREE.MeshPhongMaterial({
      color: 0x0891b2,
      emissive: 0x042f40,
      transparent: true,
      opacity: 0.78,
      shininess: 110,
    })
  );
  w.position.set(0, WATER_Y, 0);
  sc.add(w);

  // Canal concrete embankment curbs
  [-6.8, 6.8].forEach((cz) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(200, 0.7, 0.6), mats.steelDark);
    curb.position.set(0, terrainHeight(0, cz, biome) + 0.1, cz);
    sc.add(curb);
  });

  // Hazard zones (electric arcs & radiation leaks)
  HAZARDS.forEach((hz, idx) => {
    const hy = terrainHeight(hz.x, hz.z, biome);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(hz.r - 0.35, hz.r, 28),
      mats.hazardMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(hz.x, hy + 0.12, hz.z);
    sc.add(ring);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(hz.r * 0.45, hz.r * 0.5, 20),
      idx === 0 ? mats.amberGlow : mats.redGlow
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.set(hz.x, hy + 0.1, hz.z);
    sc.add(innerRing);

    const pylon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.3, 2.8, 6),
      mats.steelDark
    );
    pylon.position.set(hz.x, hy + 1.4, hz.z);
    pylon.rotation.z = idx === 0 ? 0.18 : -0.15;
    sc.add(pylon);

    const warnOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      idx === 0 ? mats.amberGlow : mats.redGlow
    );
    warnOrb.position.set(hz.x, hy + 3.0, hz.z);
    sc.add(warnOrb);
  });

  sc.fog = new THREE.Fog(0x0b1526, 40, 175);
}

export function buildMegacitySkyline(
  sc: THREE.Scene,
  biome: SectorBiome,
  mats: WorldMaterials
): void {
  const towerDark = new THREE.MeshLambertMaterial({ color: 0x0f172a, flatShading: true });
  const towerMid = new THREE.MeshLambertMaterial({ color: 0x1e293b, flatShading: true });
  const neonColors = [0x00f0ff, 0xff3d5a, 0xffb830, 0x38bdf8];

  const count = 34;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + rnd(-0.06, 0.06);
    const dist = rnd(96, 132);
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;

    const w = rnd(9, 18);
    const d = rnd(9, 18);
    const h = biome.id === 'torre' ? rnd(34, 72) : rnd(24, 58);

    const bldg = new THREE.Group();
    bldg.position.set(x, -4, z);
    bldg.rotation.y = ang + rnd(-0.2, 0.2);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      i % 2 === 0 ? towerDark : towerMid
    );
    body.position.y = h / 2;
    bldg.add(body);

    if (i % 3 === 0) {
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.55, h * 0.28, d * 0.55),
        towerDark
      );
      top.position.y = h + h * 0.14;
      bldg.add(top);

      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.2, 9, 5),
        mats.steel
      );
      antenna.position.y = h + h * 0.28 + 4.5;
      bldg.add(antenna);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 6, 6),
        i % 2 === 0 ? mats.redGlow : mats.cyanGlow
      );
      beacon.position.y = h + h * 0.28 + 9.1;
      bldg.add(beacon);
    }

    const stripColor = neonColors[i % neonColors.length];
    const stripMat = new THREE.MeshBasicMaterial({
      color: stripColor,
      transparent: true,
      opacity: 0.72,
    });
    const stripCount = 2 + (i % 3);
    for (let s = 0; s < stripCount; s++) {
      const sh = rnd(h * 0.2, h * 0.65);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, sh, 0.45), stripMat);
      strip.position.set(
        (s - (stripCount - 1) / 2) * (w * 0.28),
        rnd(sh / 2 + 4, h - sh / 2),
        d / 2 + 0.15
      );
      bldg.add(strip);
    }

    if (i % 4 === 1) {
      const holo = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.9, 2.2, 0.3),
        new THREE.MeshBasicMaterial({
          color: i % 8 === 1 ? 0x00f0ff : 0xffb830,
          transparent: true,
          opacity: 0.45,
        })
      );
      holo.position.set(0, h * 0.62, d / 2 + 0.4);
      bldg.add(holo);
    }

    sc.add(bldg);
  }

  // Ruined elevated monorail / highway pillars
  const pillarSpots = [
    [-68, 42],
    [-68, 18],
    [-68, -22],
    [66, 38],
    [66, -30],
    [-35, 76],
    [35, 76],
  ];
  pillarSpots.forEach(([px, pz], idx) => {
    const py = terrainHeight(px, pz, biome);
    const pg = new THREE.Group();
    pg.position.set(px, py, pz);

    const col = new THREE.Mesh(new THREE.BoxGeometry(2.2, 12, 2.2), towerMid);
    col.position.y = 6;
    pg.add(col);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.2, 2.8), towerDark);
    cap.position.y = 12.2;
    cap.rotation.z = idx % 2 === 0 ? 0.08 : -0.1;
    pg.add(cap);

    const lightBand = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.3, 2.3),
      idx % 2 === 0 ? mats.cyanGlow : mats.amberGlow
    );
    lightBand.position.y = 10.5;
    pg.add(lightBand);

    sc.add(pg);
  });

  // Canal Steel Overpass Walkway (architectural landmark at x = -4)
  const bridge = new THREE.Group();
  const deckY = WATER_Y + 1.55;
  bridge.position.set(-4, deckY, 0);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 15.5), mats.steelDark);
  bridge.add(deck);
  [-1.75, 1.75].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 15.5), mats.steel);
    rail.position.set(rx, 0.5, 0);
    bridge.add(rail);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 15.2), mats.cyanGlow);
    strip.position.set(rx, 0.88, 0);
    bridge.add(strip);
  });
  sc.add(bridge);

  // Crashed Hover-Cars & Cyber-Streetlamps scattered around the city sector
  const hoverCarSpots = [
    { x: 14, z: 24, rot: 0.6 },
    { x: -28, z: 16, rot: -0.9 },
    { x: 26, z: -12, rot: 2.1 },
    { x: -16, z: -38, rot: 0.35 },
  ];
  hoverCarSpots.forEach((hc, idx) => {
    const hy = terrainHeight(hc.x, hc.z, biome);
    const car = new THREE.Group();
    car.position.set(hc.x, hy + 0.45, hc.z);
    car.rotation.y = hc.rot;
    car.rotation.z = idx % 2 === 0 ? 0.14 : -0.18;

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 4.2), towerMid);
    car.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2.0), mats.panelBlue);
    cabin.position.set(0, 0.6, -0.2);
    car.add(cabin);

    const headlight = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.14, 0.1),
      idx % 2 === 0 ? mats.cyanGlow : mats.amberGlow
    );
    headlight.position.set(0, 0, -2.12);
    car.add(headlight);

    sc.add(car);
  });

  // Cyber-Streetlamps along avenues
  const lampSpots = [
    [-12, 14],
    [12, 14],
    [-16, -12],
    [16, -12],
    [0, -28],
    [0, 32],
  ];
  lampSpots.forEach(([lx, lz], idx) => {
    const ly = terrainHeight(lx, lz, biome);
    const lg = new THREE.Group();
    lg.position.set(lx, ly, lz);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 4.8, 6), mats.steel);
    pole.position.y = 2.4;
    lg.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.18), mats.steelDark);
    arm.position.set(0.45, 4.7, 0);
    lg.add(arm);

    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.1, 0.24),
      idx % 3 === 0 ? mats.amberGlow : mats.cyanGlow
    );
    bulb.position.set(0.75, 4.6, 0);
    lg.add(bulb);

    sc.add(lg);
  });
}

function addResNode(
  sc: THREE.Scene,
  resList: ResNode[],
  biome: SectorBiome,
  mats: WorldMaterials,
  type: ResourceType,
  x: number,
  z: number
): void {
  const y = terrainHeight(x, z, biome);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rnd(0, Math.PI * 2);

  if (type === 'scrap') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.1), mats.steelDark);
    base.position.y = 0.25;
    g.add(base);
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.9, 0.35), mats.steel);
    beam1.position.set(-0.2, 1.4, 0);
    beam1.rotation.z = 0.16;
    g.add(beam1);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.1, 0.28), mats.steel);
    beam2.position.set(0.35, 1.0, 0.2);
    beam2.rotation.z = -0.28;
    g.add(beam2);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.4), mats.amberGlow);
    strip.position.set(-0.15, 1.8, 0);
    g.add(strip);
  } else if (type === 'cable') {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 10), mats.steelDark);
    hub.position.y = 0.35;
    g.add(hub);
    for (let i = 0; i < 4; i++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 6, 14), mats.cyanGlow);
      loop.position.set(Math.cos(i * 1.5) * 0.2, 0.65 + i * 0.12, Math.sin(i * 1.5) * 0.2);
      loop.rotation.x = Math.PI / 2 + rnd(-0.3, 0.3);
      g.add(loop);
    }
  } else if (type === 'battery') {
    const casing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.9), mats.steelDark);
    casing.position.y = 0.4;
    g.add(casing);
    for (let i = -1; i <= 1; i += 2) {
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 8), mats.steel);
      cell.position.set(i * 0.28, 0.65, 0);
      g.add(cell);
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.18, 8),
        mats.cyanGlow
      );
      ring.position.set(i * 0.28, 0.95, 0);
      g.add(ring);
    }
  } else if (type === 'panel') {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 1.0, 6), mats.steelDark);
    stand.position.y = 0.5;
    g.add(stand);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.1), mats.panelBlue);
    plate.position.y = 1.05;
    plate.rotation.x = 0.45;
    g.add(plate);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.08), mats.cyanGlow);
    frame.position.set(0, 1.28, -0.45);
    frame.rotation.x = 0.45;
    g.add(frame);
  } else if (type === 'coolant') {
    const rack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.4, 7), mats.steelDark);
    rack.position.y = 1.2;
    g.add(rack);
    for (let i = 0; i < 3; i++) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.8, 8), mats.coolantGlow);
      tank.position.set(Math.cos(i * 2.1) * 0.42, 0.55, Math.sin(i * 2.1) * 0.42);
      g.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), mats.amberGlow);
      cap.position.set(Math.cos(i * 2.1) * 0.42, 1.0, Math.sin(i * 2.1) * 0.42);
      g.add(cap);
    }
  } else if (type === 'ration') {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.85), mats.podWhite);
    pod.position.y = 0.68;
    g.add(pod);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.08), mats.greenGlow);
    visor.position.set(0, 0.92, 0.42);
    g.add(visor);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.08), mats.amberGlow);
    strip.position.set(0, 0.5, 0.42);
    g.add(strip);
  }

  sc.add(g);
  resList.push({ type, g, x, z, y, uses: 3, r: 2.6 });
}

export function buildResources(
  sc: THREE.Scene,
  biome: SectorBiome,
  mats: WorldMaterials
): ResNode[] {
  const resList: ResNode[] = [];
  (Object.keys(BASE_SPAWNS) as ResourceType[]).forEach((type) => {
    const mult = biome.spawns[type] || 1;
    const n = Math.round(BASE_SPAWNS[type] * mult);
    for (let i = 0; i < n; i++) {
      let x = 0;
      let z = 0;
      let tries = 0;
      do {
        x = rnd(-70, 70);
        z = rnd(-70, 70);
        tries++;
        if (type === 'cable' && biome.id === 'canal' && i % 2 === 0) {
          z = rnd(-10, 10);
        }
      } while (
        tries < 40 &&
        (Math.abs(z) < 5.5 || Math.hypot(x - CAMP_POS.x, z - CAMP_POS.z) < 6)
      );
      addResNode(sc, resList, biome, mats, type, x, z);
    }
  });
  return resList;
}

export function buildClues(
  sc: THREE.Scene,
  biome: SectorBiome,
  mats: WorldMaterials
): ClueNode[] {
  const spots = [
    { x: 18, z: -8, txt: 'Logs de drone recente perto do canal de resfriamento.' },
    { x: -24, z: -28, txt: 'Sinalizador de emergência travado em antena caída.' },
    { x: 12, z: -42, txt: 'Rota de evacuação detectada seguindo para o setor norte.' },
  ];

  return spots.map((sp) => {
    const y = terrainHeight(sp.x, sp.z, biome);
    const g = new THREE.Group();
    g.position.set(sp.x, y + 0.9, sp.z);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mats.amberGlow);
    g.add(core);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 6, 18), mats.cyanGlow);
    ring.rotation.x = Math.PI / 3;
    g.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.36, 18, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffb830,
        transparent: true,
        opacity: 0.0,
      })
    );
    beam.position.set(0, 9, 0);
    g.add(beam);

    sc.add(g);
    return { x: sp.x, z: sp.z, txt: sp.txt, found: false, mesh: g, beam };
  });
}

export function buildDrones(
  sc: THREE.Scene,
  biome: SectorBiome,
  mats: WorldMaterials
): DroneNode[] {
  const configs = [
    { cx: 18, cz: -14, rx: 11, rz: 7, speed: 0.48, phase: 0.2, scanRadius: 5.5 },
    { cx: -20, cz: -30, rx: 9, rz: 10, speed: 0.42, phase: 2.1, scanRadius: 5.5 },
    { cx: 4, cz: -42, rx: 14, rz: 5, speed: 0.55, phase: 4.0, scanRadius: 6.0 },
  ];

  return configs.map((cfg) => {
    const g = new THREE.Group();
    const x = cfg.cx + Math.cos(cfg.phase) * cfg.rx;
    const z = cfg.cz + Math.sin(cfg.phase) * cfg.rz;
    const y = terrainHeight(x, z, biome);
    g.position.set(x, y, z);

    // Floating chassis
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), mats.steelDark);
    body.scale.set(1.25, 0.65, 1.25);
    body.position.y = 2.6;
    g.add(body);

    // Thruster ring
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 6, 16), mats.steel);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.65;
    g.add(halo);

    // Glowing scanner eye
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3d5a })
    );
    eye.position.y = 2.25;
    g.add(eye);

    // Ground detection perimeter ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(cfg.scanRadius - 0.22, cfg.scanRadius, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff3d5a,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.14;
    g.add(ring);

    sc.add(g);
    return {
      g,
      ring,
      eye,
      cx: cfg.cx,
      cz: cfg.cz,
      rx: cfg.rx,
      rz: cfg.rz,
      speed: cfg.speed,
      phase: cfg.phase,
      scanRadius: cfg.scanRadius,
      alertCd: 0,
    };
  });
}

export function buildCamp(
  sc: THREE.Scene,
  biome: SectorBiome,
  mats: WorldMaterials
): void {
  const y = terrainHeight(CAMP_POS.x, CAMP_POS.z, biome);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.1, 0.08, 6, 36),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.6 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(CAMP_POS.x, y + 0.06, CAMP_POS.z);
  sc.add(ring);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), mats.steel);
  post.position.set(CAMP_POS.x + 2.2, y + 1.1, CAMP_POS.z);
  sc.add(post);

  const holoFlag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.55),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  holoFlag.position.set(CAMP_POS.x + 2.75, y + 1.85, CAMP_POS.z);
  sc.add(holoFlag);
}

export function createShelterGroup(
  stage: number,
  biome: SectorBiome,
  mats: WorldMaterials
): THREE.Group | null {
  if (stage === 0) return null;
  const y = terrainHeight(CAMP_POS.x, CAMP_POS.z, biome);
  const g = new THREE.Group();
  g.position.set(CAMP_POS.x, y, CAMP_POS.z);

  const posts: [number, number][] = [
    [-1.3, -1.1],
    [1.3, -1.1],
    [-1.3, 1.1],
    [1.3, 1.1],
  ];
  posts.forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.3, 0.22), mats.steel);
    p.position.set(px, 1.15, pz);
    g.add(p);
  });

  if (stage >= 2) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.2, 4), mats.panelBlue);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.65;
    g.add(roof);

    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 2.4), mats.cyanGlow);
    roofTrim.position.y = 2.25;
    g.add(roofTrim);
  }

  if (stage >= 3) {
    const wallMat = new THREE.MeshLambertMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.88,
    });
    const walls: [number, number, number, number][] = [
      [0, -1.25, 2.6, 0.14],
      [0, 1.25, 2.6, 0.14],
      [-1.35, 0, 0.14, 2.5],
      [1.35, 0, 0.14, 2.5],
    ];
    walls.forEach(([wx, wz, ww, wd]) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.9, wd), wallMat);
      w.position.set(wx, 0.95, wz);
      g.add(w);
    });
  }

  return g;
}

export function createReactorVisual(
  biome: SectorBiome,
  mats: WorldMaterials
): { group: THREE.Group; light: THREE.PointLight; core: THREE.Mesh } {
  const y = terrainHeight(CAMP_POS.x, CAMP_POS.z, biome);
  const g = new THREE.Group();
  g.position.set(CAMP_POS.x, y, CAMP_POS.z);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 0.28, 12), mats.steelDark);
  ring.position.y = 0.14;
  g.add(ring);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 1),
    new THREE.MeshBasicMaterial({ color: 0xff8a3c })
  );
  core.position.y = 0.75;
  g.add(core);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 16), mats.amberGlow);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.75;
  g.add(halo);

  const light = new THREE.PointLight(0xff9b42, 2.1, 18);
  light.position.set(CAMP_POS.x, y + 1.3, CAMP_POS.z);

  return { group: g, light, core };
}

export function createFabricatorVisual(
  biome: SectorBiome,
  mats: WorldMaterials
): THREE.Group {
  const y = terrainHeight(CAMP_POS.x, CAMP_POS.z, biome);
  const g = new THREE.Group();
  g.position.set(CAMP_POS.x + 3.5, y, CAMP_POS.z);

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 0.9), mats.steelDark);
  base.position.y = 0.42;
  g.add(base);

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.98), mats.steel);
  top.position.y = 0.9;
  g.add(top);

  const holoScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.55),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  holoScreen.position.set(0, 1.4, 0);
  holoScreen.rotation.x = -0.25;
  g.add(holoScreen);

  return g;
}

export function createCondenserVisual(
  biome: SectorBiome,
  mats: WorldMaterials
): THREE.Group {
  const x = CAMP_POS.x - 3.4;
  const z = CAMP_POS.z;
  const y = terrainHeight(x, z, biome);
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.35, 10), mats.steelDark);
  base.position.y = 0.18;
  g.add(base);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.35, 10), mats.coolantGlow);
  tank.position.y = 1.0;
  g.add(tank);

  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.55, 8), mats.steel);
  fin.position.y = 1.9;
  g.add(fin);

  return g;
}

export function createScannerWave(): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.25, 36),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  return ring;
}

export function createExoSurvivor(
  suitColor: number,
  visorColor: number,
  skinColor: number
): THREE.Group {
  const g = new THREE.Group();
  const suitM = new THREE.MeshLambertMaterial({ color: suitColor });
  const darkM = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const visorM = new THREE.MeshBasicMaterial({ color: visorColor });
  const helmM = new THREE.MeshLambertMaterial({ color: skinColor });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.98, 10), suitM);
  body.position.y = 1.02;
  g.add(body);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.08), visorM);
  chest.position.set(0, 1.18, -0.27);
  g.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), helmM);
  head.position.y = 1.66;
  g.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.14), visorM);
  visor.position.set(0, 1.68, -0.2);
  g.add(visor);

  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.72, 6), suitM);
  leftArm.position.set(-0.35, 1.05, 0);
  leftArm.name = 'leftArm';
  g.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.72, 6), suitM);
  rightArm.position.set(0.35, 1.05, 0);
  rightArm.name = 'rightArm';
  g.add(rightArm);

  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 6), darkM);
  leftLeg.position.set(-0.14, 0.34, 0);
  leftLeg.name = 'leftLeg';
  g.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 6), darkM);
  rightLeg.position.set(0.14, 0.34, 0);
  rightLeg.name = 'rightLeg';
  g.add(rightLeg);

  const bp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.22), darkM);
  bp.position.set(0, 1.12, 0.28);
  g.add(bp);

  const bpCore = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.06), visorM);
  bpCore.position.set(0, 1.12, 0.4);
  g.add(bpCore);

  return g;
}

export function createAcidRain(): THREE.Points {
  const n = 550;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rnd(-32, 32);
    pos[i * 3 + 1] = rnd(0, 26);
    pos[i * 3 + 2] = rnd(-32, 32);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      color: 0x38f8d2,
      size: 0.14,
      transparent: true,
      opacity: 0.68,
    })
  );
  pts.visible = false;
  return pts;
}
