import * as THREE from 'three';
import {
  FRIENDS_DATA,
  GameModifiers,
  NEIGHBORHOOD_CHALLENGES,
  NeighborhoodChallenge,
} from '../data/gameIdeas';
import { sound } from '../utils/soundEngine';
import type { MinimapSnapshot } from '../components/MinimapRadar';
import type {
  ActiveChallengeState,
  CharEntity,
  EngineCallbacks,
  EngineHudSnapshot,
  SolidBox,
  SpeechBubble,
  SpotEntity,
  ThermalInfo,
  TreeCanopyRef,
} from './types';
import {
  collidesWithSolids,
  resolveCameraObstacles,
  steerMove,
  steerSimpleActor,
  updateTreeOcclusion,
} from './navigation';
import {
  canSeekerSee,
  createInitialMemory,
  notifyAcousticStimulus,
  pickNextSearchTarget,
  pickSpotForNpc,
  shouldAttemptCoordinatedRescue,
} from './npcBrain';

export type { EngineCallbacks, EngineHudSnapshot, SpeechBubble, ThermalInfo, ActiveChallengeState };

interface TutScene {
  t: string;
  d: number;
  c: number[] | (() => number[]) | { f: number; o: number[] };
  hl?: [number, number] | number;
  en?: () => void;
  run?: (dt: number) => void;
  at?: [number, () => void][];
}

interface PooledPing {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  colorHex: string;
}

interface PooledDust {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

const R = (a: number, b: number) => a + Math.random() * (b - a);
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export const TUTORIAL_EPISODE_TITLES = [
  '1 · Visão geral do jogo',
  '2 · Esconderijos da Praça',
  '3 · Cobertura parcial (Mureta)',
  '4 · Você se esconde e troca de lugar',
  '5 · Procurar e inspecionar',
  '6 · Pique, sequência e Salve Todos!',
  '7 · Cachorros Caramelos e pistas',
  '8 · Horários, Lanterna e Vendedores',
];

export class HideAndSeekEngine {
  private canvas: HTMLCanvasElement;
  private cb: EngineCallbacks;
  private modifiers: GameModifiers;

  private sc!: THREE.Scene;
  private cam!: THREE.PerspectiveCamera;
  private rd!: THREE.WebGLRenderer;
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private plazaLight!: THREE.PointLight;
  private seekerSpotLight!: THREE.SpotLight;
  private seekerLightTarget!: THREE.Object3D;

  private matCache = new Map<number, THREE.MeshLambertMaterial>();
  private sharedDustGeo = new THREE.SphereGeometry(0.18, 6, 6);
  private sharedPingGeo = new THREE.RingGeometry(0.8, 1.15, 28);
  private sharedMarkerGeo = new THREE.ConeGeometry(0.25, 0.7, 6);
  private sharedShadowGeo = new THREE.CircleGeometry(0.55, 16);
  private sharedShadowMat = new THREE.MeshBasicMaterial({
    color: 0x061006,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  // Reusable vectors (zero GC churn per frame)
  private _camTarget = new THREE.Vector3();
  private _lookTarget = new THREE.Vector3(0, 1, 0);
  private _tutLookGoal = new THREE.Vector3();
  private _projVec = new THREE.Vector3();

  private solids: SolidBox[] = [];
  private trees: TreeCanopyRef[] = [];
  private windowMeshes: THREE.Mesh[] = [];
  private lampBulbs: THREE.Mesh[] = [];
  private cloudsGroup!: THREE.Group;
  private starsGroup!: THREE.Group;
  private firefliesGroup!: THREE.Group;
  private fireflies: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[] = [];
  private piqueRing!: THREE.Mesh;
  private spotSelectRing!: THREE.Mesh;
  private spotSelectMat!: THREE.MeshBasicMaterial;
  private HL!: THREE.Mesh;
  private CG!: THREE.Group;

  private spots: SpotEntity[] = [];
  private P: CharEntity[] = [];
  private me!: CharEntity;
  private vend: THREE.Group[] = [];
  private shop: { m: THREE.Group; x: number; z: number; tx: number; tz: number; w: number }[] = [];
  private dogs: {
    name: string;
    m: THREE.Group;
    tail: THREE.Mesh;
    heart: THREE.Mesh;
    x: number;
    z: number;
    tx: number;
    tz: number;
    w: number;
    cd: number;
    befriendedTimer: number;
  }[] = [];
  private ballGroup!: THREE.Group;
  private ball = { x: 5.2, z: -4.2, vx: 0, vz: 0 };

  // Pre-allocated pools (no runtime GC spikes & guaranteed disposal in disposeTree)
  private pingPool: PooledPing[] = [];
  private dustPool: PooledDust[] = [];

  private evs: { m: THREE.Group; ty: number; dir: number; sp: number; snd: number }[] = [];
  private evT = 22;

  private activeChallenge: ActiveChallengeState | null = null;

  private readonly TOD: [string, number, number, number, number][] = [
    ['☀️ Manhã', 0x9fd3ee, 1, 0.72, 0xffffff],
    ['🌇 Tardezinha', 0xf2a878, 0.85, 0.56, 0xffb070],
    ['🌙 Noite', 0x0d1430, 0.36, 0.16, 0x7088ff],
  ];

  private S = {
    ph: 'idle',
    t: 30,
    yaw: 0,
    pit: 0.56,
    zoomDist: 12.5,
    sk: 0,
    near: null as SpotEntity | null,
    clue: 8,
    tod: 0,
    round: 0,
    jail: [] as CharEntity[],
    jc: 0,
    tut: 0,
    prac: 0,
    stamina: 100,
    sprintHeld: false,
    dustCd: 0,
    sonarCd: 0,
    whistleCd: 0,
    inVendorCover: false,
    lastCountdownTick: 6,
    ambientChatterCd: 14,
    webglLost: false,
  };

  private keys: Record<string, number> = {};
  private joy = { x: 0, z: 0 };

  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;

  private EP: { n: string; cone?: number; s: TutScene[] }[] = [];
  private Tut = {
    ep: null as { n: string; cone?: number; s: TutScene[] } | null,
    si: 0,
    t: 0,
    pz: false,
    i: 0,
    f: [] as number[],
  };

  private PR: {
    t: string;
    g?: () => [number, number];
    en?: () => void;
    ok: () => boolean;
  }[] = [];
  private Prac = {
    i: 0,
    t: 0,
    y0: 0,
  };

  private animId = 0;
  private lastTime = 0;
  private hudSyncAcc = 0;
  private disposed = false;
  private roundTimerId: number | null = null;

  constructor(canvas: HTMLCanvasElement, initialModifiers: GameModifiers, cb: EngineCallbacks) {
    this.canvas = canvas;
    this.modifiers = { ...initialModifiers };
    this.cb = cb;

    this.initRenderer();
    if (!this.rd) return;

    this.buildWorld();
    this.buildParticlePools();
    this.buildCharactersAndProps();
    this.buildTutorialsAndPractice();
    this.bindEvents();

    sound.startAmbientLoop(() => ({
      active: this.S.ph !== 'idle' && !this.S.webglLost,
      tod: this.S.tod,
    }));

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private getMat(color: number): THREE.MeshLambertMaterial {
    let m = this.matCache.get(color);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color });
      this.matCache.set(color, m);
    }
    return m;
  }

  private bx(w: number, h: number, d: number, c: number, x: number, y: number, z: number, p?: THREE.Object3D) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.getMat(c));
    m.position.set(x, y, z);
    (p || this.sc).add(m);
    return m;
  }

  private cy(
    rt: number,
    rb: number,
    h: number,
    c: number,
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D | null,
    s?: number
  ) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s || 10), this.getMat(c));
    m.position.set(x, y, z);
    (p || this.sc).add(m);
    return m;
  }

  private sp(r: number, c: number, x: number, y: number, z: number, p?: THREE.Object3D | null) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), this.getMat(c));
    m.position.set(x, y, z);
    (p || this.sc).add(m);
    return m;
  }

  private initRenderer() {
    this.sc = new THREE.Scene();
    this.sc.background = new THREE.Color(0x9fd3ee);
    this.sc.fog = new THREE.Fog(0x9fd3ee, 50, 140);

    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.cam = new THREE.PerspectiveCamera(55, w / h, 0.1, 300);

    const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    try {
      this.rd = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: !isMobile,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });
    } catch {
      try {
        this.rd = new THREE.WebGLRenderer({
          canvas: this.canvas,
          antialias: false,
          powerPreference: 'low-power',
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'WebGL indisponível neste dispositivo.';
        this.cb.onWebGLError(msg);
        return;
      }
    }

    this.rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    this.rd.setSize(w, h, false);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x5a7a4a, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 0.72);
    this.sun.position.set(30, 50, 20);
    this.sc.add(this.hemi, this.sun);
  }

  private buildParticlePools() {
    // 32 pooled dust particles
    for (let i = 0; i < 32; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe6dec8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedDustGeo, mat);
      mesh.visible = false;
      this.sc.add(mesh);
      this.dustPool.push({ active: false, mesh, mat, life: 0, maxLife: 0.42 });
    }

    // 14 pooled acoustic ping waves
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x8fd66f,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedPingGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.sc.add(mesh);
      this.pingPool.push({
        active: false,
        mesh,
        mat,
        x: 0,
        z: 0,
        radius: 1,
        maxRadius: 14,
        colorHex: '#8fd66f',
      });
    }
  }

  private buildWorld() {
    // Ground & Cross Streets
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), this.getMat(0x6fb458));
    ground.rotation.x = -Math.PI / 2;
    this.sc.add(ground);

    this.bx(8, 0.05, 120, 0x555c63, 0, 0.03, 0);
    this.bx(120, 0.05, 8, 0x555c63, 0, 0.03, 0);
    for (let i = -55; i <= 55; i += 8) {
      this.bx(0.25, 0.06, 3, 0xf0e6a8, 0, 0.07, i);
      this.bx(3, 0.06, 0.25, 0xf0e6a8, i, 0.07, 0);
    }

    // Central Plaza & Yellow Pique Ring
    this.cy(12, 12, 0.08, 0xcdbf9a, 0, 0.06, 0, null, 32);
    this.piqueRing = new THREE.Mesh(
      new THREE.RingGeometry(3.85, 4.25, 44),
      new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide })
    );
    this.piqueRing.rotation.x = -Math.PI / 2;
    this.piqueRing.position.y = 0.11;
    this.sc.add(this.piqueRing);

    // 16 Neighborhood Houses
    const roofC = [0xc0553f, 0x3f78c0, 0xd2a13e, 0x8a5ac0];
    const wallC = [0xf2e6cf, 0xdfe8f2, 0xf2d6d6, 0xe2f0d4];
    const winGeo = new THREE.BoxGeometry(1.4, 1, 0.1);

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
        this.sc.add(h);
        const f = sz > 0 ? -1 : 1;
        this.bx(8, 4.2, 7, wallC[(q + k) % 4], 0, 2.1, 0, h);
        const r = this.cy(0, 6.4, 2.4, roofC[(q + k) % 4], 0, 5.4, 0, h, 4);
        r.rotation.y = Math.PI / 4;
        this.bx(1.2, 2.2, 0.1, 0x6b4a2f, 0, 1.1, 3.55 * f, h);
        const winMesh = new THREE.Mesh(winGeo, new THREE.MeshBasicMaterial({ color: 0x8ac4e8 }));
        winMesh.position.set(2.4, 2.4, 3.55 * f);
        h.add(winMesh);
        this.windowMeshes.push(winMesh);
        this.solids.push({ x, z, hw: 4.3, hd: 3.8, kind: 'house', blocksSight: true });
      })
    );

    // Trees with individual canopy materials so they fade smoothly when blocking camera
    const makeTree = (x: number, z: number, s: number) => {
      this.cy(0.25 * s, 0.32 * s, 2.2 * s, 0x7a5230, x, 1.1 * s, z);
      const m1 = new THREE.MeshLambertMaterial({ color: 0x3f9a48 });
      const m2 = new THREE.MeshLambertMaterial({ color: 0x4fb257 });
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.5 * s, 10, 8), m1);
      c1.position.set(x, 3.2 * s, z);
      c1.scale.y = 0.9;
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.1 * s, 10, 8), m2);
      c2.position.set(x + 0.6 * s, 3.9 * s, z + 0.3 * s);
      this.sc.add(c1, c2);
      this.trees.push({ x, z, materials: [m1, m2] });
      this.solids.push({ x, z, hw: 0.5, hd: 0.5, kind: 'tree', blocksSight: false });
    };
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + 0.4;
      makeTree(Math.cos(a) * 9.5, Math.sin(a) * 9.5, 1 + (i % 3) * 0.2);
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
    ].forEach(([x, z], i) => makeTree(x, z, 1.1 + (i % 2) * 0.3));

    // Central Coreto (Bandstand)
    const co = new THREE.Group();
    this.sc.add(co);
    this.cy(2.6, 2.6, 0.3, 0xdad1b8, 0, 0.2, 0, co, 16);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      this.cy(0.1, 0.1, 2.6, 0xf2f2f2, Math.cos(a) * 2.2, 1.6, Math.sin(a) * 2.2, co, 6);
    }
    this.cy(0, 3.2, 1.4, 0xc0553f, 0, 3.6, 0, co, 12);
    this.solids.push({ x: 0, z: 0, hw: 2.6, hd: 2.6, kind: 'coreto', blocksSight: true });

    // Street Lampposts around Plaza
    this.plazaLight = new THREE.PointLight(0xffcb77, 0, 40);
    this.plazaLight.position.set(0, 6.5, 0);
    this.sc.add(this.plazaLight);

    const bulbGeo = new THREE.SphereGeometry(0.28, 10, 8);
    [
      [8.2, 8.2],
      [-8.2, 8.2],
      [8.2, -8.2],
      [-8.2, -8.2],
    ].forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0, lz);
      this.sc.add(lp);
      this.cy(0.08, 0.12, 3.8, 0x2b3035, 0, 1.9, 0, lp, 8);
      const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xdbe6ec }));
      bulb.position.set(0, 3.9, 0);
      lp.add(bulb);
      this.lampBulbs.push(bulb);
    });

    // Soft Drifting Low-Poly Clouds
    this.cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    const cloudGeo = new THREE.SphereGeometry(2.2, 8, 6);
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.Group();
      const c1 = new THREE.Mesh(cloudGeo, cloudMat);
      c1.scale.set(1.6, 0.65, 1.0);
      const c2 = new THREE.Mesh(cloudGeo, cloudMat);
      c2.position.set(2.1, 0.3, 0.4);
      c2.scale.set(1.1, 0.55, 0.8);
      const c3 = new THREE.Mesh(cloudGeo, cloudMat);
      c3.position.set(-2.0, 0.1, -0.3);
      c3.scale.set(1.0, 0.5, 0.8);
      cg.add(c1, c2, c3);
      cg.position.set(R(-55, 55), R(22, 30), R(-55, 55));
      this.cloudsGroup.add(cg);
    }
    this.sc.add(this.cloudsGroup);

    // Night Stars
    this.starsGroup = new THREE.Group();
    const starGeo = new THREE.SphereGeometry(0.18, 4, 4);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
    for (let i = 0; i < 42; i++) {
      const ang = R(0, Math.PI * 2);
      const rad = R(48, 88);
      const st = new THREE.Mesh(starGeo, starMat);
      st.position.set(Math.cos(ang) * rad, R(24, 46), Math.sin(ang) * rad);
      this.starsGroup.add(st);
    }
    this.starsGroup.visible = false;
    this.sc.add(this.starsGroup);

    // Night Fireflies
    this.firefliesGroup = new THREE.Group();
    const ffGeo = new THREE.SphereGeometry(0.09, 6, 6);
    const ffMat = new THREE.MeshBasicMaterial({ color: 0xb8ff66 });
    for (let i = 0; i < 24; i++) {
      const fx = R(-28, 28);
      const fz = R(-28, 28);
      const fm = new THREE.Mesh(ffGeo, ffMat);
      fm.position.set(fx, R(0.6, 2.2), fz);
      this.firefliesGroup.add(fm);
      this.fireflies.push({ mesh: fm, baseX: fx, baseZ: fz, phase: R(0, 6.28) });
    }
    this.firefliesGroup.visible = false;
    this.sc.add(this.firefliesGroup);

    // Benches & Flowerbeds
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.283 + 0.78;
      const b = new THREE.Group();
      b.position.set(Math.cos(a) * 6.4, 0, Math.sin(a) * 6.4);
      b.rotation.y = -a + 1.57;
      this.sc.add(b);
      this.bx(2, 0.15, 0.6, 0x8a5b34, 0, 0.55, 0, b);
      this.bx(2, 0.5, 0.1, 0x8a5b34, 0, 0.9, -0.3, b);
      this.bx(0.12, 0.5, 0.5, 0x333333, -0.8, 0.25, 0, b);
      this.bx(0.12, 0.5, 0.5, 0x333333, 0.8, 0.25, 0, b);
    }
    [
      [-4, 3.4],
      [4.4, -3.4],
      [2.5, 4.5],
      [-3.5, -4.5],
    ].forEach(([x, z], i) => {
      this.cy(0.9, 0.9, 0.3, 0x7a5230, x, 0.18, z, null, 12);
      for (let k = 0; k < 6; k++) {
        this.sp(
          0.22,
          [0xff6b8a, 0xffd54f, 0xff9a3c][(i + k) % 3],
          x + Math.cos(k) * 0.5,
          0.5,
          z + Math.sin(k) * 0.5
        );
      }
    });

    // Fairground Stalls (Feirinha)
    const stallXs = [-8, -3, 2, 7];
    stallXs.forEach((x, i) => {
      const s = new THREE.Group();
      s.position.set(x, 0, -9.5);
      this.sc.add(s);
      this.bx(3, 0.9, 1.4, 0x9a7048, 0, 0.45, 0, s);
      for (const sx of [-1.4, 1.4]) this.cy(0.06, 0.06, 2.4, 0x555555, sx, 1.2, -0.6, s, 6);
      const t = this.bx(3.4, 0.12, 2.2, [0xe05a4a, 0x4aa0e0, 0xf0c040, 0x5ac06a][i], 0, 2.4, -0.2, s);
      t.rotation.x = 0.18;
      for (let k = 0; k < 4; k++) {
        this.sp(0.22, [0xe05a4a, 0xf0a030, 0x6ac05a][k % 3], -1 + k * 0.65, 1.05, 0, s);
      }
      this.solids.push({ x, z: -9.5, hw: 1.7, hd: 0.9, kind: 'stall', blocksSight: false });
    });

    // Hiding Spots (0..5, where 5 = Mureta partial cover)
    const mkSpot = (t: number) => {
      const h = new THREE.Group();
      if (t === 0) {
        this.cy(0.45, 0.35, 0.7, 0xa5693c, 0, 0.35, 0, h);
        for (let k = 0; k < 6; k++)
          this.sp(0.34, 0x3f9a48, Math.cos(k) * 0.3, 0.95 + Math.sin(k * 2) * 0.1, Math.sin(k) * 0.3, h);
      } else if (t === 1) {
        this.cy(0.6, 0.6, 1.2, 0x8a5b34, 0, 0.6, 0, h);
        this.cy(0.62, 0.62, 0.1, 0x333333, 0, 0.4, 0, h);
        this.cy(0.62, 0.62, 0.1, 0x333333, 0, 0.9, 0, h);
      } else if (t === 2) {
        this.bx(1.3, 1.1, 1.3, 0xc79a5a, 0, 0.55, 0, h);
        this.bx(1.35, 0.12, 0.3, 0x8a6a3a, 0, 0.9, 0, h);
        this.bx(1, 0.9, 1, 0xd8ac6a, 1.1, 0.45, 0.5, h);
      } else if (t === 3) {
        this.bx(2.6, 1.5, 1.4, 0x3f7a4a, 0, 0.85, 0, h);
        this.bx(2.7, 0.15, 1.5, 0x2a5434, 0, 1.65, 0, h);
      } else if (t === 4) {
        this.sp(0.8, 0x2f8a3c, 0, 0.7, 0, h);
        this.sp(0.6, 0x3f9a48, 0.7, 0.5, 0.2, h);
        this.sp(0.55, 0x3f9a48, -0.6, 0.5, -0.2, h);
      } else {
        this.bx(3, 0.9, 0.4, 0xb8b2a4, 0, 0.45, 0, h);
        this.bx(3.1, 0.12, 0.5, 0x8a8478, 0, 0.95, 0, h);
      }
      this.sc.add(h);
      return h;
    };

    const addSpot = (x: number, z: number) => {
      const idx = this.spots.length;
      const t = idx % 6;
      const m = mkSpot(t);
      m.position.set(x, 0, z);
      this.spots.push({
        idx,
        x,
        z,
        m,
        t,
        part: t === 5,
        hider: null,
        done: false,
        wob: 0,
        mk: null,
        hot: false,
      });
      this.solids.push({ x, z, hw: 0.8, hd: 0.8, kind: 'spot', blocksSight: false });
    };

    this.solids.slice(0, 16).forEach((s, i) => addSpot(s.x + (i % 2 ? 5.6 : -5.6), s.z + ((i % 3) - 1) * 1.5));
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

    // Target Spot Highlight Ring
    this.spotSelectMat = new THREE.MeshBasicMaterial({
      color: 0x8fd66f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.spotSelectRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.32, 28), this.spotSelectMat);
    this.spotSelectRing.rotation.x = -Math.PI / 2;
    this.spotSelectRing.position.y = 0.14;
    this.spotSelectRing.visible = false;
    this.sc.add(this.spotSelectRing);

    // Tutorial Highlight Ring
    this.HL = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.4, 28),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.HL.rotation.x = -Math.PI / 2;
    this.HL.position.y = 0.18;
    this.HL.visible = false;
    this.sc.add(this.HL);

    // Seeker Vision Cone
    this.CG = new THREE.Group();
    const cn = new THREE.Mesh(
      new THREE.CircleGeometry(11, 24, -Math.PI / 2 - 0.9, 1.8),
      new THREE.MeshBasicMaterial({
        color: 0xffe08a,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    cn.rotation.x = -Math.PI / 2;
    cn.position.y = 0.12;
    this.CG.add(cn);
    this.CG.visible = false;
    this.sc.add(this.CG);

    // Night Flashlight attached to Seeker
    this.seekerSpotLight = new THREE.SpotLight(0xfff0b8, 0, 24, 0.85, 0.4, 1);
    this.seekerLightTarget = new THREE.Object3D();
    this.sc.add(this.seekerSpotLight, this.seekerLightTarget);
    this.seekerSpotLight.target = this.seekerLightTarget;
  }

  private createCharMesh(c: number, accessory?: string): THREE.Group {
    const h = new THREE.Group();
    const m = this.getMat(c);

    const sh = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.04;
    h.add(sh);

    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.8, 12), m);
    b.position.y = 0.7;
    h.add(b);
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), m);
    a.position.y = 1.1;
    h.add(a);
    const d = a.clone();
    d.position.y = 0.3;
    h.add(d);
    for (const e of [-1, 1]) this.sp(0.07, 0x111111, 0.15 * e, 1.18, 0.34, h);
    this.cy(0.41, 0.41, 0.2, 0xffffff, 0, 0.7, 0, h, 12);

    if (accessory === 'cap') {
      this.cy(0.41, 0.42, 0.16, 0x223344, 0, 1.42, 0, h, 12);
      this.bx(0.45, 0.06, 0.35, 0x223344, 0, 1.38, 0.34, h);
    } else if (accessory === 'bow') {
      this.bx(0.28, 0.16, 0.12, 0xff4081, -0.14, 1.48, 0, h);
      this.bx(0.28, 0.16, 0.12, 0xff4081, 0.14, 1.48, 0, h);
      this.sp(0.08, 0xffffff, 0, 1.48, 0, h);
    } else if (accessory === 'crown') {
      this.cy(0.32, 0.28, 0.24, 0xffd700, 0, 1.52, 0, h, 6);
    } else if (accessory === 'strawhat') {
      this.cy(0.65, 0.65, 0.06, 0xe6c27a, 0, 1.42, 0, h, 14);
      this.cy(0.34, 0.38, 0.22, 0xd4ad60, 0, 1.52, 0, h, 12);
    } else if (accessory === 'headphones') {
      this.bx(0.12, 0.26, 0.24, 0x222222, -0.42, 1.18, 0, h);
      this.bx(0.12, 0.26, 0.24, 0x222222, 0.42, 1.18, 0, h);
      this.bx(0.84, 0.08, 0.12, 0x222222, 0, 1.5, 0, h);
    } else if (accessory === 'glasses') {
      this.bx(0.55, 0.12, 0.08, 0x111111, 0, 1.19, 0.38, h);
    } else if (accessory === 'beanie') {
      this.sp(0.38, 0x2e6b34, 0, 1.35, 0, h);
      this.sp(0.12, 0xffffff, 0, 1.68, 0, h);
    } else if (accessory === 'bandana') {
      this.cy(0.42, 0.42, 0.14, 0xd84315, 0, 1.34, 0, h, 12);
    } else if (accessory === 'visor') {
      this.bx(0.54, 0.14, 0.22, 0x4fc3f7, 0, 1.24, 0.34, h);
    } else if (accessory === 'star') {
      this.cy(0.25, 0.25, 0.2, 0xffd54f, 0, 1.52, 0, h, 5);
    }

    this.sc.add(h);
    return h;
  }

  private buildCharactersAndProps() {
    this.P = FRIENDS_DATA.map((fd, i) => ({
      id: i,
      m: this.createCharMesh(fd.color, fd.accessory),
      x: 0,
      z: 0,
      a: 0,
      st: 'idle',
      spot: null,
      hid: false,
      vis: true,
      nm: fd.name,
      colorHex: fd.hex,
      archetype: fd.archetype,
      tgt: null,
      w: 0,
      rl: fd.relocateFreq,
      speedMult: fd.speedMult,
      boldness: fd.boldness,
      relocateBase: fd.relocateFreq,
      savingAll: false,
      bubbleText: '',
      bubbleTimer: 0,
      mem: createInitialMemory(i),
    }));
    this.P[0].m.scale.setScalar(0.86);
    this.me = this.P[0];

    const stallXs = [-8, -3, 2, 7];
    this.vend = stallXs.map((x, i) => {
      const m = this.createCharMesh([0xd08040, 0x40a0d0, 0xd0c040, 0x60c070][i]);
      m.position.set(x, 0, -10.9);
      m.rotation.y = 0;
      return m;
    });
    this.shop = [0, 1, 2, 3, 4].map((i) => ({
      m: this.createCharMesh([0xf09090, 0x90b0f0, 0xb0e090, 0xe0b0f0, 0xf0d090][i]),
      x: R(-7, 7),
      z: R(-7, -4),
      tx: 0,
      tz: 0,
      w: R(0, 3),
    }));

    const dogMk = (collarColor: number) => {
      const h = new THREE.Group();
      const sh = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.04;
      sh.scale.set(1.2, 0.85, 1);
      h.add(sh);

      this.bx(0.9, 0.5, 0.4, 0x9a6a3a, 0, 0.55, 0, h);
      this.sp(0.28, 0x9a6a3a, 0.55, 0.8, 0, h);
      this.bx(0.15, 0.3, 0.1, 0x5a3a1a, 0.62, 1.05, 0.15, h);
      this.cy(0.22, 0.22, 0.08, collarColor, 0.38, 0.7, 0, h, 8);
      for (const [a, b] of [
        [-0.3, 0.15],
        [-0.3, -0.15],
        [0.3, 0.15],
        [0.3, -0.15],
      ]) {
        this.bx(0.1, 0.35, 0.1, 0x7a4a2a, a, 0.18, b, h);
      }
      const tail = this.bx(0.12, 0.36, 0.12, 0x9a6a3a, -0.5, 0.82, 0, h);
      tail.rotation.z = 0.45;
      const heart = this.sp(0.18, 0xff5277, 0.55, 1.35, 0, h);
      heart.visible = false;
      this.sc.add(h);
      return { h, tail, heart };
    };

    this.dogs = [0, 1].map((i) => {
      const built = dogMk(i === 0 ? 0xff5252 : 0x40c4ff);
      return {
        name: i === 0 ? 'Caramelo' : 'Paçoca',
        m: built.h,
        tail: built.tail,
        heart: built.heart,
        x: R(-18, 18),
        z: R(-18, 18),
        tx: 0,
        tz: 0,
        w: 0,
        cd: R(8, 14),
        befriendedTimer: 0,
      };
    });

    // Interactive Soccer Ball
    this.ballGroup = new THREE.Group();
    const ballShadow = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.04;
    ballShadow.scale.setScalar(0.68);
    this.ballGroup.add(ballShadow);

    const ballCore = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), this.getMat(0xfafafa));
    ballCore.position.y = 0.36;
    this.ballGroup.add(ballCore);
    for (const [bx_, by_, bz_] of [
      [0, 0.68, 0],
      [0.3, 0.4, 0],
      [-0.3, 0.4, 0],
      [0, 0.4, 0.3],
      [0, 0.4, -0.3],
    ]) {
      this.sp(0.1, 0x1a1a1a, bx_, by_, bz_, this.ballGroup);
    }
    this.sc.add(this.ballGroup);
    this.ballGroup.position.set(this.ball.x, 0, this.ball.z);
  }

  private triggerBubble(p: CharEntity, category: 'found' | 'saved' | 'jailed' | 'taunt', custom?: string) {
    if (!this.modifiers.speechBubbles) return;
    const profile = FRIENDS_DATA[p.id] || FRIENDS_DATA[0];
    const list = profile.catchphrases[category];
    p.bubbleText = custom || list[Math.floor(Math.random() * list.length)];
    p.bubbleTimer = 3.2;
  }

  private spawnPingWave(x: number, z: number, colorNum: number, colorHex: string, maxRadius: number = 14) {
    const slot = this.pingPool.find((p) => !p.active) || this.pingPool[0];
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.radius = 1;
    slot.maxRadius = maxRadius;
    slot.colorHex = colorHex;
    slot.mat.color.setHex(colorNum);
    slot.mat.opacity = 0.85;
    slot.mesh.position.set(x, 0.16, z);
    slot.mesh.scale.set(1, 1, 1);
    slot.mesh.visible = true;
  }

  private spawnDust(x: number, z: number) {
    const slot = this.dustPool.find((d) => !d.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 0.42;
    slot.maxLife = 0.42;
    slot.mat.opacity = 0.6;
    slot.mesh.position.set(x + R(-0.25, 0.25), 0.18, z + R(-0.25, 0.25));
    slot.mesh.scale.setScalar(1);
    slot.mesh.visible = true;
  }

  private pickRoundChallenge(seekerIdx: number) {
    const role = seekerIdx === 0 ? 'seeker' : 'hider';
    const eligible = NEIGHBORHOOD_CHALLENGES.filter(
      (c) => c.roleFilter === 'any' || c.roleFilter === role
    );
    const chosen = eligible[Math.floor(Math.random() * eligible.length)];
    this.activeChallenge = chosen ? { challenge: chosen, completed: false } : null;
  }

  private tryCompleteChallenge(id: NeighborhoodChallenge['id']) {
    if (!this.activeChallenge || this.activeChallenge.completed) return;
    if (this.activeChallenge.challenge.id !== id) return;
    this.activeChallenge.completed = true;
    this.cb.onChallengeComplete(this.activeChallenge.challenge);
  }

  public setModifiers(next: GameModifiers) {
    this.modifiers = { ...next };
    this.applyTodLighting();
  }

  public setJoystick(x: number, z: number) {
    this.joy.x = x;
    this.joy.z = z;
  }

  public setSprintHeld(val: boolean) {
    this.S.sprintHeld = val;
  }

  public recenterCamera() {
    this.S.yaw = this.me.a + Math.PI;
    this.S.pit = 0.56;
    this.S.zoomDist = 12.5;
  }

  private applyTodLighting() {
    const d = this.TOD[this.S.tod];
    this.sc.background = new THREE.Color(d[1]);
    if (this.sc.fog) this.sc.fog.color.setHex(d[1]);
    this.hemi.intensity = d[2];
    this.sun.intensity = d[3];
    this.sun.color.setHex(d[4]);

    const isNight = this.S.tod === 2;
    const nightFx = isNight && this.modifiers.nightFlashlight;
    this.plazaLight.intensity = nightFx ? 1.45 : 0;
    this.seekerSpotLight.intensity = nightFx ? 2.0 : 0;
    this.firefliesGroup.visible = nightFx;
    this.cloudsGroup.visible = !isNight;
    this.starsGroup.visible = isNight;

    this.windowMeshes.forEach((wm) => {
      (wm.material as THREE.MeshBasicMaterial).color.setHex(nightFx ? 0xffd56b : 0x8ac4e8);
    });
    this.lampBulbs.forEach((lb) => {
      (lb.material as THREE.MeshBasicMaterial).color.setHex(nightFx ? 0xffe082 : 0xdbe6ec);
    });
  }

  public setTod(i: number) {
    this.S.tod = ((i % 3) + 3) % 3;
    this.applyTodLighting();
  }

  public cycleTod(forceIdx?: number) {
    sound.init();
    this.setTod(forceIdx !== undefined ? forceIdx : this.S.tod + 1);
  }

  public startMatch(seekerIdx: number) {
    sound.init();
    this.Tut.ep = null;
    this.S.tut = 0;
    this.S.prac = 0;
    this.HL.visible = false;
    this.cb.onRequestOverlay('none');
    this.setup(seekerIdx);
  }

  public skipCount() {
    this.S.t = Math.min(this.S.t, 0.05);
  }

  private setup(sk: number) {
    if (this.roundTimerId !== null) {
      window.clearTimeout(this.roundTimerId);
      this.roundTimerId = null;
    }
    this.S.sk = sk;
    this.S.ph = 'count';
    this.S.t = 30;
    this.S.lastCountdownTick = 6;
    this.S.clue = 8;
    this.S.jail = [];
    this.S.jc = 0;
    this.S.stamina = 100;
    this.S.ambientChatterCd = 12;
    this.S.round++;

    if (this.S.round > 1 && !this.S.tut && !this.S.prac) {
      this.setTod(this.S.tod + 1);
      this.cb.onStatIncrement('roundsPlayed');
    }

    if (!this.S.tut && !this.S.prac) {
      this.pickRoundChallenge(sk);
    } else {
      this.activeChallenge = null;
    }

    this.spots.forEach((s) => {
      s.hider = null;
      s.done = false;
      s.wob = 0;
      s.hot = false;
      s.m.rotation.z = 0;
      if (s.mk) {
        this.sc.remove(s.mk);
        (s.mk.material as THREE.Material).dispose();
        s.mk = null;
      }
    });

    const seeker = this.P[sk];
    // Place seeker first so NPCs know seeker position when picking initial spots
    seeker.x = 0;
    seeker.z = -3.6;
    seeker.a = 0;

    this.P.forEach((p, i) => {
      p.hid = false;
      p.vis = true;
      p.spot = null;
      p.tgt = null;
      p.w = 0;
      p.savingAll = false;
      p.bubbleTimer = 0;
      p.m.visible = true;
      p.m.rotation.x = 0;
      p.mem.suspicionTimer = 0;
      p.mem.stuckTimer = 0;

      // Trim burned spots memory gradually so NPCs eventually forgive old spots after a few rounds
      if (p.mem.burnedSpotIdxs.size > 4) {
        const firstBurned = p.mem.burnedSpotIdxs.values().next().value;
        if (firstBurned !== undefined) p.mem.burnedSpotIdxs.delete(firstBurned);
      }

      if (i === sk) {
        p.st = 'seek';
        p.x = 0;
        p.z = -3.6;
        p.a = 0;
      } else {
        const an = R(0, 6.283);
        const rr = R(4.8, 6.6);
        p.x = Math.cos(an) * rr;
        p.z = Math.sin(an) * rr;
        p.st = i ? 'run' : 'free';
        p.rl = R(p.relocateBase * 0.75, p.relocateBase * 1.35);
        if (i) {
          const chosenSpot = pickSpotForNpc(p, this.spots, seeker, this.dogs);
          if (chosenSpot) {
            p.spot = chosenSpot;
            chosenSpot.hider = p;
          }
        }
      }
      p.mem.prevX = p.x;
      p.mem.prevZ = p.z;
    });

    if (!this.S.tut && !this.S.prac) {
      this.cb.onToast(
        sk === 0
          ? 'Conte até 30 no pique! A turma está escolhendo esconderijos pelo bairro.'
          : `${this.P[sk].nm} está contando até 30! Corra e escolha seu esconderijo!`,
        3000
      );
    }
  }

  private over(h: CharEntity, seeker: CharEntity) {
    if (this.S.ph !== 'search' || h.st === 'jail' || h.st === 'found' || h === seeker) return;
    if (h.spot) {
      // Behavioral memory: NPC remembers this hiding spot was discovered!
      h.mem.burnedSpotIdxs.add(h.spot.idx);
      h.spot.hider = null;
      h.spot = null;
    }
    h.hid = false;
    h.vis = true;
    h.st = 'found';
    h.savingAll = false;
    h.m.visible = true;
    sound.found();
    this.triggerBubble(h, 'found');

    if (seeker === this.me && !this.S.tut && !this.S.prac) {
      this.cb.onStatIncrement('totalFound');
      this.cb.onAchievement('first_find', 15, 2);
      this.tryCompleteChallenge('find_friend');
    }

    this.cb.onToast(
      h === this.me
        ? '⚡ Você foi achado! Corra até o círculo amarelo (Pique) para se salvar!'
        : `⚡ ${h.nm} foi achado! Alcance antes que chegue ao pique!`,
      2600
    );
  }

  private captureAtChase(q: CharEntity, seeker: CharEntity) {
    q.st = 'jail';
    q.js = this.S.jc++;
    if (!this.S.jail.includes(q)) {
      this.S.jail.push(q);
    }
    sound.jailed();
    this.triggerBubble(q, 'jailed');

    const n = this.S.jail.length;
    this.cb.onToast(
      `${q === this.me ? 'Você foi pego' : `${q.nm} foi pego`} antes de chegar ao pique! (${n}/3)`,
      2400
    );

    if (n >= 3 && !this.S.tut && !this.S.prac) {
      this.S.ph = 'over';
      const nx = this.S.jail[0];
      sound.roundWin();
      if (seeker === this.me) {
        this.cb.onAchievement('three_streak', 45, 10);
      }
      this.cb.onCelebration(
        '🏆 3 PEGOS EM SEQUÊNCIA!',
        nx === this.me
          ? 'Você foi o primeiro preso e vai bater cara agora!'
          : `${nx.nm} foi o primeiro preso e será o próximo procurador!`,
        '#ffd54f'
      );
      this.roundTimerId = window.setTimeout(() => this.setup(this.P.indexOf(nx)), 3600);
    }
  }

  private inspectSpot(s: SpotEntity, seeker: CharEntity) {
    s.done = true;
    s.wob = 0;
    s.hot = false;
    s.m.rotation.z = 0;
    const f = s.hider && s.hider.hid && s.hider !== seeker ? s.hider : null;
    if (f) {
      this.over(f, seeker);
    } else if (seeker === this.me) {
      this.cb.onToast('Ninguém escondido aqui…', 1200);
    }
    if (!s.mk) {
      const k = new THREE.Mesh(
        this.sharedMarkerGeo,
        new THREE.MeshBasicMaterial({ color: f ? 0xffd54f : 0xaaaaaa })
      );
      k.position.set(s.x, 2.2, s.z);
      k.rotation.x = Math.PI;
      this.sc.add(k);
      s.mk = k;
    }
  }

  private assign(p: CharEntity) {
    const seeker = this.P[this.S.sk];
    const chosen = pickSpotForNpc(p, this.spots, seeker, this.dogs);
    if (!chosen) return;
    p.spot = chosen;
    chosen.hider = p;
    chosen.done = false;
    if (chosen.mk) {
      this.sc.remove(chosen.mk);
      (chosen.mk.material as THREE.Material).dispose();
      chosen.mk = null;
    }
    p.st = 'run';
    p.savingAll = false;
    p.hid = false;
    p.vis = true;
    p.m.visible = true;
  }

  private executeSalveTodos(rescuer: CharEntity) {
    if (this.S.jail.length === 0 || this.S.ph !== 'search') return;
    const rescuedCount = this.S.jail.length;
    this.S.jail.forEach((prisoner) => {
      if (prisoner === this.me) {
        this.me.st = 'free';
        this.me.hid = false;
        this.me.vis = true;
        this.me.m.visible = true;
      } else {
        this.assign(prisoner);
      }
    });
    this.S.jail = [];
    this.S.jc = 0;
    sound.salveTodos();
    this.spawnPingWave(0, 0, 0x8fd66f, '#8fd66f', 24);
    this.triggerBubble(rescuer, 'saved', '1, 2, 3 SALVO TODOS!!');

    if (rescuer === this.me) {
      this.cb.onStatIncrement('totalSalveTodos');
      this.cb.onAchievement('salve_todos', 50, 10);
      this.tryCompleteChallenge('salve_todos');
      this.cb.onCelebration(
        '🦸 1, 2, 3 SALVO TODOS!',
        `Você libertou ${rescuedCount} amigo(s) no pique e zerou a sequência!`,
        '#8fd66f'
      );
    } else {
      this.assign(rescuer);
      this.cb.onToast(
        `🦸 ${rescuer.nm} bateu no pique: "1, 2, 3 SALVO TODOS!" Todo mundo foi libertado!`,
        3200
      );
    }
  }

  public triggerAct() {
    const s = this.S.near;
    sound.init();
    if (this.me.st === 'jail') return;
    if (this.me.st === 'found') {
      this.cb.onToast('Corra até o círculo amarelo (Pique) para se salvar!', 1600);
      return;
    }
    if (this.me.hid) {
      const o = this.me.spot;
      this.me.hid = false;
      this.me.vis = true;
      this.me.m.visible = true;
      if (o) {
        o.hider = null;
        this.me.x = o.x + 1.7;
        this.me.z = o.z + 1.7;
      }
      this.me.spot = null;
      this.cb.onToast('Saiu do esconderijo! Troque de lugar ou corra para o pique!', 1800);
      return;
    }
    if (!s) return;
    if (this.S.sk === 0) {
      if (this.S.ph === 'search') {
        if (s.done) this.cb.onToast('Já inspecionado.', 1000);
        else this.inspectSpot(s, this.me);
      }
    } else {
      if (s.hider && s.hider !== this.me) {
        this.cb.onToast(`Já tem alguém aqui (${s.hider.nm})!`, 1400);
        return;
      }
      s.hider = this.me;
      this.me.spot = s;
      this.me.hid = true;
      this.me.x = s.x;
      this.me.z = s.z + (s.part ? 0.8 : 0);
      this.me.vis = s.part;
      this.me.m.visible = s.part;
      this.cb.onToast(
        s.part
          ? '⚠️ Mureta (Cobertura parcial): cuidado se o procurador olhar na sua direção!'
          : '🌿 Escondido! Gire a câmera para espiar ou assobie para provocar!',
        2200
      );
    }
  }

  public triggerSalveTodos() {
    sound.init();
    if (
      this.modifiers.salveTodosRule &&
      this.S.sk !== 0 &&
      this.S.jail.length > 0 &&
      Math.hypot(this.me.x, this.me.z) < 5.4
    ) {
      this.executeSalveTodos(this.me);
    }
  }

  public triggerWhistle() {
    sound.init();
    if (this.S.whistleCd > 0) return;
    this.S.whistleCd = 6;
    sound.whistle();
    this.spawnPingWave(this.me.x, this.me.z, 0x8fd66f, '#8fd66f', 18);
    this.triggerBubble(this.me, 'taunt');
    this.cb.onAchievement('cheeky_whistle', 25, 5);
    this.tryCompleteChallenge('whistle_taunt');
    this.cb.onToast('🎵 Fiu-fiu! Você assobiou para provocar o procurador (+25 XP)!', 2400);

    if (this.S.ph === 'search') {
      notifyAcousticStimulus(
        { x: this.me.x, z: this.me.z, radius: 22, source: 'whistle' },
        this.P[this.S.sk],
        this.P,
        this.spots
      );
    }
  }

  public triggerSonar() {
    sound.init();
    if (this.S.sonarCd > 0) return;
    this.S.sonarCd = 7;
    sound.sonarPulse();
    this.spawnPingWave(this.me.x, this.me.z, 0x6bb8ff, '#6bb8ff', 22);
    const occupied = this.spots
      .filter((s) => s.hider && s.hider.hid && !s.done && s.hider !== this.me)
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.me.x, a.z - this.me.z) - Math.hypot(b.x - this.me.x, b.z - this.me.z)
      );
    if (occupied.length > 0) {
      const closest = occupied[0];
      closest.wob = 2.0;
      this.spawnPingWave(closest.x, closest.z, 0xf0b958, '#f0b958', 9);
      const dist = Math.hypot(closest.x - this.me.x, closest.z - this.me.z);
      this.cb.onToast(
        dist < 10
          ? '🔥🔥🔥 PELANDO! Tem alguém escondido bem pertinho de você!'
          : dist < 20
          ? '🔥 QUENTE! Você ouviu galhos mexendo a poucos metros!'
          : '🌤️ MORNO! O ruído veio de um quarteirão mais adiante.',
        2600
      );
    } else {
      this.cb.onToast('❄️ Tudo quieto por aqui…', 1500);
    }
  }

  public triggerFeedDog() {
    sound.init();
    const closeDog = this.dogs.find((d) => Math.hypot(d.x - this.me.x, d.z - this.me.z) < 5.8);
    if (!closeDog) return;
    closeDog.befriendedTimer = 28;
    closeDog.cd = 28;
    closeDog.tx = -this.me.x + R(-10, 10);
    closeDog.tz = -this.me.z + R(-10, 10);
    closeDog.w = 0;
    sound.dogHappy();
    this.cb.onAchievement('caramelo_friend', 20, 4);
    this.tryCompleteChallenge('feed_dog');
    this.cb.onToast(
      `🦴 Você deu um biscoito para o ${closeDog.name}! Ele ficou seu amigo e foi farejar longe daqui!`,
      2800
    );
  }

  public triggerKickBall() {
    sound.init();
    const dx = this.ball.x - this.me.x;
    const dz = this.ball.z - this.me.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 4.6) return;
    this.ball.vx = (dx / d) * 18 + Math.sin(this.me.a) * 6;
    this.ball.vz = (dz / d) * 18 + Math.cos(this.me.a) * 6;
    sound.kickBall();
    this.spawnPingWave(this.ball.x, this.ball.z, 0xffffff, '#ffffff', 16);
    this.cb.onAchievement('gol_praca', 20, 4);
    this.tryCompleteChallenge('kick_ball');
    this.cb.onToast('⚽ Chutão na bola! O barulho vai chamar atenção do procurador!', 2300);

    if (this.S.ph === 'search') {
      notifyAcousticStimulus(
        { x: this.ball.x + (dx / d) * 7, z: this.ball.z + (dz / d) * 7, radius: 24, source: 'ball' },
        this.P[this.S.sk],
        this.P,
        this.spots
      );
    }
  }

  public spawnStreetVendor() {
    sound.init();
    const ty = Math.floor(Math.random() * 3);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const h = new THREE.Group();
    let sp_ = 6.0;
    let z = dir > 0 ? -2 : 2;
    if (ty === 0) {
      this.bx(3, 1.6, 1.6, 0xfdf6ee, 0, 1, 0, h);
      this.bx(3.02, 0.4, 1.62, 0xff8ab0, 0, 0.6, 0, h);
      this.bx(0.8, 0.8, 1.6, 0xffd0e0, -1.4, 0.7, 0, h);
      for (const x of [-1, 1]) this.cy(0.35, 0.35, 0.3, 0x222222, x, 0.3, 0.85, h).rotation.x = 1.57;
      this.cb.onToast('🍦 O sorveteiro está passando! (Ande colado nele para cobertura móvel!)', 2800);
    } else if (ty === 1) {
      sp_ = 3.2;
      z = dir > 0 ? -3.4 : 3.4;
      this.bx(1.4, 1, 1, 0xd03a2a, 0, 1, 0, h);
      this.cy(0.45, 0.45, 0.1, 0x222222, 0, 0.45, 0.6, h).rotation.x = 1.57;
      this.sp(0.5, 0xfff2b0, 0, 1.8, 0, h);
      this.cb.onToast('🍿 Pipoqueiro buzinando na rua!', 2600);
    } else {
      sp_ = 2.6;
      z = dir > 0 ? -3.6 : 3.6;
      const c = this.createCharMesh(0xf4a0c0);
      this.sc.remove(c);
      h.add(c);
      this.cy(0.03, 0.03, 1.4, 0xdddddd, 0.6, 1.2, 0, h, 6);
      this.sp(0.4, 0xff9ad0, 0.6, 1.9, 0, h);
      this.cb.onToast('🍭 Algodão doce passando pela praça!', 2600);
    }
    h.position.set(-dir * 62, 0, z);
    h.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.sc.add(h);
    this.evs.push({ m: h, ty, dir, sp: sp_, snd: 0 });
  }

  public setupSalveTodosDemo() {
    sound.init();
    this.Tut.ep = null;
    this.S.tut = 0;
    this.S.prac = 0;
    this.HL.visible = false;
    this.cb.onRequestOverlay('none');
    this.setup(1);
    this.S.ph = 'search';
    this.S.t = 140;
    this.S.jail = [this.P[2], this.P[3]];
    this.S.jc = 2;
    this.P[2].st = 'jail';
    this.P[2].js = 0;
    this.P[2].hid = false;
    this.P[2].m.visible = true;
    this.P[3].st = 'jail';
    this.P[3].js = 1;
    this.P[3].hid = false;
    this.P[3].m.visible = true;
    this.P[1].x = 17;
    this.P[1].z = 14;
    this.me.x = -7.5;
    this.me.z = -6;
    this.me.hid = false;
    this.me.vis = true;
    this.me.m.visible = true;
    this.cb.onToast(
      '🚨 Malu e Dudu estão presos no Pique (2/3)! Corra até o círculo amarelo e aperte "1, 2, 3 SALVO TODOS!"',
      4200
    );
  }

  // ---- Tutorials & Guided Practice ----
  private tr(sk: number, ph: string, o?: string) {
    this.evs.forEach((e) => this.sc.remove(e.m));
    this.evs.length = 0;
    this.S.round = 0;
    this.setup(sk);
    this.S.ph = ph;
    this.S.t = 999;
    this.P.forEach((p, i) => {
      p.fs = 0;
      if ((i > 1 || (i === 1 && sk === 0)) && o !== 'all') {
        if (p.spot) p.spot.hider = null;
        p.spot = null;
        p.st = 'tutx';
        p.hid = true;
        p.vis = false;
        p.m.visible = false;
        p.x = p.z = 500;
      }
    });
    if (o === 'me') {
      this.me.st = 'free';
      this.me.hid = false;
      this.me.vis = true;
      this.me.m.visible = true;
      this.me.spot = null;
      this.me.x = 0;
      this.me.z = -7;
    } else {
      this.me.st = 'free';
      this.me.hid = true;
      this.me.vis = false;
      this.me.m.visible = false;
      this.me.x = 500;
      this.me.z = 500;
    }
  }

  private claim(i: number, si: number, off: number) {
    const p = this.P[i];
    const s = this.spots[si];
    if (p.spot) p.spot.hider = null;
    p.spot = s;
    s.hider = p;
    p.x = s.x + off;
    p.z = s.z + off;
    p.st = 'run';
    p.hid = false;
    p.vis = true;
    p.m.visible = true;
  }

  private hideAt(i: number, si: number) {
    const p = this.P[i];
    const s = this.spots[si];
    if (p.spot) p.spot.hider = null;
    p.spot = s;
    s.hider = p;
    p.x = s.x;
    p.z = s.z + (s.part ? 0.8 : 0);
    p.st = 'hide';
    p.hid = true;
    p.vis = s.part;
    p.m.visible = s.part;
    p.rl = 999;
  }

  private hideMe(si: number) {
    const s = this.spots[si];
    s.hider = this.me;
    this.me.spot = s;
    this.me.hid = true;
    this.me.x = s.x;
    this.me.z = s.z;
    this.me.vis = false;
    this.me.m.visible = false;
  }

  private buildTutorialsAndPractice() {
    const sp_ = (si: number): [number, number] => [this.spots[si].x, this.spots[si].z];

    this.EP = [
      {
        n: TUTORIAL_EPISODE_TITLES[0],
        s: [
          {
            t: 'Um procurador e dez amigos escondidos. O procurador fica no pique (círculo amarelo) e conta até 30.',
            d: 4.5,
            c: [0, 34, 26, 0, 0, -2],
            hl: [0, 0],
            en: () => this.tr(1, 'tut', 'all'),
          },
          {
            t: 'Enquanto ele conta, todos contornam as casas e correm para escolher um esconderijo no bairro.',
            d: 4.5,
            c: [0, 42, 10, 0, 0, -2],
          },
          {
            t: 'Acabou a contagem: o procurador sai para inspecionar os esconderijos.',
            d: 6,
            c: { f: 1, o: [0, 13, 12] },
            en: () => {
              this.S.ph = 'search';
            },
          },
          {
            t: 'Pegou 3 em sequência? O primeiro preso vira o próximo procurador. É o rodízio do bairro!',
            d: 4,
            c: [0, 46, 20, 0, 0, 0],
          },
        ],
      },
      {
        n: TUTORIAL_EPISODE_TITLES[1],
        s: [16, 18, 19, 20, 21].map((si, k) => ({
          t:
            ['Arbusto', 'Vaso de planta', 'Barril', 'Caixote', 'Caçamba'][k] +
            ': o amigo corre até ele e desaparece de vista. O procurador precisa chegar perto e inspecionar.',
          d: 4,
          c: () => [this.spots[si].x + 6, 6, this.spots[si].z + 9, this.spots[si].x, 1, this.spots[si].z],
          hl: sp_(si),
          en: () => {
            if (k === 0) this.tr(1, 'tut');
            this.claim(2 + k, si, 5);
          },
        })),
      },
      {
        n: TUTORIAL_EPISODE_TITLES[2],
        cone: 1,
        s: [
          {
            t: 'A mureta é cobertura parcial: o amigo fica atrás dela, mas continua visível.',
            d: 3.8,
            c: [-8, 7, 19, -8, 1, 8],
            hl: sp_(17),
            en: () => {
              this.tr(1, 'tut');
              this.claim(2, 17, 5);
            },
          },
          {
            t: 'Se ele entrar no campo de visão do procurador (cone amarelo) sem paredes bloqueando, é achado na hora.',
            d: 6,
            c: [2, 12, 16, -8, 1, 12],
            en: () => {
              this.S.ph = 'search';
              this.P[1].x = -8;
              this.P[1].z = 24;
              this.P[1].a = Math.PI;
              this.P[1].tgt = this.spots[17];
            },
          },
          {
            t: 'Prefira esconderijos fechados (anel verde) quando o procurador estiver perto.',
            d: 3,
            c: [0, 36, 26, 0, 0, -2],
          },
        ],
      },
      {
        n: TUTORIAL_EPISODE_TITLES[3],
        s: [
          {
            t: 'Quando outro é o procurador, você corre até um esconderijo e toca em ESCONDER-SE.',
            d: 3.4,
            c: { f: 0, o: [0, 12, 12] },
            hl: sp_(18),
            en: () => this.tr(1, 'tut', 'me'),
            run: (dt) => {
              steerMove(this.me, 8, -3.3, 6, dt, this.solids, this.spots[18]);
            },
          },
          {
            t: 'Escondido! Ninguém te vê. Gire a câmera para espiar ao redor ou assobie para provocar!',
            d: 3,
            c: [8, 7, 6, 8, 1, -5],
            hl: sp_(18),
            en: () => this.hideMe(18),
          },
          {
            t: 'Quer trocar de lugar? Toque em SAIR e corra para outro esconderijo.',
            d: 4.6,
            c: { f: 0, o: [0, 12, 12] },
            hl: sp_(19),
            en: () => this.triggerAct(),
            run: (dt) => {
              steerMove(this.me, -7.3, -5.3, 6, dt, this.solids, this.spots[19]);
            },
          },
          {
            t: 'E se esconde de novo! Os amigos da praça também mudam de estratégia e evitam locais já descobertos.',
            d: 3.2,
            c: [-9, 7, 3, -9, 1, -7],
            hl: sp_(19),
            en: () => this.hideMe(19),
          },
        ],
      },
      {
        n: TUTORIAL_EPISODE_TITLES[4],
        s: [
          {
            t: 'O procurador vai até um esconderijo e INSPECIONA. Vazio: fica marcado com um cone cinza.',
            d: 3.8,
            c: { f: 1, o: [5, 10, 12] },
            hl: sp_(18),
            en: () => {
              this.tr(1, 'search');
              this.P[1].x = 0;
              this.P[1].z = -4;
              this.hideAt(2, 19);
              this.P[1].tgt = this.spots[18];
            },
          },
          {
            t: 'No barril tem alguém! O amigo é ACHADO e sai correndo.',
            d: 4.8,
            c: { f: 1, o: [0, 10, 12] },
            hl: sp_(19),
            en: () => {
              this.P[1].tgt = this.spots[19];
            },
          },
          {
            t: 'Agora começa a corrida! O amigo precisa alcançar o pique antes de ser pego.',
            d: 3.4,
            c: [0, 30, 18, -3, 0, -2],
            hl: [0, 0],
          },
        ],
      },
      {
        n: TUTORIAL_EPISODE_TITLES[5],
        cone: 1,
        s: [
          {
            t: 'Achado! Quem é achado corre sozinho até o pique (círculo amarelo) para se salvar.',
            d: 4.6,
            c: [4, 24, 20, 3, 0, -3],
            hl: [0, 0],
            en: () => {
              this.tr(1, 'search');
              this.hideAt(2, 18);
              this.P[1].x = 4;
              this.P[1].z = -9;
              this.P[1].tgt = this.spots[18];
            },
          },
          {
            t: 'Chegou antes de ser alcançado: "1, 2, 3 Salvo!", e a sequência de presos zera.',
            d: 2.6,
            c: [4, 24, 20, 3, 0, -3],
          },
          {
            t: 'Se o procurador alcançar antes do pique, o amigo fica preso esperando do lado de fora.',
            d: 4.8,
            c: [-12, 12, 8, -12, 0, -6],
            hl: 3,
            en: () => {
              this.S.jail = [];
              this.hideAt(3, 21);
              this.P[1].x = -11;
              this.P[1].z = -3;
              this.P[1].tgt = this.spots[21];
            },
            at: [
              [
                2.2,
                () => {
                  if (this.P[3].st === 'found') {
                    this.P[1].x = this.P[3].x + 0.7;
                    this.P[1].z = this.P[3].z + 0.7;
                  }
                },
              ],
            ],
          },
          {
            t: 'Prenda 3 em sequência para trocar o procurador — ou um escondido pode bater no pique e gritar SALVE TODOS!',
            d: 6.0,
            c: [0, 36, 22, 0, 0, -3],
            hl: 4,
            en: () => {
              this.S.jail = [];
              this.S.jc = 0;
              this.hideAt(4, 16);
              this.hideAt(5, 20);
              this.hideAt(6, 17);
            },
            at: [
              [
                0.4,
                () => {
                  this.over(this.P[4], this.P[1]);
                  this.captureAtChase(this.P[4], this.P[1]);
                },
              ],
              [
                1.8,
                () => {
                  this.over(this.P[5], this.P[1]);
                  this.captureAtChase(this.P[5], this.P[1]);
                },
              ],
              [
                3.2,
                () => {
                  this.over(this.P[6], this.P[1]);
                  this.captureAtChase(this.P[6], this.P[1]);
                },
              ],
            ],
          },
        ],
      },
      {
        n: TUTORIAL_EPISODE_TITLES[6],
        s: [
          {
            t: 'Caramelo e Paçoca circulam pelo bairro. Quando farejam alguém, latem e soltam uma onda sonora!',
            d: 5.5,
            c: () => [this.dogs[0].x + 4, 6, this.dogs[0].z + 8, this.dogs[0].x, 1, this.dogs[0].z],
            en: () => {
              this.tr(1, 'search');
              this.hideAt(2, 19);
              this.P[1].x = 6;
              this.P[1].z = -2;
              this.P[1].tgt = this.spots[22];
              const d = this.dogs[0];
              d.x = d.tx = -3;
              d.z = d.tz = -4;
              d.w = 9;
              d.cd = 0.8;
              this.dogs[1].x = 40;
              this.dogs[1].z = 40;
            },
            at: [
              [
                1.2,
                () =>
                  this.cb.onToast(
                    '🐕 Au! O Caramelo farejou alguém na área (você pode dar biscoito a ele!).',
                    2400
                  ),
              ],
            ],
          },
          {
            t: 'Esconderijos ocupados também balançam de vez em quando. Fique de olho!',
            d: 4.4,
            c: [14, 5, 14, 14, 1, 6],
            hl: sp_(20),
            en: () => {
              this.tr(1, 'search');
              this.hideAt(3, 20);
              this.P[1].x = -20;
              this.P[1].z = -4;
              this.P[1].tgt = this.spots[23];
            },
            at: [
              [0.3, () => (this.spots[20].wob = 1.4)],
              [2.4, () => (this.spots[20].wob = 1.4)],
            ],
          },
        ],
      },
      {
        n: TUTORIAL_EPISODE_TITLES[7],
        s: [
          {
            t: 'O horário muda a cada rodada: Manhã ensolarada com nuvens suaves…',
            d: 2.4,
            c: [0, 36, 26, 0, 0, 0],
            en: () => {
              this.tr(1, 'tut');
              this.setTod(0);
            },
          },
          {
            t: '…Tardezinha dourada…',
            d: 2.4,
            c: [0, 36, 26, 0, 0, 0],
            en: () => this.setTod(1),
          },
          {
            t: '…e Noite com estrelas, postes acesos, janelas iluminadas, vagalumes e lanterna 3D!',
            d: 3.6,
            c: [0, 32, 22, 0, 0, 0],
            en: () => this.setTod(2),
          },
          {
            t: 'Sorveteiro, pipoqueiro e algodão doce passam na rua — e servem de cobertura móvel!',
            d: 6.5,
            c: [-10, 5, 12, 0, 1, 0],
            en: () => {
              this.setTod(0);
              this.spawnStreetVendor();
            },
            at: [[2.8, () => this.spawnStreetVendor()]],
          },
        ],
      },
    ];

    this.PR = [
      {
        t: 'Mova seu personagem com o joystick (ou WASD / Setas) até o círculo branco.',
        g: () => [10, 0],
        ok: () => Math.hypot(this.me.x - 10, this.me.z) < 1.9,
      },
      {
        t: 'Arraste o dedo na tela (ou o mouse) para girar a câmera em torno da praça.',
        ok: () => Math.abs(this.S.yaw - this.Prac.y0) > 1.0,
      },
      {
        t: 'Vá até o vaso de planta marcado pelo círculo branco e toque em ESCONDER-SE (ou tecla E).',
        g: () => sp_(18),
        ok: () => this.me.hid && this.me.spot === this.spots[18],
      },
      {
        t: 'Escondido! Agora toque em SAIR para deixar o vaso de planta.',
        ok: () => !this.me.hid,
      },
      {
        t: 'Trocar de esconderijo vale! Corra até o barril marcado e esconda-se nele.',
        g: () => sp_(19),
        ok: () => this.me.hid && this.me.spot === this.spots[19],
      },
      {
        t: 'Agora você é o procurador! Vá até o vaso de planta e toque em INSPECIONAR.',
        g: () => sp_(18),
        en: () => {
          this.tr(0, 'search', 'me');
          this.me.x = 0;
          this.me.z = -5;
          this.me.a = 0;
          this.hideAt(2, 19);
          this.P[2].fs = 2.6;
          this.S.jail = [];
        },
        ok: () => this.spots[18].done,
      },
      {
        t: 'Vazio! Agora inspecione o barril: tem alguém escondido lá dentro!',
        g: () => sp_(19),
        ok: () => this.P[2].st === 'found' || this.S.jail.length >= 1,
      },
      {
        t: 'Malu saiu correndo! Segure CORRER (ou Shift) e alcance ela antes que chegue ao pique!',
        g: () => [0, 0],
        ok: () => this.P[2].st !== 'found',
      },
      {
        t: '🎉 Prática concluída! Agora vamos começar uma partida completa na praça. Boa sorte!',
        ok: () => this.Prac.t > 3.5,
      },
    ];
  }

  public startTutorialEpisode(idx: number) {
    sound.init();
    this.S.prac = 0;
    this.Tut.i = idx;
    this.Tut.ep = this.EP[idx];
    this.S.tut = 1;
    this.Tut.pz = false;
    this.cb.onRequestOverlay('none');
    this.tutGo(0);
  }

  private tutGo(n: number) {
    const e = this.Tut.ep;
    if (!e || n >= e.s.length) {
      const finishedIdx = this.Tut.i;
      this.tutQuiet();
      this.cb.onTutorialEpisodeComplete(finishedIdx);
      this.cb.onRequestOverlay('tutMenu');
      return;
    }
    this.Tut.si = n;
    this.Tut.t = 0;
    this.Tut.f = [];
    const s = e.s[n];
    if (s.en) s.en();
  }

  private tutQuiet() {
    this.HL.visible = false;
    this.CG.visible = false;
    this.S.tut = 0;
    this.Tut.ep = null;
  }

  public toggleTutPause() {
    this.Tut.pz = !this.Tut.pz;
  }

  public repeatTutEpisode() {
    this.startTutorialEpisode(this.Tut.i);
  }

  public nextTutScene() {
    this.tutGo(this.Tut.si + 1);
  }

  public exitTutToMenu() {
    this.tutQuiet();
    this.cb.onRequestOverlay('tutMenu');
  }

  public closeTutCompletely() {
    if (this.S.tut) {
      this.tutQuiet();
      this.S.ph = 'idle';
      this.setTod(0);
      this.cb.onRequestOverlay('start');
    } else {
      this.cb.onRequestOverlay('none');
    }
  }

  public startGuidedPractice() {
    sound.init();
    this.tutQuiet();
    this.S.prac = 1;
    this.cb.onRequestOverlay('none');
    this.tr(1, 'tut', 'me');
    this.me.a = 0;
    this.pracGo(0);
  }

  private pracGo(n: number) {
    this.Prac.i = n;
    this.Prac.t = 0;
    this.Prac.y0 = this.S.yaw;
    const s = this.PR[n];
    if (s.en) s.en();
    if (n > 0) sound.found();
  }

  public skipPracticeStep() {
    if (this.Prac.i >= this.PR.length - 1) {
      this.cb.onPracticeComplete();
      this.exitPractice(true);
    } else {
      this.pracGo(this.Prac.i + 1);
    }
  }

  public exitPractice(playAfter: boolean) {
    this.S.prac = 0;
    this.HL.visible = false;
    if (playAfter) {
      this.setup(0);
    } else {
      this.S.ph = 'idle';
      this.setTod(0);
      this.cb.onRequestOverlay('start');
    }
  }

  // ---- Main Simulation Tick ----
  private upd(dt: number, nowMs: number) {
    const sk = this.P[this.S.sk];
    const active = this.S.ph === 'count' || this.S.ph === 'search';

    if (this.S.sonarCd > 0) this.S.sonarCd = Math.max(0, this.S.sonarCd - dt);
    if (this.S.whistleCd > 0) this.S.whistleCd = Math.max(0, this.S.whistleCd - dt);

    // Drift clouds subtly
    if (this.cloudsGroup.visible) {
      this.cloudsGroup.children.forEach((c, idx) => {
        c.position.x += dt * (0.4 + (idx % 3) * 0.22);
        if (c.position.x > 65) c.position.x = -65;
      });
    }

    // Pulse Pique ring when chase or rescue is active
    const piqueUrgent =
      this.S.ph === 'search' &&
      (this.me.st === 'found' || (this.S.sk !== 0 && this.S.jail.length > 0 && this.modifiers.salveTodosRule));
    const ringScale = piqueUrgent ? 1 + Math.sin(nowMs * 0.008) * 0.045 : 1;
    this.piqueRing.scale.set(ringScale, ringScale, 1);

    // Phase timers & Countdown sound ticks
    if (active && !this.S.tut && !this.S.prac) {
      this.S.t -= dt;
      if (this.S.ph === 'count') {
        const ceilT = Math.ceil(this.S.t);
        if (ceilT <= 5 && ceilT > 0 && ceilT < this.S.lastCountdownTick) {
          this.S.lastCountdownTick = ceilT;
          sound.tick(ceilT <= 2);
        }
        if (this.S.t <= 0) {
          this.S.ph = 'search';
          this.S.t = 150;
          sound.goSignal();
          this.cb.onToast(
            this.S.sk === 0
              ? '🔎 Contagem encerrada: Lá vou eu procurar!'
              : `🔎 ${this.P[this.S.sk].nm} começou a procurar!`,
            2400
          );
        }
      } else if (this.S.t <= 0) {
        this.S.ph = 'over';
        sound.roundWin();
        this.cb.onCelebration(
          '⏱ TEMPO ESGOTADO!',
          'Os escondidos sobreviveram! O procurador tenta de novo.',
          '#8fd66f'
        );
        this.roundTimerId = window.setTimeout(() => this.setup(this.S.sk), 3200);
      }
    }

    // Spontaneous neighborhood social chatter (living microcosm!)
    if (this.S.ph === 'search' && !this.S.tut && !this.S.prac && this.modifiers.speechBubbles) {
      this.S.ambientChatterCd -= dt;
      if (this.S.ambientChatterCd <= 0) {
        this.S.ambientChatterCd = R(13, 20);
        const candidates = this.P.filter((p) => p.id !== 0 && p.st === 'hide' && p.bubbleTimer <= 0);
        if (candidates.length > 0) {
          const speaker = candidates[Math.floor(Math.random() * candidates.length)];
          if (Math.hypot(speaker.x - this.me.x, speaker.z - this.me.z) < 28) {
            this.triggerBubble(speaker, 'taunt');
          }
        }
      }
    }

    // NPCs update with obstacle collision & 3-layer AI brain!
    this.P.forEach((p, i) => {
      if (p.bubbleTimer > 0) p.bubbleTimer = Math.max(0, p.bubbleTimer - dt);
      if (p.mem.suspicionTimer > 0) p.mem.suspicionTimer = Math.max(0, p.mem.suspicionTimer - dt);
      if (i === 0) return;

      const baseRunSpd = 6.8 * p.speedMult;
      if (p.st === 'run' && p.spot) {
        const targetZ = p.spot.z + (p.spot.part ? 0.8 : 0);
        if (steerMove(p, p.spot.x, targetZ, baseRunSpd, dt, this.solids, p.spot, 0.85)) {
          p.x = p.spot.x;
          p.z = targetZ;
          p.st = 'hide';
          p.rl = R(p.relocateBase * 0.8, p.relocateBase * 1.45);
          p.hid = true;
          p.vis = p.spot.part;
          p.m.visible = p.spot.part;
        }
      }
      if (p.st === 'found') {
        // Sprint around obstacles toward the Pique ring (stop at radius 3.8)
        steerMove(p, 0, 0, p.fs || 6.45 * p.speedMult, dt, this.solids, null, 3.7);
      }
      if (p.st === 'hide' && this.S.ph === 'search' && !this.S.tut && !this.S.prac) {
        p.rl -= dt;
        // Coordinated Rescue ("1, 2, 3 Salvo Todos!") — at most 1 NPC at a time
        if (shouldAttemptCoordinatedRescue(p, sk, this.P, this.S.jail.length, this.modifiers.salveTodosRule)) {
          const o = p.spot;
          if (o) o.hider = null;
          p.spot = null;
          p.hid = false;
          p.vis = true;
          p.m.visible = true;
          p.st = 'rescue';
          p.savingAll = true;
          this.triggerBubble(p, 'taunt', 'Vou salvar todo mundo no pique!');
        } else if (p.rl <= 0) {
          p.rl = R(p.relocateBase * 0.8, p.relocateBase * 1.45);
          const o = p.spot;
          if (o) o.hider = null;
          p.hid = false;
          p.vis = true;
          p.m.visible = true;
          this.assign(p);
        }
      }
      if (p.st === 'rescue') {
        if (steerMove(p, 0, 0, 7.1 * p.speedMult, dt, this.solids, null, 4.1)) {
          this.executeSalveTodos(p);
        }
      }
      if (p.st === 'jail') {
        const k = p.js || 0;
        const an = 1.2 + k * 0.55;
        p.x = Math.cos(an) * 5.4;
        p.z = Math.sin(an) * 5.4;
        p.m.visible = true;
      }
      if (p.st === 'seek' && this.S.ph === 'search') {
        const fr = this.P.find(
          (q) => (q.st === 'found' || q.st === 'rescue') && Math.hypot(q.x - p.x, q.z - p.z) < 32
        );
        if (fr) {
          steerMove(p, fr.x, fr.z, 6.2 * p.speedMult, dt, this.solids, null, 0.9);
        } else {
          if (!p.tgt || p.tgt.done) {
            p.tgt = pickNextSearchTarget(p, this.spots);
            p.w = 0;
          }
          if (p.tgt) {
            if (steerMove(p, p.tgt.x + 1.35, p.tgt.z + 1.35, 5.7 * p.speedMult, dt, this.solids, p.tgt, 1.35)) {
              p.w += dt;
              if (p.w > 0.72) this.inspectSpot(p.tgt, p);
            }
          }
        }
      }

      const isMoving =
        p.st === 'run' || p.st === 'found' || p.st === 'rescue' || (p.st === 'seek' && this.S.ph === 'search');
      p.m.position.set(p.x, isMoving ? Math.abs(Math.sin(nowMs * 0.013 + i)) * 0.13 : 0, p.z);
      p.m.rotation.y = p.a;
    });

    // Vision Cone & Flashlight
    if (!this.S.tut) {
      this.CG.visible = this.modifiers.seekerVisionCone && this.S.ph === 'search';
      this.CG.position.set(sk.x, 0, sk.z);
      this.CG.rotation.y = sk.a;
    }

    if (this.S.tod === 2 && this.modifiers.nightFlashlight) {
      this.seekerSpotLight.position.set(sk.x, 1.5, sk.z);
      this.seekerLightTarget.position.set(sk.x + Math.sin(sk.a) * 10, 0.2, sk.z + Math.cos(sk.a) * 10);
    }

    if (this.firefliesGroup.visible) {
      const nowSec = nowMs * 0.002;
      this.fireflies.forEach((ff) => {
        ff.mesh.position.x = ff.baseX + Math.sin(nowSec + ff.phase) * 0.8;
        ff.mesh.position.y = 0.8 + Math.abs(Math.cos(nowSec * 0.7 + ff.phase)) * 1.1;
        ff.mesh.position.z = ff.baseZ + Math.cos(nowSec + ff.phase) * 0.8;
      });
    }

    // Layer 1 Visual Perception (with real house/coreto occlusion) + Chase Resolution
    if (this.S.ph === 'search') {
      this.P.forEach((h, i) => {
        if (i !== this.S.sk && h.st !== 'jail') {
          const inCover = h === this.me && this.S.inVendorCover && this.modifiers.mobileVendorCover;
          if (canSeekerSee(sk, h, this.solids, inCover)) {
            this.over(h, sk);
          }
        }
      });
      this.P.forEach((q) => {
        if (q.st !== 'found') return;
        if (Math.hypot(sk.x - q.x, sk.z - q.z) < 1.55) {
          this.captureAtChase(q, sk);
        } else if (Math.hypot(q.x, q.z) < 4.3) {
          this.S.jail.forEach((prisoner) => {
            if (prisoner === this.me) {
              this.me.st = 'free';
            } else {
              this.assign(prisoner);
            }
          });
          this.S.jail = [];
          this.S.jc = 0;

          if (q === this.me) {
            this.me.st = 'free';
            if (!this.S.tut && !this.S.prac) {
              this.cb.onStatIncrement('totalSelfSaves');
              this.cb.onAchievement('self_save', 30, 6);
            }
          } else {
            this.assign(q);
          }
          sound.selfSave();
          this.spawnPingWave(0, 0, 0xffd54f, '#ffd54f', 18);
          this.triggerBubble(q, 'saved');
          this.cb.onToast(
            `⚡ ${q === this.me ? '1, 2, 3 Você se salvou' : `1, 2, 3 ${q.nm} se salvou`} no pique! A sequência zerou.`,
            2500
          );
        }
      });
    }

    // Wobbling Clues
    this.spots.forEach((s) => {
      if (s.wob > 0) {
        s.wob -= dt;
        s.m.rotation.z = Math.sin(s.wob * 40) * 0.12;
        if (s.wob <= 0) s.m.rotation.z = 0;
      }
    });
    if (this.S.ph === 'search' && !this.S.tut && !this.S.prac) {
      this.S.clue -= dt;
      if (this.S.clue <= 0) {
        this.S.clue = R(6, 9);
        const c = this.spots.filter((s) => s.hider && s.hider.hid && !s.done && s.hider !== this.me);
        if (c.length) {
          const s = c[Math.floor(Math.random() * c.length)];
          s.wob = 1.4;
          if (Math.hypot(s.x - this.me.x, s.z - this.me.z) < 26 && this.S.sk === 0) {
            this.cb.onToast('👀 Algo se mexeu num esconderijo por perto…', 1600);
          }
        }
      }
    }

    // Dogs AI (with obstacle collision & acoustic perception trigger)
    this.dogs.forEach((d, idx) => {
      if (d.befriendedTimer > 0) d.befriendedTimer = Math.max(0, d.befriendedTimer - dt);
      d.heart.visible = d.befriendedTimer > 0;
      if (d.heart.visible) d.heart.position.y = 1.32 + Math.sin(nowMs * 0.008) * 0.1;

      const wagSpeed = d.befriendedTimer > 0 ? 0.028 : 0.011;
      d.tail.rotation.x = Math.sin(nowMs * wagSpeed + idx) * (d.befriendedTimer > 0 ? 0.55 : 0.25);

      d.w -= dt;
      if (d.w <= 0 && steerSimpleActor(d, d.tx, d.tz, 2.7, dt, this.solids)) {
        d.tx = R(-28, 28);
        d.tz = R(-28, 28);
        d.w = R(0.6, 3.0);
      }
      d.cd -= dt;
      if (d.cd <= 0 && this.S.ph === 'search') {
        const c = this.spots.filter(
          (s) =>
            s.hider &&
            s.hider.hid &&
            !s.done &&
            Math.hypot(s.x - d.x, s.z - d.z) < 16 &&
            !(d.befriendedTimer > 0 && s.hider === this.me)
        );
        if (c.length) {
          d.cd = R(14, 22);
          d.w = 3;
          c[0].hot = true;
          const v = cl(1 - Math.hypot(d.x - this.me.x, d.z - this.me.z) / 45, 0.1, 1);
          sound.bark(v);
          this.spawnPingWave(d.x, d.z, 0xf0b958, '#f0b958', 15);
          notifyAcousticStimulus({ x: d.x, z: d.z, radius: 18, source: 'bark' }, sk, this.P, this.spots);
          if (this.S.sk === 0 && v > 0.2) {
            this.cb.onToast(`🐕 Au! O ${d.name} farejou alguém escondido na área!`, 2200);
          }
        } else {
          d.cd = 3;
        }
      }
      d.m.position.set(d.x, 0, d.z);
      d.m.rotation.y = Math.atan2(d.tx - d.x, d.tz - d.z);
    });

    // Soccer Ball Physics
    if (Math.hypot(this.ball.vx, this.ball.vz) > 0.05) {
      let nbx = cl(this.ball.x + this.ball.vx * dt, -56, 56);
      let nbz = cl(this.ball.z + this.ball.vz * dt, -56, 56);
      if (collidesWithSolids(nbx, this.ball.z, this.solids, 0.36)) {
        this.ball.vx *= -0.6;
        nbx = this.ball.x;
      }
      if (collidesWithSolids(this.ball.x, nbz, this.solids, 0.36)) {
        this.ball.vz *= -0.6;
        nbz = this.ball.z;
      }
      this.ball.x = nbx;
      this.ball.z = nbz;
      this.ball.vx *= Math.exp(-2.4 * dt);
      this.ball.vz *= Math.exp(-2.4 * dt);
      this.ballGroup.position.set(this.ball.x, Math.abs(Math.sin(nowMs * 0.02)) * 0.14, this.ball.z);
      this.ballGroup.rotation.x += this.ball.vz * dt * 1.5;
      this.ballGroup.rotation.z -= this.ball.vx * dt * 1.5;
    } else {
      this.ballGroup.position.set(this.ball.x, 0, this.ball.z);
    }

    // Update Pooled Ping Waves
    for (let i = 0; i < this.pingPool.length; i++) {
      const pw = this.pingPool[i];
      if (!pw.active) continue;
      pw.radius += dt * 11;
      pw.mesh.scale.set(pw.radius, pw.radius, 1);
      pw.mat.opacity = Math.max(0, 0.85 * (1 - pw.radius / pw.maxRadius));
      if (pw.radius >= pw.maxRadius) {
        pw.active = false;
        pw.mesh.visible = false;
      }
    }

    // Update Pooled Dust Particles
    for (let i = 0; i < this.dustPool.length; i++) {
      const dp = this.dustPool[i];
      if (!dp.active) continue;
      dp.life -= dt;
      dp.mesh.position.y += dt * 0.6;
      dp.mesh.scale.setScalar(1 + (1 - dp.life / dp.maxLife) * 1.2);
      dp.mat.opacity = Math.max(0, (dp.life / dp.maxLife) * 0.55);
      if (dp.life <= 0) {
        dp.active = false;
        dp.mesh.visible = false;
      }
    }

    // Fairground Shoppers & Vendors
    this.shop.forEach((s) => {
      s.w -= dt;
      if (s.w <= 0 && steerSimpleActor(s, s.tx, s.tz, 1.6, dt, this.solids)) {
        s.tx = R(-8, 8);
        s.tz = R(-8, -4);
        s.w = R(1, 4);
      }
      s.m.position.set(s.x, 0, s.z);
      s.m.rotation.y = Math.atan2(s.tx - s.x, s.tz - s.z);
    });
    this.vend.forEach((v, i) => {
      v.position.y = Math.abs(Math.sin(nowMs * 0.003 + i)) * 0.06;
    });

    // Street Vendor Events & Mobile Cover
    if (active && !this.S.tut && !this.S.prac) {
      this.evT -= dt;
      if (this.evT <= 0) {
        this.evT = R(32, 48);
        this.spawnStreetVendor();
      }
    }
    let nearMovingVendor = false;
    for (let i = this.evs.length - 1; i >= 0; i--) {
      const e = this.evs[i];
      e.m.position.x += e.dir * e.sp * dt;
      if (Math.hypot(e.m.position.x - this.me.x, e.m.position.z - this.me.z) < 3.4) {
        nearMovingVendor = true;
      }
      e.snd -= dt;
      if (e.snd <= 0) {
        e.snd = e.ty === 0 ? 4.5 : e.ty === 1 ? 5 : 9;
        const v = cl(1 - Math.hypot(e.m.position.x - this.me.x, e.m.position.z - this.me.z) / 50, 0.08, 1);
        if (e.ty === 0) sound.jingle(v);
        else if (e.ty === 1) sound.horn(v);
        else sound.seq([784, 880, 784], 'sine', 0.04 * v, 0.2);
      }
      if (Math.abs(e.m.position.x) > 70) {
        this.sc.remove(e.m);
        this.evs.splice(i, 1);
      }
    }
    if (nearMovingVendor && !this.S.inVendorCover && this.S.sk !== 0 && this.modifiers.mobileVendorCover) {
      this.cb.onAchievement('vendor_stealth', 25, 5);
      this.tryCompleteChallenge('vendor_cover');
    }
    this.S.inVendorCover = nearMovingVendor && this.modifiers.mobileVendorCover;

    // Player Movement & Sprint
    const can = this.me.st === 'free' || this.me.st === 'found' || (this.S.sk === 0 && this.S.ph === 'search');
    let ix =
      this.joy.x +
      (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) -
      (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0);
    let iz =
      this.joy.z +
      (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0) -
      (this.keys.KeyW || this.keys.ArrowUp ? 1 : 0);
    const mg = Math.hypot(ix, iz);
    if (mg > 1) {
      ix /= mg;
      iz /= mg;
    }
    const y = this.S.yaw;
    const dx = ix * Math.cos(y) + iz * Math.sin(y);
    const dz = -ix * Math.sin(y) + iz * Math.cos(y);
    const mv = can && !this.me.hid && mg > 0.12;

    const wantsSprint = Boolean(this.keys.ShiftLeft || this.keys.ShiftRight || this.keys.Space || this.S.sprintHeld);
    const isSprinting = mv && wantsSprint && this.S.stamina > 4;

    if (isSprinting) {
      this.S.stamina = Math.max(0, this.S.stamina - dt * 26);
      this.S.dustCd -= dt;
      if (this.S.dustCd <= 0) {
        this.S.dustCd = 0.11;
        this.spawnDust(this.me.x, this.me.z);
      }
    } else {
      this.S.stamina = Math.min(100, this.S.stamina + dt * 18);
    }

    if (mv) {
      const s = (isSprinting ? 9.4 : 6.0) * dt;
      let nx = this.me.x + dx * s;
      let nz = this.me.z + dz * s;
      if (!collidesWithSolids(this.me.x, this.me.z, this.solids, 0.5)) {
        if (collidesWithSolids(nx, this.me.z, this.solids, 0.5)) nx = this.me.x;
        if (collidesWithSolids(this.me.x, nz, this.solids, 0.5)) nz = this.me.z;
      }
      this.me.x = cl(nx, -59.5, 59.5);
      this.me.z = cl(nz, -59.5, 59.5);
      this.me.a = Math.atan2(dx, dz);

      if (this.modifiers.dogTreatsAndBall && Math.hypot(this.ball.x - this.me.x, this.ball.z - this.me.z) < 0.95) {
        this.ball.vx = dx * 12;
        this.ball.vz = dz * 12;
        sound.kickBall();
      }
    }

    if (this.me.st === 'jail') {
      const k = this.me.js || 0;
      const an = 1.2 + k * 0.55;
      this.me.x = Math.cos(an) * 5.4;
      this.me.z = Math.sin(an) * 5.4;
    }

    this.me.m.position.set(this.me.x, mv ? Math.abs(Math.sin(nowMs * 0.015)) * 0.12 : 0, this.me.z);
    this.me.m.rotation.y = this.me.a;

    // Nearest Spot Detection & 3D Target Ring Highlight
    let best = 2.95;
    let nearestSpot: SpotEntity | null = null;
    if ((this.S.sk === 0 ? this.S.ph === 'search' : true) && !this.me.hid && this.me.st !== 'jail' && this.S.ph !== 'over') {
      for (const s of this.spots) {
        const d = Math.hypot(s.x - this.me.x, s.z - this.me.z);
        if (d < best) {
          best = d;
          nearestSpot = s;
        }
      }
    }
    this.S.near = nearestSpot;

    if (nearestSpot && !this.S.tut) {
      this.spotSelectRing.visible = true;
      this.spotSelectRing.position.set(nearestSpot.x, 0.14, nearestSpot.z);
      const pulse = 1 + Math.sin(nowMs * 0.008) * 0.1;
      this.spotSelectRing.scale.set(pulse, pulse, 1);
      if (this.S.sk === 0) {
        this.spotSelectMat.color.setHex(nearestSpot.done ? 0x888888 : 0x6bb8ff);
      } else {
        this.spotSelectMat.color.setHex(nearestSpot.part ? 0xf0b958 : 0x8fd66f);
      }
    } else {
      this.spotSelectRing.visible = false;
    }

    // Camera Follow + Wall Avoidance + Translucent Trees!
    const lock = this.S.sk === 0 && this.S.ph === 'count';
    const camDist = lock ? 25 : this.S.zoomDist;
    const pit = lock ? 0.95 : this.S.pit;
    const cp = Math.cos(pit);
    if (!this.S.tut) {
      this._camTarget.set(
        this.me.x + Math.sin(y) * camDist * cp,
        2 + camDist * Math.sin(pit),
        this.me.z + Math.cos(y) * camDist * cp
      );
      if (!lock) {
        resolveCameraObstacles(this.me.x, this.me.z, this._camTarget, this.solids);
      }
      this.cam.position.lerp(this._camTarget, 1 - Math.exp(-dt * 5.8));
      this.cam.lookAt(this.me.x, 1, this.me.z);
      updateTreeOcclusion(this.me.x, this.me.z, this.cam.position, this.trees);
    }

    // Tutorial / Practice Tick
    if (this.S.tut && this.Tut.ep && !this.Tut.pz) {
      const s = this.Tut.ep.s[this.Tut.si];
      this.Tut.t += dt;
      const c = typeof s.c === 'function' ? s.c() : s.c;
      let tp: number[];
      let lk: number[];
      if (!Array.isArray(c)) {
        const p = this.P[c.f];
        tp = [p.x + c.o[0], c.o[1], p.z + c.o[2]];
        lk = [p.x, 1, p.z];
      } else {
        tp = c;
        lk = [c[3], c[4], c[5]];
      }
      this._camTarget.set(tp[0], tp[1], tp[2]);
      this.cam.position.lerp(this._camTarget, 1 - Math.exp(-dt * 2.5));
      this._tutLookGoal.set(lk[0], lk[1], lk[2]);
      this._lookTarget.lerp(this._tutLookGoal, 1 - Math.exp(-dt * 4));
      this.cam.lookAt(this._lookTarget);

      const h = typeof s.hl === 'number' ? [this.P[s.hl].x, this.P[s.hl].z] : s.hl;
      this.HL.visible = !!h;
      if (h) {
        this.HL.position.set(h[0], 0.18, h[1]);
        this.HL.scale.setScalar(1 + 0.18 * Math.sin(this.Tut.t * 6));
      }
      this.CG.visible = !!this.Tut.ep.cone && this.S.ph === 'search';
      this.CG.position.set(this.P[1].x, 0, this.P[1].z);
      this.CG.rotation.y = this.P[1].a;

      (s.at || []).forEach((a, k) => {
        if (!this.Tut.f[k] && this.Tut.t >= a[0]) {
          this.Tut.f[k] = 1;
          a[1]();
        }
      });
      if (s.run) s.run(dt);
      if (this.Tut.t >= s.d) this.tutGo(this.Tut.si + 1);
    }

    if (this.S.prac) {
      const s = this.PR[this.Prac.i];
      this.Prac.t += dt;
      const g = s.g ? s.g() : null;
      this.HL.visible = !!g;
      if (g) {
        this.HL.position.set(g[0], 0.18, g[1]);
        this.HL.scale.setScalar(1 + 0.18 * Math.sin(this.Prac.t * 6));
      }
      if (s.ok()) {
        if (this.Prac.i >= this.PR.length - 1) {
          this.cb.onPracticeComplete();
          this.exitPractice(true);
        } else {
          this.pracGo(this.Prac.i + 1);
        }
      }
    }

    // Sync HUD at ~12Hz
    this.hudSyncAcc += dt;
    if (this.hudSyncAcc >= 0.08) {
      this.hudSyncAcc = 0;
      this.emitHudSnapshot(sk, nearestSpot);
    }
  }

  private emitHudSnapshot(sk: CharEntity, nearestSpot: SpotEntity | null) {
    const ceilT = Math.max(0, Math.ceil(this.S.t));
    const bigTxt = this.S.ph === 'count' && this.S.sk === 0 && ceilT <= 5 && ceilT > 0 ? String(ceilT) : '';
    const runningCount = this.P.filter((p) => p.st === 'found').length;

    const toPiqueX = -this.me.x;
    const toPiqueZ = -this.me.z;
    const piqueDist = Math.hypot(toPiqueX, toPiqueZ);
    const camFwdX = -Math.sin(this.S.yaw);
    const camFwdZ = -Math.cos(this.S.yaw);
    const angleWorldToPique = Math.atan2(toPiqueX, toPiqueZ);
    const angleCamFwd = Math.atan2(camFwdX, camFwdZ);
    const relAngle = angleCamFwd - angleWorldToPique;

    const tutCurScene = this.Tut.ep ? this.Tut.ep.s[this.Tut.si] : null;

    const hud: EngineHudSnapshot = {
      phaseText:
        this.S.ph === 'count'
          ? this.S.sk
            ? 'ESCONDA-SE!'
            : 'CONTAGEM'
          : this.S.ph === 'search'
          ? this.S.sk
            ? this.me.st === 'found'
              ? 'CORRA PRO PIQUE!'
              : this.me.st === 'jail'
              ? 'PRESO NO PIQUE'
              : this.me.hid
              ? 'ESCONDIDO'
              : 'NA PRAÇA'
            : 'PROCURANDO'
          : '—',
      phaseRaw: this.S.ph,
      timeLeft: ceilT,
      seekerIdx: this.S.sk,
      seekerName: sk.nm,
      jailCount: this.S.jail.length,
      runningToPiqueCount: runningCount,
      todIdx: this.S.tod,
      todLabel: this.TOD[this.S.tod][0],
      muted: sound.mute,
      bigCountdown: bigTxt,
      canSkipCount: this.S.sk === 0 && this.S.ph === 'count' && !this.S.tut && !this.S.prac,
      actButtonVisible: Boolean(nearestSpot || this.me.hid),
      actButtonLabel: this.me.hid
        ? 'SAIR DO ESCONDERIJO'
        : this.S.sk === 0
        ? nearestSpot && nearestSpot.done
          ? 'JÁ VERIFICADO'
          : 'INSPECIONAR'
        : nearestSpot?.part
        ? 'ESCONDER (MURETA ⚠️)'
        : 'ESCONDER-SE',
      actSpotIsPartial: Boolean(nearestSpot?.part && this.S.sk !== 0),
      canSalveTodos:
        this.modifiers.salveTodosRule &&
        this.S.ph === 'search' &&
        this.S.sk !== 0 &&
        this.me.st === 'free' &&
        !this.me.hid &&
        this.S.jail.length > 0 &&
        piqueDist < 5.3,
      nearDog:
        this.modifiers.dogTreatsAndBall &&
        this.dogs.some((d) => Math.hypot(d.x - this.me.x, d.z - this.me.z) < 5.5 && d.befriendedTimer <= 0),
      nearBall:
        this.modifiers.dogTreatsAndBall && Math.hypot(this.ball.x - this.me.x, this.ball.z - this.me.z) < 4.3,
      stamina: Math.round(this.S.stamina),
      isVendorCover: this.S.inVendorCover,
      isPlayerFound: this.me.st === 'found',
      isPlayerJailed: this.me.st === 'jail',
      isPlayerHidden: this.me.hid,
      piqueDistance: Math.round(piqueDist),
      piqueCompassAngle: relAngle,
      sonarCooldown: Math.ceil(this.S.sonarCd),
      whistleCooldown: Math.ceil(this.S.whistleCd),
      inTut: Boolean(this.S.tut),
      tutTitle: this.Tut.ep ? this.Tut.ep.n : '',
      tutSceneLabel: this.Tut.ep ? `Cena ${this.Tut.si + 1}/${this.Tut.ep.s.length}` : '',
      tutSceneProgress: tutCurScene ? cl(this.Tut.t / Math.max(0.1, tutCurScene.d), 0, 1) : 0,
      tutText: tutCurScene ? tutCurScene.t : '',
      tutPaused: this.Tut.pz,
      inPrac: Boolean(this.S.prac),
      pracStepIdx: this.Prac.i,
      pracTotalSteps: this.PR.length,
      pracStepLabel: `Passo ${this.Prac.i + 1}/${this.PR.length}`,
      pracText: this.PR[this.Prac.i]?.t || '',
      activeChallenge: this.activeChallenge ? { ...this.activeChallenge } : null,
      webglLost: this.S.webglLost,
    };

    // Thermal calculation
    let thermal: ThermalInfo = { label: 'Congelando', color: '#6bb8ff', emoji: '❄️' };
    if (this.S.ph === 'search') {
      let minD = 999;
      if (this.S.sk === 0) {
        this.spots.forEach((spItem) => {
          if (spItem.hider && spItem.hider.hid && !spItem.done) {
            const d = Math.hypot(spItem.x - this.me.x, spItem.z - this.me.z);
            if (d < minD) minD = d;
          }
        });
      } else {
        minD = Math.hypot(sk.x - this.me.x, sk.z - this.me.z);
      }
      if (minD < 9) {
        thermal = {
          label: this.S.sk === 0 ? 'Pelando!' : 'Procurador colado!',
          color: '#ff6b6b',
          emoji: '🔥🔥🔥',
        };
      } else if (minD < 18) {
        thermal = {
          label: this.S.sk === 0 ? 'Quente!' : 'Procurador perto',
          color: '#f0b958',
          emoji: '🔥',
        };
      } else if (minD < 30) {
        thermal = { label: 'Morno', color: '#ffd54f', emoji: '🌤️' };
      }
    }

    const activePings = this.pingPool
      .filter((p) => p.active)
      .map((p) => ({ x: p.x, z: p.z, color: p.colorHex, radius: p.radius }));

    const minimap: MinimapSnapshot = {
      meX: this.me.x,
      meZ: this.me.z,
      meYaw: this.me.a,
      seekerX: sk.x,
      seekerZ: sk.z,
      seekerAngle: sk.a,
      isPlayerSeeker: this.S.sk === 0,
      phase: this.S.ph,
      spots: this.spots.map((s) => ({
        x: s.x,
        z: s.z,
        done: s.done,
        hot: s.hot,
        wob: s.wob > 0,
        isMySpot: this.me.spot === s,
      })),
      dogs: this.dogs.map((d) => ({ x: d.x, z: d.z })),
      ball: { x: this.ball.x, z: this.ball.z },
      pings: activePings,
      jailedCount: this.S.jail.length,
    };

    const bubbles: SpeechBubble[] = [];
    if (this.modifiers.speechBubbles) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      this.P.forEach((p) => {
        if (p.bubbleTimer > 0 && p.bubbleText) {
          this._projVec.set(p.x, 2.15, p.z);
          this._projVec.project(this.cam);
          if (this._projVec.z < 1) {
            const sx = (this._projVec.x * 0.5 + 0.5) * vw;
            const sy = (-this._projVec.y * 0.5 + 0.5) * vh;
            if (sx > -80 && sx < vw + 80 && sy > 20 && sy < vh - 20) {
              bubbles.push({
                id: p.id,
                name: p.nm,
                color: p.colorHex,
                text: p.bubbleText,
                x: sx,
                y: sy,
              });
            }
          }
        }
      });
    }

    const statuses = this.P.map((p) => ({ id: p.id, state: p.st }));
    this.cb.onHudUpdate(hud, minimap, thermal, bubbles, statuses);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.animId = requestAnimationFrame(this.loop);
    if (this.S.webglLost) return;

    const dt = Math.min((now - this.lastTime) / 1000, 0.06);
    this.lastTime = now;

    if (this.S.ph !== 'idle') {
      this.upd(dt, now);
    } else {
      this.cam.position.set(Math.sin(now * 1.2e-4) * 44, 21, Math.cos(now * 1.2e-4) * 44);
      this.cam.lookAt(0, 0, 0);
      if (this.cloudsGroup.visible) {
        this.cloudsGroup.children.forEach((c, idx) => {
          c.position.x += dt * (0.35 + (idx % 3) * 0.18);
          if (c.position.x > 65) c.position.x = -65;
        });
      }
    }

    this.rd.render(this.sc, this.cam);
  };

  // ---- Input & Lifecycle Listeners ----
  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys[e.code] = 1;
    if (e.code === 'KeyE') this.triggerAct();
    if (e.code === 'KeyQ' && this.S.sk !== 0) this.triggerWhistle();
    if (e.code === 'KeyQ' && this.S.sk === 0) this.triggerSonar();
    if (e.code === 'KeyF') this.triggerSalveTodos();
    if (e.code === 'KeyC') this.recenterCamera();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = 0;
  };

  private onCanvasPointerDown = (e: PointerEvent) => {
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  private onCanvasPointerMove = (e: PointerEvent) => {
    const prev = this.activePointers.get(e.pointerId);
    if (!prev) return;

    if (this.activePointers.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      this.S.yaw -= dx * 0.0062;
      this.S.pit = cl(this.S.pit + dy * 0.0042, 0.24, 1.15);
    }

    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDist !== null) {
        const delta = this.lastPinchDist - dist;
        this.S.zoomDist = cl(this.S.zoomDist + delta * 0.035, 7.5, 22);
      }
      this.lastPinchDist = dist;
    }
  };

  private onCanvasPointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.S.ph === 'idle' || this.S.tut) return;
    this.S.zoomDist = cl(this.S.zoomDist + e.deltaY * 0.01, 7.5, 22);
  };

  private onResize = () => {
    if (!this.rd || !this.cam) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.rd.setSize(w, h, false);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.S.webglLost = true;
    this.cb.onToast('⚠️ Contexto gráfico pausado pelo sistema. Tentando restaurar…', 3500);
  };

  private onContextRestored = () => {
    this.S.webglLost = false;
    this.lastTime = performance.now();
    this.cb.onToast('✅ Gráficos 3D restaurados!', 2000);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.addEventListener('pointermove', this.onCanvasPointerMove);
    this.canvas.addEventListener('pointerup', this.onCanvasPointerUp);
    this.canvas.addEventListener('pointercancel', this.onCanvasPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: true });
    this.canvas.addEventListener('webglcontextlost', this.onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);
  }

  /**
   * Explicitly disposes all geometries and materials across the entire scene graph
   * including pooled particles, tree canopies and shared resources (zero memory leak on remount).
   */
  private disposeTree(root: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();

    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geometries.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => materials.add(m));
        } else if (obj.material) {
          materials.add(obj.material);
        }
      }
    });

    this.dustPool.forEach((d) => materials.add(d.mat));
    this.pingPool.forEach((p) => materials.add(p.mat));
    this.trees.forEach((tr) => tr.materials.forEach((m) => materials.add(m)));
    this.matCache.forEach((m) => materials.add(m));

    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animId);
    if (this.roundTimerId !== null) window.clearTimeout(this.roundTimerId);
    sound.stopAmbientLoop();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.removeEventListener('pointermove', this.onCanvasPointerMove);
    this.canvas.removeEventListener('pointerup', this.onCanvasPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onCanvasPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    if (this.sc) {
      this.disposeTree(this.sc);
    }
    this.sharedDustGeo.dispose();
    this.sharedPingGeo.dispose();
    this.sharedMarkerGeo.dispose();
    this.sharedShadowGeo.dispose();
    this.sharedShadowMat.dispose();
    this.matCache.clear();
    this.dustPool = [];
    this.pingPool = [];
    this.trees = [];

    if (this.rd) {
      this.rd.dispose();
    }
  }
}
