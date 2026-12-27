import * as THREE from "three";
import {
  BASE_SPAWNS,
  EMPTY_EVO,
  EMPTY_INV,
  EMPTY_TOOLS,
  EVO_UPGRADES,
  GENERATOR_COST,
  RES_META,
  RECIPES,
  SHELTER_STAGES,
  TOOL_IDS,
  WORKBENCH_COST,
  costLabel,
  evoCost,
  evoMax,
  evoTotal,
  invDeduct,
  invHas,
  type AttrKey,
  type Attrs,
  type CampOption,
  type EvoLevels,
  type EndResult,
  type GameConfig,
  type GatherKey,
  type HudSnapshot,
  type Inventory,
  type LogLine,
  type MaterialKey,
  type NeedKey,
  type ToolKey,
  type Tools,
  type Weather,
} from "./data";

const CAMP = { x: 0, z: 14 };
const BOUND = 78;
const TIME_SCALE = 3.5 / 60;
const CANAL_HALF = 3.6;

const HAZARDS = [
  { x: -34, z: -26, r: 8, label: "reator instável" },
  { x: 36, z: -20, r: 8, label: "piso colapsado" },
];

const CLUE_SPOTS = [
  { x: 18, z: -8, txt: "Rastreador de sinal preso em um poste caído." },
  { x: -24, z: -30, txt: "Marcas de drone de patrulha riscando o asfalto." },
  { x: 12, z: -44, txt: "Trilha de fuligem apontando para o norte." },
];

const SIGNS = [
  { text: "SETOR 07", color: "#7cffb2" },
  { text: "SEM SINAL", color: "#ff5470" },
  { text: "DADOS", color: "#5ad2ff" },
  { text: "HELIX", color: "#ff7ad9" },
  { text: "ÁGUA", color: "#5ad2ff" },
  { text: "NO ENTRY", color: "#ffb347" },
  { text: "24H", color: "#7cffb2" },
  { text: "REATOR", color: "#ff5470" },
  { text: "NÓ 12", color: "#5ad2ff" },
  { text: "ABANDONADO", color: "#ffb347" },
];

type NeedMap = Record<NeedKey, number>;

interface Char {
  g: THREE.Group;
  attrs: Attrs;
  name: string;
  needs: NeedMap;
  rest: boolean;
  moving: boolean;
  gcd: number;
  actCd: number;
  comCd: number;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  walk: number;
}

interface Res {
  type: GatherKey;
  index: number;
  markerIndex: number;
  x: number;
  z: number;
  uses: number;
  r: number;
  dead: boolean;
}

interface Clue {
  x: number;
  z: number;
  txt: string;
  found: boolean;
  mesh: THREE.Group;
}

interface Action {
  type: "gather" | "drink" | "eat" | "clue" | "rest" | "build" | "craft";
  ref?: unknown;
  dur: number;
  t: number;
  label: string;
  help: boolean;
}

interface Near {
  kind: "res" | "water" | "clue" | "camp" | "partner" | "eat";
  ref?: unknown;
  label: string;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class CityGame {
  private container: HTMLElement;
  private cfg: GameConfig;
  private onHud: (h: HudSnapshot) => void;
  private onEnd: (r: EndResult) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private stars!: THREE.Points;
  private rain!: THREE.Points;
  private raf = 0;
  private last = 0;
  private disposed = false;

  private textures: THREE.Texture[] = [];
  private resources: Res[] = [];
  private inst: Partial<Record<GatherKey, THREE.InstancedMesh>> = {};
  private markers!: THREE.InstancedMesh;
  private clues: Clue[] = [];
  private blocked: { x: number; z: number; r: number }[] = [];
  private dummy = new THREE.Object3D();

  private charA!: Char;
  private charB!: Char;
  private auraA: THREE.Group | null = null;
  private auraB: THREE.Group | null = null;
  private campTotem: THREE.Group | null = null;
  private partnerBeacon: THREE.Group | null = null;
  private shelterGroup: THREE.Group | null = null;
  private generatorGroup: THREE.Group | null = null;
  private generatorLight: THREE.PointLight | null = null;
  private workbenchGroup: THREE.Group | null = null;
  private exitGroup: THREE.Group | null = null;

  private day = 1;
  private hour = 16;
  private weather: Weather;
  private trust = 60;
  private ep = 0;
  private epHint = false;
  private evo: EvoLevels = { ...EMPTY_EVO };
  private gathers = 0;
  private met = false;
  private over = false;
  private cluesFound = 0;
  private scanCd = 10;
  private hazardCd = 0;
  private weatherCd = 8;
  private inv: Inventory = { ...EMPTY_INV };
  private tools: Tools = { ...EMPTY_TOOLS };
  private buildStage = 0;
  private workbench = false;
  private fire = false;
  private fuel = 0;
  private action: Action | null = null;
  private near: Near | null = null;
  private campOpen = false;
  private logs: LogLine[] = [];
  private logId = 0;
  private hudAcc = 0;
  private stick = { x: 0, y: 0 };
  private sprinting = false;
  private attackCooldown = 0;
  private keys = new Set<string>();
  private yaw = 0;
  private dragging = false;
  private dragX = 0;
  private elapsed = 0;

  constructor(
    container: HTMLElement,
    cfg: GameConfig,
    onHud: (h: HudSnapshot) => void,
    onEnd: (r: EndResult) => void
  ) {
    this.container = container;
    this.cfg = cfg;
    this.weather = cfg.weather;
    this.onHud = onHud;
    this.onEnd = onEnd;

    this.initRenderer();
    this.initScene();
    this.buildCity();
    this.buildResources();
    this.buildClues();
    this.buildCamp();
    this.buildCharacters();
    this.buildRain();
    this.buildExit();
    this.attachInput();

    this.log("Sinal perdido. Você está em " + cfg.biome.name + ".", "warn");
    this.log("Procure a parceira B. O sinal dela ainda está ativo.", "info");
    this.pushHud();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ---------------------------------------------------------------- setup */

  private initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b12);
    this.scene.fog = new THREE.Fog(0x070b12, 26, 135);
    this.camera = new THREE.PerspectiveCamera(
      58,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      500
    );
    this.hemi = new THREE.HemisphereLight(0x3d6f8f, 0x0a1014, 0.85);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0x9fd4ff, 0.55);
    this.sun.position.set(30, 60, 20);
    this.scene.add(this.sun);
    const fill = new THREE.DirectionalLight(0xff5f9e, 0.16);
    fill.position.set(-40, 20, -30);
    this.scene.add(fill);
    this.scene.add(new THREE.AmbientLight(0x2a4a5a, 0.55));

    // stars
    const starGeo = new THREE.BufferGeometry();
    const sp = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const r = 220;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.42;
      sp[i * 3] = Math.cos(th) * Math.sin(ph) * r;
      sp[i * 3 + 1] = Math.cos(ph) * r + 10;
      sp[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * r;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0x9fd8ff,
        size: 1.4,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        fog: false,
      })
    );
    this.scene.add(this.stars);

    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(7, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xd8ecff, fog: false })
    );
    moon.position.set(-90, 95, -140);
    this.scene.add(moon);
  }

  private facadeTexture(accent: string, seed: number) {
    const t = canvasTex(128, 256, (ctx) => {
      ctx.fillStyle = "#080d14";
      ctx.fillRect(0, 0, 128, 256);
      const cols = 8;
      const rows = 20;
      let s = seed;
      const rand = () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
      };
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const lit = rand();
          const px = x * 16 + 3;
          const py = y * 12.8 + 3;
          if (lit > 0.72) {
            ctx.fillStyle = rand() > 0.35 ? accent : "#ffd9a0";
            ctx.globalAlpha = 0.35 + rand() * 0.6;
          } else {
            ctx.fillStyle = "#101a24";
            ctx.globalAlpha = 1;
          }
          ctx.fillRect(px, py, 9, 6);
          ctx.globalAlpha = 1;
        }
      }
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      for (let y = 0; y < rows; y++) ctx.fillRect(0, y * 12.8, 128, 1.6);
    });
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    this.textures.push(t);
    return t;
  }

  private signTexture(text: string, color: string) {
    const t = canvasTex(512, 128, (ctx) => {
      ctx.clearRect(0, 0, 512, 128);
      ctx.font = "bold 62px 'Chakra Petch', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = color;
      ctx.shadowBlur = 26;
      ctx.fillStyle = color;
      ctx.fillText(text, 256, 68);
      ctx.shadowBlur = 8;
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.75;
      ctx.fillText(text, 256, 68);
    });
    this.textures.push(t);
    return t;
  }

  private buildCity() {
    const groundTex = canvasTex(256, 256, (ctx) => {
      ctx.fillStyle = "#0a0f15";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? "rgba(40,60,70,0.5)" : "rgba(6,10,14,0.7)";
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
      ctx.strokeStyle = "rgba(70,120,140,0.16)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 256; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 256);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(256, i);
        ctx.stroke();
      }
    });
    groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set(34, 34);
    this.textures.push(groundTex);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(230, 230),
      new THREE.MeshLambertMaterial({ map: groundTex, color: 0x9fb4c0 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);

    // canal
    const canal = new THREE.Mesh(
      new THREE.PlaneGeometry(230, CANAL_HALF * 2),
      new THREE.MeshStandardMaterial({
        color: 0x08222b,
        emissive: 0x0d5c66,
        emissiveIntensity: 0.55,
        roughness: 0.15,
        metalness: 0.7,
        transparent: true,
        opacity: 0.96,
      })
    );
    canal.rotation.x = -Math.PI / 2;
    canal.position.y = 0.06;
    this.scene.add(canal);

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1b3a44,
      emissive: 0x2bd6d0,
      emissiveIntensity: 0.9,
      roughness: 0.4,
      metalness: 0.6,
    });
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(230, 0.18, 0.22), railMat);
      rail.position.set(0, 0.16, s * (CANAL_HALF + 0.15));
      this.scene.add(rail);
    }

    // roads
    const roadMat = new THREE.MeshLambertMaterial({ color: 0x11161d });
    const roadGeo = new THREE.PlaneGeometry(230, 8);
    for (const z of [-21, 27]) {
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.03, z);
      this.scene.add(road);
    }
    const roadGeoV = new THREE.PlaneGeometry(8, 230);
    for (const x of [-26, 26]) {
      const road = new THREE.Mesh(roadGeoV, roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(x, 0.03, 0);
      this.scene.add(road);
    }
    const dashMat = new THREE.MeshBasicMaterial({ color: 0x6fe6c8, transparent: true, opacity: 0.5 });
    const dashGeo = new THREE.BoxGeometry(3, 0.02, 0.22);
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 60);
    let di = 0;
    for (const z of [-21, 27]) {
      for (let x = -100; x <= 100; x += 8) {
        if (di >= 60) break;
        this.dummy.position.set(x, 0.06, z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        dashes.setMatrixAt(di++, this.dummy.matrix);
      }
    }
    dashes.count = di;
    this.scene.add(dashes);

    // ---- buildings (instanced)
    const facade = this.facadeTexture("#7cffb2", 12345);
    const facade2 = this.facadeTexture("#5ad2ff", 98765);
    const facade3 = this.facadeTexture("#ff7ad9", 55555);
    const spots: { x: number; z: number; w: number; d: number; h: number; tex: number }[] = [];
    for (let gx = -6; gx <= 6; gx++) {
      for (let gz = -6; gz <= 6; gz++) {
        const x = gx * 15 + rnd(-3, 3);
        const z = gz * 15 + rnd(-3, 3);
        if (Math.abs(z) < 12) continue;
        if (Math.abs(x) < 13) continue;
        if (Math.hypot(x - CAMP.x, z - CAMP.z) < 17) continue;
        if (HAZARDS.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 7)) continue;
        if (CLUE_SPOTS.some((c) => Math.hypot(c.x - x, c.z - z) < 8)) continue;
        if ([-21, 27].some((rz) => Math.abs(z - rz) < 8)) continue;
        if ([-26, 26].some((rx) => Math.abs(x - rx) < 8)) continue;
        if (Math.random() < 0.16) continue;
        const w = rnd(6, 11);
        const d = rnd(6, 11);
        const dist = Math.hypot(x, z);
        const h = rnd(9, 26) * (1 + clamp(1 - dist / 85, 0, 1) * 1.5);
        spots.push({ x, z, w, d, h, tex: Math.floor(Math.random() * 3) });
        this.blocked.push({ x, z, r: Math.max(w, d) * 0.55 });
      }
    }

    const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
    bodyGeo.translate(0, 0.5, 0);
    const tint = new THREE.Color();
    [facade, facade2, facade3].forEach((tex, ti) => {
      const group = spots.filter((s) => s.tex === ti);
      if (!group.length) return;
      const mat = new THREE.MeshLambertMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.9,
        color: 0xffffff,
      });
      const bodies = new THREE.InstancedMesh(bodyGeo, mat, group.length);
      group.forEach((b, i) => {
        this.dummy.position.set(b.x, 0, b.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(b.w, b.h, b.d);
        this.dummy.updateMatrix();
        bodies.setMatrixAt(i, this.dummy.matrix);
        tint.setHSL(0.55 + Math.random() * 0.1, 0.1, 0.72 + Math.random() * 0.28);
        bodies.setColorAt(i, tint);
      });
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      this.scene.add(bodies);
    });

    // window strips on a subset of buildings
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x7cffb2, transparent: true, opacity: 0.55 });
    const stripGeo = new THREE.BoxGeometry(0.16, 1, 0.16);
    const strips = new THREE.InstancedMesh(stripGeo, stripMat, spots.length * 2);
    let si = 0;
    spots.forEach((b) => {
      for (const sx of [-1, 1]) {
        this.dummy.position.set(b.x + (sx * b.w) / 2 + sx * 0.06, b.h * 0.5, b.z + b.d / 2 + 0.05);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, b.h * 0.86, 1);
        this.dummy.updateMatrix();
        strips.setMatrixAt(si++, this.dummy.matrix);
      }
    });
    strips.count = si;
    this.scene.add(strips);

    // antennas
    const antGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 4);
    antGeo.translate(0, 0.5, 0);
    const antMat = new THREE.MeshStandardMaterial({
      color: 0x223038,
      emissive: 0xff5470,
      emissiveIntensity: 1.4,
    });
    const ants = new THREE.InstancedMesh(antGeo, antMat, spots.length);
    spots.forEach((b, i) => {
      this.dummy.position.set(b.x, b.h, b.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, rnd(2, 7), 1);
      this.dummy.updateMatrix();
      ants.setMatrixAt(i, this.dummy.matrix);
    });
    this.scene.add(ants);

    // neon signs
    spots.forEach((b, i) => {
      if (i % 4 !== 0) return;
      const sign = SIGNS[Math.floor(Math.random() * SIGNS.length)];
      const tex = this.signTexture(sign.text, sign.color);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), mat);
      const side = Math.random() > 0.5 ? 1 : -1;
      mesh.position.set(b.x, b.h * rnd(0.45, 0.85), b.z + (side * b.d) / 2 + side * 0.2);
      if (side < 0) mesh.rotation.y = Math.PI;
      this.scene.add(mesh);
    });

    // street lamps
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 6, 5);
    poleGeo.translate(0, 3, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a242c, metalness: 0.7, roughness: 0.4 });
    const lampPositions: [number, number][] = [];
    for (let x = -80; x <= 80; x += 22) {
      lampPositions.push([x, -17], [x, 23]);
    }
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
    const headGeo = new THREE.SphereGeometry(0.28, 8, 6);
    const headMat = new THREE.MeshBasicMaterial({ color: 0x9fffe0 });
    const heads = new THREE.InstancedMesh(headGeo, headMat, lampPositions.length);
    lampPositions.forEach(([x, z], i) => {
      this.dummy.position.set(x, 0, z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      poles.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.set(x, 6, z);
      this.dummy.updateMatrix();
      heads.setMatrixAt(i, this.dummy.matrix);
    });
    this.scene.add(poles, heads);

    // wrecked cars
    const carGeo = new THREE.BoxGeometry(2.2, 0.9, 4.2);
    carGeo.translate(0, 0.55, 0);
    const carMat = new THREE.MeshStandardMaterial({ color: 0x2a3540, metalness: 0.6, roughness: 0.5 });
    const cars = new THREE.InstancedMesh(carGeo, carMat, 16);
    for (let i = 0; i < 16; i++) {
      const onH = Math.random() > 0.5;
      const x = rnd(-70, 70);
      const z = onH ? (Math.random() > 0.5 ? -21 : 27) + rnd(-2, 2) : Math.random() > 0.5 ? -26 : 26;
      this.dummy.position.set(x, 0, z);
      this.dummy.rotation.set(0, onH ? 0 : Math.PI / 2, rnd(-0.06, 0.06));
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      cars.setMatrixAt(i, this.dummy.matrix);
    }
    this.scene.add(cars);

    // debris
    const debrisGeo = new THREE.DodecahedronGeometry(0.5, 0);
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x39434d, roughness: 0.9 });
    const debris = new THREE.InstancedMesh(debrisGeo, debrisMat, 90);
    for (let i = 0; i < 90; i++) {
      const x = rnd(-85, 85);
      const z = rnd(-85, 85);
      this.dummy.position.set(x, rnd(0.1, 0.4), z);
      this.dummy.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      this.dummy.scale.setScalar(rnd(0.4, 1.4));
      this.dummy.updateMatrix();
      debris.setMatrixAt(i, this.dummy.matrix);
    }
    this.scene.add(debris);

    // hazard zones
    for (const hz of HAZARDS) {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(hz.r, 40),
        new THREE.MeshBasicMaterial({
          color: 0xff3355,
          transparent: true,
          opacity: 0.11,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.09;
      g.add(disc);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(hz.r - 0.35, hz.r, 48),
        new THREE.MeshBasicMaterial({ color: 0xff5470, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      g.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, 1.6, 5),
          new THREE.MeshStandardMaterial({ color: 0x2a3038, emissive: 0xff3355, emissiveIntensity: 1 })
        );
        post.position.set(Math.cos(a) * hz.r, 0.8, Math.sin(a) * hz.r);
        g.add(post);
      }
      g.position.set(hz.x, 0, hz.z);
      this.scene.add(g);
    }

    // holo billboard
    const holoTex = this.signTexture("FORA DO MAPA", "#5ad2ff");
    const holo = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 8.5),
      new THREE.MeshBasicMaterial({
        map: holoTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    holo.position.set(-4, 26, -62);
    this.scene.add(holo);
  }

  /* ------------------------------------------------------------ resources */

  private buildResources() {
    const geos: Record<GatherKey, THREE.BufferGeometry> = {
      metal: new THREE.DodecahedronGeometry(0.85, 0),
      cable: new THREE.TorusGeometry(0.6, 0.17, 6, 14),
      concrete: new THREE.BoxGeometry(1.3, 0.8, 1.0),
      panel: new THREE.BoxGeometry(1.5, 0.12, 1.1),
      polymer: new THREE.CylinderGeometry(0.42, 0.42, 1.15, 10),
      food: new THREE.BoxGeometry(0.85, 0.65, 0.7),
    };
    const colors: Record<GatherKey, number> = {
      metal: 0xffb347,
      cable: 0x5ad2ff,
      concrete: 0xc9d4e0,
      panel: 0x7cffb2,
      polymer: 0xff7ad9,
      food: 0xb6ff6b,
    };
    const keys = Object.keys(geos) as GatherKey[];
    const placed: Record<GatherKey, number[]> = { metal: [], cable: [], concrete: [], panel: [], polymer: [], food: [] };

    for (const type of keys) {
      const count = Math.round(BASE_SPAWNS[type] * (this.cfg.biome.spawns[type] ?? 1));
      const mat = new THREE.MeshStandardMaterial({
        color: colors[type],
        emissive: colors[type],
        emissiveIntensity: type === "concrete" ? 0.08 : 0.32,
        roughness: type === "concrete" ? 0.95 : 0.45,
        metalness: type === "metal" ? 0.75 : 0.25,
        flatShading: true,
      });
      const mesh = new THREE.InstancedMesh(geos[type], mat, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < count; i++) {
        let x = 0;
        let z = 0;
        let ok = false;
        for (let tries = 0; tries < 40 && !ok; tries++) {
          x = rnd(-70, 70);
          z = rnd(-70, 70);
          if (Math.abs(z) < CANAL_HALF + 2.2) continue;
          if (Math.hypot(x - CAMP.x, z - CAMP.z) < 7) continue;
          if (this.blocked.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 1.8)) continue;
          if (HAZARDS.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 1)) continue;
          ok = true;
        }
        if (!ok) {
          x = rnd(-60, 60);
          z = rnd(20, 60);
        }
        this.dummy.position.set(x, type === "panel" ? 0.35 : 0.55, z);
        this.dummy.rotation.set(
          type === "panel" ? rnd(-0.4, 0.4) : 0,
          rnd(0, Math.PI * 2),
          type === "panel" ? rnd(-0.4, 0.4) : 0
        );
        this.dummy.scale.setScalar(rnd(0.85, 1.15));
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
        placed[type].push(i);
        this.resources.push({
          type,
          index: i,
          markerIndex: -1,
          x,
          z,
          uses: 3,
          r: 2.9,
          dead: false,
        });
      }
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
      this.inst[type] = mesh;
    }

    // floating markers (one instanced mesh for every resource)
    const markerGeo = new THREE.OctahedronGeometry(0.24, 0);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    this.markers = new THREE.InstancedMesh(markerGeo, markerMat, this.resources.length);
    this.markers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const col = new THREE.Color();
    this.resources.forEach((r, i) => {
      r.markerIndex = i;
      this.dummy.position.set(r.x, 1.9, r.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.markers.setMatrixAt(i, this.dummy.matrix);
      col.set(colors[r.type]);
      this.markers.setColorAt(i, col);
    });
    if (this.markers.instanceColor) this.markers.instanceColor.needsUpdate = true;
    this.scene.add(this.markers);
  }

  private buildClues() {
    for (const spot of CLUE_SPOTS) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.5, 0),
        new THREE.MeshStandardMaterial({
          color: 0x5ad2ff,
          emissive: 0x5ad2ff,
          emissiveIntensity: 2,
          roughness: 0.2,
        })
      );
      core.position.y = 1.5;
      g.add(core);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.1, 0.045, 6, 32),
        new THREE.MeshBasicMaterial({ color: 0x9fe9ff, transparent: true, opacity: 0.8 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.5;
      g.add(ring);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.5, 9, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x5ad2ff,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      beam.position.y = 4.5;
      g.add(beam);
      g.position.set(spot.x, 0, spot.z);
      this.scene.add(g);
      this.clues.push({ x: spot.x, z: spot.z, txt: spot.txt, found: false, mesh: g });
    }
  }

  /* ----------------------------------------------------------------- camp */

  private buildCamp() {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.6, 0.22, 28),
      new THREE.MeshStandardMaterial({ color: 0x141c24, metalness: 0.5, roughness: 0.6 })
    );
    base.position.set(CAMP.x, 0.11, CAMP.z);
    this.scene.add(base);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.07, 6, 48),
      new THREE.MeshBasicMaterial({ color: 0x7cffb2 })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(CAMP.x, 0.24, CAMP.z);
    this.scene.add(rim);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 3.4, 6),
      new THREE.MeshStandardMaterial({ color: 0x2a343c, metalness: 0.7 })
    );
    pole.position.set(CAMP.x + 3, 1.7, CAMP.z);
    this.scene.add(pole);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.85),
      new THREE.MeshBasicMaterial({ color: 0x7cffb2, side: THREE.DoubleSide })
    );
    flag.position.set(CAMP.x + 3.85, 3, CAMP.z);
    this.scene.add(flag);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xd9ffe9 })
    );
    beacon.position.set(CAMP.x + 3, 3.5, CAMP.z);
    this.scene.add(beacon);

    this.campTotem = this.makeCampTotem();
    this.scene.add(this.campTotem);
    this.refreshEvoVisuals();
  }

  private refreshShelter() {
    if (this.shelterGroup) {
      this.scene.remove(this.shelterGroup);
      this.shelterGroup = null;
    }
    if (this.buildStage === 0) return;
    const g = new THREE.Group();
    g.position.set(CAMP.x - 1.4, 0, CAMP.z + 1.2);
    const metal = new THREE.MeshStandardMaterial({ color: 0x3a4650, metalness: 0.8, roughness: 0.35 });
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x1d2a32,
      emissive: 0x7cffb2,
      emissiveIntensity: 0.35,
      metalness: 0.5,
      roughness: 0.4,
    });
    const posts: [number, number][] = [
      [-1.5, -1.2],
      [1.5, -1.2],
      [-1.5, 1.2],
      [1.5, 1.2],
    ];
    for (const [x, z] of posts) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), metal);
      post.position.set(x, 1.3, z);
      g.add(post);
    }
    if (this.buildStage >= 2) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 3), panelMat);
      roof.position.y = 2.7;
      g.add(roof);
      const wallGeo = new THREE.BoxGeometry(3.1, 1.9, 0.12);
      for (const [x, z, ry] of [
        [0, -1.2, 0],
        [0, 1.2, 0],
        [-1.5, 0, Math.PI / 2],
        [1.5, 0, Math.PI / 2],
      ]) {
        const wall = new THREE.Mesh(wallGeo, panelMat);
        wall.position.set(x, 1.0, z);
        wall.rotation.y = ry;
        g.add(wall);
      }
    }
    if (this.buildStage >= 3) {
      const sealMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
      for (const [x, z] of posts) {
        const seal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.4, 0.05), sealMat);
        seal.position.set(x, 1.3, z);
        g.add(seal);
      }
      const light = new THREE.PointLight(0xffc857, 1.1, 12);
      light.position.set(0, 2.2, 0);
      g.add(light);
    }
    if (this.evoLevel("c_heat") > 0) {
      const heatMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85 });
      for (let i = 0; i < 2; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.08), heatMat);
        bar.position.set(0, 2.86 + i * 0.2, 0);
        g.add(bar);
      }
    }
    this.scene.add(g);
    this.shelterGroup = g;
  }

  private buildGenerator() {
    if (this.generatorGroup) return;
    const g = new THREE.Group();
    g.position.set(CAMP.x + 2.2, 0, CAMP.z - 1.4);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1.0, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x2b3640, metalness: 0.8, roughness: 0.35 })
    );
    body.position.y = 0.55;
    g.add(body);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 1.3, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff8a3c,
        emissiveIntensity: 2.2,
      })
    );
    core.position.y = 1.15;
    g.add(core);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 1.1, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.85 })
    );
    flame.position.y = 1.9;
    g.add(flame);
    g.userData.flame = flame;
    const light = new THREE.PointLight(0xffa64d, 2.4, 22);
    light.position.set(0, 1.6, 0);
    g.add(light);
    this.generatorLight = light;
    this.scene.add(g);
    this.generatorGroup = g;
  }

  private buildWorkbench() {
    if (this.workbenchGroup) return;
    const g = new THREE.Group();
    g.position.set(CAMP.x + 3.2, 0, CAMP.z + 2.6);
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.14, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x39434d, metalness: 0.7, roughness: 0.4 })
    );
    top.position.y = 1.0;
    g.add(top);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x232c34, metalness: 0.7 });
    for (const [x, z] of [
      [-0.85, -0.4],
      [0.85, -0.4],
      [-0.85, 0.4],
      [0.85, 0.4],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), legMat);
      leg.position.set(x, 0.5, z);
      g.add(leg);
    }
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(2.02, 0.05, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x5ad2ff })
    );
    edge.position.set(0, 1.08, 0.5);
    g.add(edge);
    const holo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.7),
      new THREE.MeshBasicMaterial({
        color: 0x5ad2ff,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    holo.position.set(0, 1.55, 0);
    holo.rotation.x = -0.35;
    g.add(holo);
    this.scene.add(g);
    this.workbenchGroup = g;
  }

  private buildCharacters() {
    this.charA = this.makeChar(0x7cffb2, 0x5ad2ff, "A", this.cfg.attrsA);
    this.charB = this.makeChar(0xffb347, 0xff7ad9, "B", this.cfg.attrsB);
    this.charA.g.position.set(-10, 0, 24);
    this.charB.g.position.set(-26, 0, 8);
    this.scene.add(this.charA.g, this.charB.g);

    this.auraA = this.makeAura(0x7cffb2);
    this.charA.g.add(this.auraA);
    this.auraB = this.makeAura(0xffb347);
    this.charB.g.add(this.auraB);
    this.refreshEvoVisuals();

    const beacon = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 26, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffb347,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    beam.position.y = 13;
    beacon.add(beam);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.2, 0.06, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb347 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.3;
    beacon.add(ring);
    beacon.position.copy(this.charB.g.position);
    this.scene.add(beacon);
    this.partnerBeacon = beacon;

    const playerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.8, 0.05, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0x7cffb2, transparent: true, opacity: 0.8 })
    );
    playerRing.rotation.x = Math.PI / 2;
    playerRing.position.y = 0.08;
    this.charA.g.add(playerRing);
  }

  private makeChar(accent: number, visor: number, name: string, attrs: Attrs): Char {
    const g = new THREE.Group();
    const suit = new THREE.MeshStandardMaterial({ color: 0x1c2630, metalness: 0.35, roughness: 0.7 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: visor,
      emissive: visor,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.62, 4, 10), suit);
    body.position.y = 1.12;
    g.add(body);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.2), accentMat);
    chest.position.set(0, 1.24, 0.26);
    g.add(chest);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), suit);
    head.position.y = 1.78;
    g.add(head);
    const vis = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.1), visorMat);
    vis.position.set(0, 1.8, 0.22);
    g.add(vis);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.6, 0.24), suit);
    pack.position.set(0, 1.15, -0.3);
    g.add(pack);
    const packLight = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), accentMat);
    packLight.position.set(0, 1.35, -0.44);
    g.add(packLight);

    const mkLimb = (x: number, y: number, len: number, mat: THREE.Material) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, len, 3, 6), mat);
      limb.position.y = -len / 2;
      pivot.add(limb);
      g.add(pivot);
      return pivot;
    };
    const armL = mkLimb(-0.38, 1.42, 0.55, suit);
    const armR = mkLimb(0.38, 1.42, 0.55, suit);
    const legL = mkLimb(-0.16, 0.72, 0.6, suit);
    const legR = mkLimb(0.16, 0.72, 0.6, suit);

    return {
      g,
      attrs,
      name,
      needs: { hyd: 85, nut: 80, ene: 90, tem: 24, san: 85, hp: 100 },
      rest: false,
      moving: false,
      gcd: 0,
      actCd: 6,
      comCd: 12,
      armL,
      armR,
      legL,
      legR,
      walk: 0,
    };
  }

  private buildRain() {
    const n = 900;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = rnd(-35, 35);
      pos[i * 3 + 1] = rnd(0, 28);
      pos[i * 3 + 2] = rnd(-35, 35);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0x9fe9ff,
        size: 0.16,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  private buildExit() {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 50, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x7cffb2,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    beam.position.y = 25;
    g.add(beam);
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.4 + i * 0.5, 0.07, 6, 40),
        new THREE.MeshBasicMaterial({ color: 0x7cffb2, transparent: true, opacity: 0.6 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1 + i * 1.6;
      g.add(ring);
    }
    const light = new THREE.PointLight(0x7cffb2, 3, 40);
    light.position.y = 4;
    g.add(light);
    g.position.set(0, 0, -52);
    g.visible = false;
    this.scene.add(g);
    this.exitGroup = g;
  }

  private spawnExit() {
    if (this.exitGroup) this.exitGroup.visible = true;
    this.log("📡 Rota de extração localizada ao norte.", "good");
  }

  /* ---------------------------------------------------------------- input */

  private attachInput() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.onPointerDown);
    el.addEventListener("pointermove", this.onPointerMove);
    el.addEventListener("pointerup", this.onPointerUp);
    el.addEventListener("pointercancel", this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    this.keys.add(e.code);
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (e.code === "KeyE" || e.code === "Space") this.act();
    if (e.code === "KeyF") this.eat();
    if (e.code === "KeyC") this.toggleCamp();
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") this.setSprint(true);
    if (e.code === "KeyQ") this.attack();
    if (e.code === "Escape" && this.campOpen) this.closeCamp();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") this.setSprint(false);
  };

  private onResize = () => {
    if (!this.renderer) return;
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
  };

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.dragX = e.clientX;
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.yaw -= (e.clientX - this.dragX) * 0.006;
    this.dragX = e.clientX;
  };

  private onPointerUp = () => {
    this.dragging = false;
  };

  /* ------------------------------------------------------------------ api */

  setSprint(active: boolean) {
    this.sprinting = active;
  }

  attack() {
    if (!this.charA || this.over || this.action || this.campOpen || this.attackCooldown > 0) return;
    this.attackCooldown = 0.42;
    const p = this.charA.g.position;
    const target = this.resources
      .filter((r) => !r.dead && Math.hypot(r.x - p.x, r.z - p.z) < 3.8)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (target) {
      target.uses--;
      this.charA.needs.ene = clamp(this.charA.needs.ene - 1.5, 0, 100);
      if (target.uses <= 0) {
        this.inv[target.type] = (this.inv[target.type] ?? 0) + 1;
        this.removeResource(target);
        this.log("Objeto quebrado: +1 " + RES_META[target.type].icon + " " + RES_META[target.type].name, "good");
      } else {
        this.log("Impacto! Objeto danificado (" + target.uses + "/3).", "info");
      }
    } else {
      this.log("Golpe no vazio. Aproxime-se de um objeto para quebrá-lo.", "info");
    }
    this.pushHud();
  }

  setStick(x: number, y: number) {
    this.stick.x = clamp(x, -1, 1);
    this.stick.y = clamp(y, -1, 1);
  }

  eat() {
    if (!this.charA || this.over || this.action || this.campOpen) return;
    if (this.inv.food <= 0) return;
    this.inv.food--;
    const n = this.charA.needs;
    n.nut = clamp(n.nut + 26, 0, 100);
    n.hyd = clamp(n.hyd + 6, 0, 100);
    n.san = clamp(n.san + 2, 0, 100);
    this.log("Você abriu um kit de ração.", "good");
    this.pushHud();
  }

  toggleCamp() {
    if (this.campOpen) this.closeCamp();
    else this.openCamp();
  }

  openCamp() {
    if (!this.charA || this.over || this.action) return;
    if (Math.hypot(this.charA.g.position.x - CAMP.x, this.charA.g.position.z - CAMP.z) > 5.2) return;
    this.campOpen = true;
    this.stick.x = 0;
    this.stick.y = 0;
    this.pushHud();
  }

  closeCamp() {
    this.campOpen = false;
    this.pushHud();
  }

  act() {
    if (!this.charA || this.over || this.action || this.campOpen) return;
    const n = this.near;
    if (!n) {
      if (this.inv.food > 0 && this.charA.needs.nut < 85) {
        this.startAction({ type: "eat", dur: 1, label: "Consumindo ração", help: false });
      }
      return;
    }
    if (n.kind === "res") {
      const r = n.ref as Res;
      const dur = Math.max(1.1, 2.5 - this.effAttr(this.charA, "pra") * 0.15);
      this.startAction({ type: "gather", ref: r, dur, label: "Coletando " + RES_META[r.type].name, help: false });
    } else if (n.kind === "water") {
      this.startAction({ type: "drink", dur: 1.3, label: "Recolhendo refrigerante", help: false });
    } else if (n.kind === "clue") {
      this.startAction({ type: "clue", ref: n.ref, dur: 1.5, label: "Analisando rastro de sinal", help: false });
    } else if (n.kind === "camp") {
      this.openCamp();
    } else if (n.kind === "partner") {
      this.gainTrust(3);
      this.partnerComment();
      this.pushHud();
    } else if (n.kind === "eat") {
      this.startAction({ type: "eat", dur: 1, label: "Consumindo ração", help: false });
    }
    this.pushHud();
  }

  campAction(id: string) {
    if (id.startsWith("evo:")) {
      const uid = id.slice(4);
      const up = EVO_UPGRADES.find((u) => u.id === uid);
      if (!up) return;
      const lvl = this.evoLevel(uid);
      if (lvl >= up.max) return;
      const cost = evoCost(lvl);
      if (this.ep < cost) return;
      this.ep -= cost;
      this.evo[uid] = lvl + 1;
      this.refreshEvoVisuals();
      this.log(`◈ ${up.name} evoluiu para Nv ${lvl + 1}/${up.max}.`, "good");
      this.pushHud();
      return;
    }
    if (id.startsWith("build:")) {
      const i = Number(id.split(":")[1]);
      const stg = SHELTER_STAGES[i];
      if (!stg || !invHas(this.inv, stg.req)) return;
      invDeduct(this.inv, stg.req);
      const help = this.partnerCanHelp();
      this.startAction({
        type: "build",
        ref: i,
        dur: stg.time / ((help ? this.helpMultiplier() : 1) * (1 + 0.2 * this.evoLevel("c_craft"))),
        label: "Montando " + stg.name,
        help,
      });
    } else if (id === "fire") {
      if (!invHas(this.inv, GENERATOR_COST)) return;
      invDeduct(this.inv, GENERATOR_COST);
      this.fire = true;
      this.fuel = this.tools.generator ? 20 : 14;
      this.buildGenerator();
      this.gainTrust(8);
      this.addEp(1, "gerador ativado");
      this.log("Gerador de campo ativo.", "good");
    } else if (id === "refuel") {
      if (this.inv.metal < 1) return;
      this.inv.metal--;
      this.fuel += 4;
      this.log("Você alimentou o gerador. +4h.", "info");
    } else if (id === "workbench") {
      if (!invHas(this.inv, WORKBENCH_COST)) return;
      invDeduct(this.inv, WORKBENCH_COST);
      this.workbench = true;
      this.buildWorkbench();
      this.addEp(1, "bancada montada");
      this.log("Bancada de reparo montada. Fabricação liberada.", "good");
    } else if (id.startsWith("craft:")) {
      const rid = id.split(":")[1];
      const recipe = RECIPES.find((r) => r.id === rid);
      if (!recipe || !invHas(this.inv, recipe.req)) return;
      invDeduct(this.inv, recipe.req);
      const help = this.partnerCanHelp();
      this.startAction({
        type: "craft",
        ref: recipe,
        dur: recipe.time / ((help ? this.helpMultiplier() : 1) * (1 + 0.2 * this.evoLevel("c_craft"))),
        label: "Fabricando " + recipe.name,
        help,
      });
    } else if (id === "rest") {
      this.startAction({ type: "rest", dur: 2.5, label: "Recalibrando sistemas", help: false });
    }
    this.closeCamp();
    this.pushHud();
  }

  /* ---------------------------------------------------------------- state */

  private startAction(a: Omit<Action, "t">) {
    this.action = { ...a, t: 0 };
    this.pushHud();
  }

  private finishAction() {
    const a = this.action;
    this.action = null;
    if (!a) return;
    const p = this.charA;
    if (a.type === "gather") {
      const r = a.ref as Res;
      if (!r || r.dead) return;
      let amount = 1 + Math.floor(this.effAttr(p, "pra") / 3);
      if (this.tools.saw && r.type === "metal") amount += 1;
      this.inv[r.type] = (this.inv[r.type] ?? 0) + amount;
      r.uses--;
      p.needs.ene = clamp(p.needs.ene - 5, 0, 100);
      if (r.uses <= 0) this.removeResource(r);
      this.log("+" + amount + " " + RES_META[r.type].icon + " " + RES_META[r.type].name, "good");
      this.gathers++;
      if (this.gathers % 6 === 0) this.addEp(1, "coleta de campo");
    } else if (a.type === "drink") {
      p.needs.hyd = clamp(p.needs.hyd + 28, 0, 100);
      p.needs.ene = clamp(p.needs.ene - 1, 0, 100);
      this.log("Refrigeração recarregada.", "good");
    } else if (a.type === "eat") {
      this.eat();
    } else if (a.type === "clue") {
      const c = a.ref as Clue;
      if (c && !c.found) {
        c.found = true;
        this.scene.remove(c.mesh);
        this.cluesFound++;
        this.addEp(1, "rastro analisado");
        p.needs.san = clamp(p.needs.san + 5, 0, 100);
        this.log("🔎 " + c.txt, "info");
        if (this.day >= 2 && this.cluesFound >= 2) this.spawnExit();
      }
    } else if (a.type === "rest") {
      p.needs.ene = clamp(p.needs.ene + 28, 0, 100);
      p.needs.san = clamp(p.needs.san + 8, 0, 100);
      if (this.fire || this.buildStage >= 3) p.needs.hp = clamp(p.needs.hp + 10, 0, 100);
      this.log("Você recalibrou os sistemas.", "info");
    } else if (a.type === "build") {
      const i = a.ref as number;
      this.buildStage = i + 1;
      this.addEp(1, "etapa de abrigo");
      this.gainTrust(12);
      if (a.help) {
        this.charB.needs.ene = clamp(this.charB.needs.ene - 12, 0, 100);
        this.log("Etapa concluída em dupla: " + SHELTER_STAGES[i].name + ".", "good");
      } else {
        this.log("Etapa concluída: " + SHELTER_STAGES[i].name + ".", "good");
      }
      if (this.buildStage >= SHELTER_STAGES.length) {
        this.log("🏠 Abrigo completo. Proteção contra chuva e frio.", "good");
      }
      this.refreshShelter();
    } else if (a.type === "craft") {
      const recipe = a.ref as (typeof RECIPES)[number];
      if (TOOL_IDS.includes(recipe.id as ToolKey)) {
        this.tools[recipe.id as ToolKey] = true;
        this.addEp(1, "ferramenta fabricada");
      } else {
        const key = recipe.id as MaterialKey;
        this.inv[key] = (this.inv[key] ?? 0) + 1;
      }
      if (a.help) {
        this.charB.needs.ene = clamp(this.charB.needs.ene - 8, 0, 100);
        this.gainTrust(4);
      }
      this.log("Fabricado: " + recipe.icon + " " + recipe.name + ".", "good");
    }
    this.pushHud();
  }

  private removeResource(r: Res) {
    r.dead = true;
    const mesh = this.inst[r.type];
    if (mesh) {
      this.dummy.position.set(r.x, -50, r.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(r.index, this.dummy.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.markers) {
      this.dummy.position.set(r.x, -50, r.z);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.markers.setMatrixAt(r.markerIndex, this.dummy.matrix);
      this.markers.instanceMatrix.needsUpdate = true;
    }
  }

  private partnerCanHelp() {
    if (!this.met || this.charB.rest) return false;
    const n = this.charB.needs;
    if (n.ene < 30 || n.hp < 30 || this.trust < 30) return false;
    const d = Math.hypot(
      this.charA.g.position.x - this.charB.g.position.x,
      this.charA.g.position.z - this.charB.g.position.z
    );
    return d <= 7.5;
  }

  private helpMultiplier() {
    return this.partnerCanHelp() ? 1 + (this.effAttr(this.charB, "pra") / 6) * 0.6 : 1;
  }

  private evoLevel(id: string) {
    return this.evo[id] ?? 0;
  }

  private effAttr(c: Char, key: AttrKey) {
    const branch = c === this.charA ? "a" : "b";
    return c.attrs[key] + this.evoLevel(`${branch}_${key}`);
  }

  private addEp(n: number, reason: string) {
    if (n <= 0) return;
    this.ep += n;
    this.log(`◈ +${n} núcleo${n > 1 ? "s" : ""} de dados — ${reason}`, "good");
    if (!this.epHint) {
      this.epHint = true;
      this.log("◈ Núcleos de dados podem ser gastos no acampamento.", "info");
    }
  }

  private gainTrust(n: number) {
    const mult = 1 + 0.5 * this.evoLevel("b_foc");
    this.trust = clamp(this.trust + n * mult, 0, 100);
  }

  private refreshEvoVisuals() {
    const aLvl = this.evoLevel("a_res") + this.evoLevel("a_pra") + this.evoLevel("a_per");
    const bLvl = this.evoLevel("b_res") + this.evoLevel("b_pra") + this.evoLevel("b_foc");
    const applyAura = (aura: THREE.Group | null, lvl: number) => {
      if (!aura) return;
      aura.visible = lvl > 0;
      const ring = aura.userData.ring as THREE.Mesh | undefined;
      if (ring) {
        ring.scale.setScalar(1 + lvl * 0.07);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.min(0.85, 0.3 + lvl * 0.12);
      }
      const shards = aura.userData.shards as THREE.Mesh[] | undefined;
      shards?.forEach((s, i) => {
        s.visible = lvl > i;
      });
    };
    applyAura(this.auraA, aLvl);
    applyAura(this.auraB, bLvl);

    const campLevels = [this.evoLevel("c_heat"), this.evoLevel("c_fuel"), this.evoLevel("c_craft")];
    const rings = this.campTotem?.userData.rings as THREE.Mesh[] | undefined;
    rings?.forEach((r, i) => {
      const l = campLevels[i] ?? 0;
      r.visible = l > 0;
      (r.material as THREE.MeshBasicMaterial).opacity = 0.35 + l * 0.2;
      r.scale.setScalar(1 + l * 0.08);
    });
    if (this.campTotem) this.campTotem.visible = campLevels.some((l) => l > 0);
    if (this.buildStage > 0) this.refreshShelter();
  }

  private makeAura(color: number) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.05, 6, 32),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.09;
    g.add(ring);
    const shards: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.13, 0),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      g.add(s);
      shards.push(s);
    }
    g.userData.ring = ring;
    g.userData.shards = shards;
    g.visible = false;
    return g;
  }

  private makeCampTotem() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.62, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a242c, metalness: 0.8, roughness: 0.35 })
    );
    base.position.y = 0.11;
    g.add(base);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6),
      new THREE.MeshBasicMaterial({
        color: 0xff7ad9,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    beam.position.y = 1.7;
    g.add(beam);
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.52 + i * 0.16, 0.035, 6, 24),
        new THREE.MeshBasicMaterial({
          color: 0xff7ad9,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      r.rotation.x = Math.PI / 2;
      r.position.y = 1 + i * 0.75;
      g.add(r);
      rings.push(r);
    }
    g.userData.rings = rings;
    g.position.set(CAMP.x - 2.8, 0, CAMP.z - 2.4);
    g.visible = false;
    return g;
  }

  private compassTarget(): { x: number; z: number; label: string } {
    if (!this.met) {
      return { x: this.charB.g.position.x, z: this.charB.g.position.z, label: "B" };
    }
    if (this.buildStage < SHELTER_STAGES.length || !this.fire) {
      return { x: CAMP.x, z: CAMP.z, label: "CAMPO" };
    }
    if (!this.exitGroup?.visible) {
      let best: Clue | null = null;
      let bd = Infinity;
      for (const c of this.clues) {
        if (c.found) continue;
        const d = Math.hypot(c.x - this.charA.g.position.x, c.z - this.charA.g.position.z);
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      if (best) return { x: best.x, z: best.z, label: "RASTRO" };
    }
    return { x: 0, z: -52, label: "EXTRAÇÃO" };
  }

  private log(text: string, tone: LogLine["tone"] = "info") {
    this.logs.unshift({ id: ++this.logId, text, tone, at: performance.now() });
    if (this.logs.length > 6) this.logs.pop();
    this.pushHud();
  }

  private objective() {
    if (!this.met) {
      const d = Math.round(
        Math.hypot(
          this.charA.g.position.x - this.charB.g.position.x,
          this.charA.g.position.z - this.charB.g.position.z
        )
      );
      return "Localize a parceira B · " + d + "m";
    }
    if (this.buildStage < SHELTER_STAGES.length) {
      return "Monte o abrigo no acampamento (" + (this.buildStage + 1) + "/3)";
    }
    if (!this.fire) return "Ative o gerador de campo";
    if (this.day === 1) return "Sobreviva à primeira noite";
    if (!this.exitGroup || !this.exitGroup.visible) {
      return "Investigue rastros de sinal ao norte (" + this.cluesFound + "/2)";
    }
    const d = Math.round(Math.hypot(this.charA.g.position.x, this.charA.g.position.z + 52));
    return "Alcance a extração ao norte · " + d + "m";
  }

  private pushHud() {
    if (this.disposed) return;
    const ct = this.compassTarget();
    const cdx = ct.x - this.charA.g.position.x;
    const cdz = ct.z - this.charA.g.position.z;
    let cdeg = ((this.yaw + Math.PI - Math.atan2(cdx, cdz)) * 180) / Math.PI;
    cdeg = ((cdeg + 540) % 360) - 180;
    const compass = { angle: cdeg, label: ct.label, dist: Math.round(Math.hypot(cdx, cdz)) };
    const snap: HudSnapshot = {
      day: this.day,
      hour: this.hour,
      weather: this.weather,
      objective: this.objective(),
      trust: Math.round(this.trust),
      met: this.met,
      inv: { ...this.inv },
      tools: { ...this.tools },
      a: {
        needs: { ...this.charA.needs },
        moving: this.charA.moving,
        resting: this.charA.rest,
        debilitated: this.charA.needs.hp < 30 || this.charA.needs.ene < 20,
      },
      b: {
        needs: { ...this.charB.needs },
        moving: this.charB.moving,
        resting: this.charB.rest,
        debilitated: this.charB.needs.hp < 30 || this.charB.needs.ene < 20,
      },
      prompt: this.near && !this.action ? this.near.label : null,
      promptKind: this.near?.kind ?? null,
      action: this.action
        ? { label: this.action.label + (this.action.help ? " · B ajudando" : ""), progress: clamp(this.action.t / this.action.dur, 0, 1) }
        : null,
      logs: this.logs,
      campOpen: this.campOpen,
      camp: this.campOpen ? this.campOptions() : [],
      exitFound: !!this.exitGroup?.visible,
      cluesFound: this.cluesFound,
      cluesTotal: 3,
      fireFuel: this.fire ? this.fuel : null,
      shelterStage: this.buildStage,
      workbench: this.workbench,
      biomeName: this.cfg.biome.name,
      biomeCode: this.cfg.biome.code,
      accent: this.cfg.biome.accent,
      helpActive: this.partnerCanHelp(),
      playerName: "A",
      partnerName: "B",
      ep: this.ep,
      evo: { ...this.evo },
      evoTotal: evoTotal(this.evo),
      evoMax: evoMax(),
      compass,
    };
    this.onHud(snap);
  }

  private campOptions(): CampOption[] {
    const out: CampOption[] = [];
    SHELTER_STAGES.forEach((stg, i) => {
      if (i < this.buildStage) {
        out.push({
          id: "done:" + i,
          section: "Abrigo",
          label: stg.name,
          sub: "Concluído",
          state: "done",
          icon: "✓",
        });
      } else if (i === this.buildStage) {
        const ok = invHas(this.inv, stg.req);
        out.push({
          id: "build:" + i,
          section: "Abrigo",
          label: stg.name,
          sub: stg.desc,
          cost: costLabel(stg.req),
          state: ok ? "available" : "locked",
          icon: i === 0 ? "🏗" : i === 1 ? "🛡" : "🧊",
        });
      } else {
        out.push({
          id: "lock:" + i,
          section: "Abrigo",
          label: stg.name,
          sub: "Bloqueado",
          state: "locked",
          icon: "🔒",
        });
      }
    });
    if (!this.fire) {
      const ok = invHas(this.inv, GENERATOR_COST);
      out.push({
        id: "fire",
        section: "Energia",
        label: "Ativar gerador de campo",
        sub: "Calor e recarga de sinal à noite",
        cost: costLabel(GENERATOR_COST),
        state: ok ? "available" : "locked",
        icon: "🔋",
      });
    } else {
      out.push({
        id: "refuel",
        section: "Energia",
        label: "Alimentar gerador (+4h)",
        sub: this.fuel.toFixed(1) + "h de combustível restantes",
        cost: "1⚙️",
        state: this.inv.metal >= 1 ? "available" : "locked",
        icon: "⛽",
      });
    }
    out.push({
      id: "workbench",
      section: "Oficina",
      label: this.workbench ? "Bancada de reparo" : "Montar bancada de reparo",
      sub: this.workbench ? "Fabricação liberada" : "Necessária para fabricar ferramentas",
      cost: this.workbench ? undefined : costLabel(WORKBENCH_COST),
      state: this.workbench ? "done" : invHas(this.inv, WORKBENCH_COST) ? "available" : "locked",
      icon: this.workbench ? "✓" : "🛠",
    });
    EVO_UPGRADES.forEach((u) => {
      const lvl = this.evoLevel(u.id);
      const maxed = lvl >= u.max;
      const cost = evoCost(lvl);
      const ok = !maxed && this.ep >= cost;
      out.push({
        id: "evo:" + u.id,
        section: u.branch === "camp" ? "Evolução · Acampamento" : `Evolução · ${u.branch}`,
        label: `${u.name} · Nv ${lvl}/${u.max}`,
        sub: u.desc,
        cost: maxed ? undefined : `${cost} ◈`,
        state: maxed ? "done" : ok ? "available" : "locked",
        icon: maxed ? "✓" : u.icon,
      });
    });
    RECIPES.forEach((r) => {
      const owned = TOOL_IDS.includes(r.id as ToolKey) && this.tools[r.id as ToolKey];
      const ok = this.workbench && invHas(this.inv, r.req);
      out.push({
        id: "craft:" + r.id,
        section: "Fabricação",
        label: r.name,
        sub: this.workbench ? r.desc : "Requer bancada",
        cost: costLabel(r.req),
        state: owned ? "done" : ok ? "available" : "locked",
        icon: owned ? "✓" : r.icon,
      });
    });
    out.push({
      id: "rest",
      section: "Descanso",
      label: "Recalibrar sistemas",
      sub: "Recupera energia e sinal",
      state: "available",
      icon: "🛌",
    });
    return out;
  }

  /* ----------------------------------------------------------------- loop */

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.elapsed += dt;
    if (this.over || this.campOpen) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const dtH = dt * TIME_SCALE;
    this.hour += dtH;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
      this.log("☀️ Dia " + this.day + " no setor. O frio aumenta.", "info");
      this.addEp(1, "noite sobrevivida");
    }
    if (this.hazardCd > 0) this.hazardCd -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    const dayF = clamp(Math.sin(((this.hour - 6) / 12) * Math.PI), 0, 1);
    this.updateSky(dayF);

    const pp = this.charA.g.position;
    if (!this.action) {
      const ix = this.stick.x + (this.keys.has("KeyD") || this.keys.has("ArrowRight") ? 1 : 0) - (this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? 1 : 0);
      const iy = this.stick.y + (this.keys.has("KeyS") || this.keys.has("ArrowDown") ? 1 : 0) - (this.keys.has("KeyW") || this.keys.has("ArrowUp") ? 1 : 0);
      const mag = Math.hypot(ix, iy);
      if (mag > 0.08) {
        const nx = ix / Math.max(1, mag);
        const ny = iy / Math.max(1, mag);
        const vx = -Math.sin(this.yaw) * -ny + Math.cos(this.yaw) * nx;
        const vz = -Math.cos(this.yaw) * -ny - Math.sin(this.yaw) * nx;
        const speed = 4.4 * (this.sprinting ? 1.75 : 1) * (0.6 + 0.4 * (this.charA.needs.ene / 100));
        if (this.sprinting) this.charA.needs.ene = clamp(this.charA.needs.ene - dt * 1.8, 0, 100);
        pp.x = clamp(pp.x + vx * speed * dt, -BOUND, BOUND);
        pp.z = clamp(pp.z + vz * speed * dt, -BOUND, BOUND);
        this.resolveCollisions(pp);
        this.charA.g.rotation.y = Math.atan2(vx, vz);
        this.charA.moving = true;
      } else {
        this.charA.moving = false;
      }
    } else {
      this.charA.moving = false;
    }

    // camera (pull in when a tower would block the view)
    const dirX = Math.sin(this.yaw);
    const dirZ = Math.cos(this.yaw);
    let camDist = 8.5;
    for (const b of this.blocked) {
      const ox = pp.x - b.x;
      const oz = pp.z - b.z;
      const proj = ox * dirX + oz * dirZ;
      const perp = ox * ox + oz * oz - b.r * b.r;
      const disc = proj * proj - perp;
      if (disc > 0) {
        const t = -proj - Math.sqrt(disc);
        if (t > 0.6 && t < camDist) camDist = t - 0.5;
      }
    }
    camDist = Math.max(3.2, camDist);
    this.camera.position.set(pp.x + dirX * camDist, 4.6, pp.z + dirZ * camDist);
    this.camera.lookAt(pp.x, 1.5, pp.z);

    if (this.action) {
      this.action.t += dt;
      if (this.action.t >= this.action.dur) this.finishAction();
    }

    this.updatePartner(dt);
    this.updateNeeds(this.charA, dtH, true, dayF);
    this.updateNeeds(this.charB, dtH, false, dayF);
    this.updateWeather(dtH);
    this.animateWorld(dt);

    if (this.fire) {
      this.fuel -= dtH / (1 + 0.25 * this.evoLevel("c_fuel"));
      if (this.generatorLight) this.generatorLight.intensity = 2.2 + Math.sin(now * 0.01) * 0.35;
      const flame = this.generatorGroup?.userData.flame as THREE.Mesh | undefined;
      if (flame) flame.scale.y = 1 + Math.sin(now * 0.015) * 0.12;
      if (this.fuel <= 0) {
        this.fire = false;
        if (this.generatorGroup) {
          this.scene.remove(this.generatorGroup);
          this.generatorGroup = null;
          this.generatorLight = null;
        }
        this.log("O gerador de campo apagou.", "warn");
      }
    }

    if (!this.met) {
      const d = Math.hypot(pp.x - this.charB.g.position.x, pp.z - this.charB.g.position.z);
      if (d < 4.2) {
        this.met = true;
        if (this.partnerBeacon) {
          this.scene.remove(this.partnerBeacon);
          this.partnerBeacon = null;
        }
        this.trust = clamp(this.trust + 5, 0, 100);
        this.log("B: Você também foi deixado aqui?", "info");
        window.setTimeout(() => this.log("A: Parece que sim. Precisamos de abrigo antes da noite.", "info"), 1500);
        this.pushHud();
      }
    }

    if (this.day >= 2 && this.cluesFound >= 2 && this.exitGroup && !this.exitGroup.visible) this.spawnExit();
    if (this.exitGroup?.visible) {
      if (Math.hypot(pp.x, pp.z + 52) < 3.4) {
        this.endGame(true, "Vocês leram o setor, reconstruíram o sinal e alcançaram a extração.");
        return;
      }
    }

    this.updateRain(dt);
    this.computeNear();

    this.hudAcc += dt;
    if (this.hudAcc > 0.12) {
      this.hudAcc = 0;
      this.pushHud();
    }
    this.renderer.render(this.scene, this.camera);
  };

  private animateWorld(dt: number) {
    // markers bob
    if (this.markers) {
      this.resources.forEach((r, i) => {
        if (r.dead) return;
        this.dummy.position.set(r.x, 1.9 + Math.sin(this.elapsed * 2 + i) * 0.12, r.z);
        this.dummy.rotation.set(0, this.elapsed * 1.4 + i, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.markers.setMatrixAt(i, this.dummy.matrix);
      });
      this.markers.instanceMatrix.needsUpdate = true;
    }
    this.clues.forEach((c, i) => {
      if (c.found) return;
      c.mesh.rotation.y += dt * 0.6;
      c.mesh.children[1].rotation.z += dt * 0.8;
      c.mesh.position.y = Math.sin(this.elapsed * 1.5 + i) * 0.12;
    });
    if (this.partnerBeacon) {
      this.partnerBeacon.rotation.y += dt * 0.5;
      this.partnerBeacon.position.set(this.charB.g.position.x, 0, this.charB.g.position.z);
    }
    if (this.exitGroup?.visible) {
      this.exitGroup.children.forEach((c, i) => {
        if (c instanceof THREE.Mesh && c.geometry instanceof THREE.TorusGeometry) {
          c.rotation.z += dt * (0.3 + i * 0.1);
        }
      });
    }
    const t = this.elapsed;
    [this.charA, this.charB].forEach((c) => {
      const speed = c.moving ? 9 : 0;
      c.walk += dt * speed;
      const swing = Math.sin(c.walk) * 0.55;
      c.legL.rotation.x = swing;
      c.legR.rotation.x = -swing;
      c.armL.rotation.x = -swing * 0.8;
      c.armR.rotation.x = swing * 0.8;
      c.g.position.y = Math.abs(Math.sin(c.walk)) * 0.05;
      if (!c.moving) {
        c.armL.rotation.x = Math.sin(t * 1.5 + (c.name === "A" ? 0 : 2)) * 0.04;
        c.armR.rotation.x = -Math.sin(t * 1.5 + (c.name === "A" ? 0 : 2)) * 0.04;
      }
    });
    if (this.rain.visible) {
      const pos = this.rain.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 22;
        if (y < 0) y = 28;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      this.rain.position.set(this.charA.g.position.x, 0, this.charA.g.position.z);
    }
    const auraTick = (aura: THREE.Group | null) => {
      if (!aura || !aura.visible) return;
      const shards = aura.userData.shards as THREE.Mesh[];
      shards.forEach((s, i) => {
        if (!s.visible) return;
        const a = this.elapsed * 1.6 + i * 2.1;
        s.position.set(Math.cos(a) * 0.85, 1.95 + Math.sin(this.elapsed * 2 + i) * 0.16, Math.sin(a) * 0.85);
        s.rotation.y += dt * 2;
        s.rotation.x += dt;
      });
    };
    auraTick(this.auraA);
    auraTick(this.auraB);
    if (this.campTotem?.visible) {
      this.campTotem.rotation.y += dt * 0.4;
      const rings = this.campTotem.userData.rings as THREE.Mesh[];
      rings.forEach((r, i) => {
        if (r.visible) r.rotation.z += dt * (0.5 + i * 0.2);
      });
    }
    this.stars.rotation.y += dt * 0.005;
  }

  private updateSky(dayF: number) {
    const night = new THREE.Color(0x060a12);
    const day = new THREE.Color(0x2b4a5c);
    const sky = new THREE.Color().lerpColors(night, day, dayF);
    if (this.weather === "rain") sky.lerp(new THREE.Color(0x1d2a30), 0.5);
    (this.scene.background as THREE.Color).copy(sky);
    (this.scene.fog as THREE.Fog).color.copy(sky);
    this.sun.intensity = 0.18 + dayF * 0.8;
    this.hemi.intensity = 0.55 + dayF * 0.5;
    (this.stars.material as THREE.PointsMaterial).opacity = 0.9 - dayF * 0.85;
    const ang = ((this.hour - 6) / 12) * Math.PI;
    this.sun.position.set(Math.cos(ang) * 50, Math.sin(ang) * 60 + 8, 25);
  }

  private updateRain(_dt: number) {
    if (!this.rain) return;
    this.rain.visible = this.weather === "rain";
  }

  private updateWeather(dtH: number) {
    this.weatherCd -= dtH;
    if (this.weatherCd > 0) return;
    this.weatherCd = rnd(6, 12);
    const chance = clamp(this.cfg.biome.rain + (this.day - 1) * 0.06, 0, 0.85);
    const next: Weather = Math.random() < chance ? "rain" : "clear";
    if (next !== this.weather) {
      this.weather = next;
      this.log(next === "rain" ? "🌧 Chuva ácida começou." : "☀️ A chuva ácida parou.", next === "rain" ? "warn" : "info");
    }
  }

  private resolveCollisions(pos: THREE.Vector3) {
    for (const b of this.blocked) {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d < b.r && d > 0.0001) {
        pos.x = b.x + (dx / d) * b.r;
        pos.z = b.z + (dz / d) * b.r;
      }
    }
  }

  private computeNear() {
    const p = this.charA.g.position;
    const effPer = clamp(
      this.effAttr(this.charA, "per") -
        (this.cfg.biome.perPenalty ?? 0) +
        (this.charA.needs.san < 35 ? -1 : 0),
      1,
      9
    );
    let best: Near | null = null;
    let bd = Infinity;
    const consider = (kind: Near["kind"], ref: unknown, x: number, z: number, rad: number, label: string) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < rad && d < bd) {
        bd = d;
        best = { kind, ref, label };
      }
    };
    for (const r of this.resources) {
      if (r.dead || r.uses <= 0) continue;
      const rad = r.r * (1 + (effPer - 3) * 0.1);
      consider("res", r, r.x, r.z, rad, "Coletar " + RES_META[r.type].name);
    }
    for (const c of this.clues) {
      if (c.found) continue;
      consider("clue", c, c.x, c.z, 3.2 * (1 + (effPer - 3) * 0.12), "Analisar rastro");
    }
    const dw = Math.abs(p.z);
    if (dw < CANAL_HALF + 1.2) consider("water", null, p.x, 0, dw + 0.4, "Recolher refrigerante");
    consider("camp", null, CAMP.x, CAMP.z, 5.2, "Abrir acampamento");
    if (this.met) {
      consider(
        "partner",
        null,
        this.charB.g.position.x,
        this.charB.g.position.z,
        3.2,
        "Falar com B"
      );
    }
    if (!best && this.inv.food > 0 && this.charA.needs.nut < 85) {
      best = { kind: "eat", label: "Consumir ração" };
    }
    this.near = best;
  }

  /* --------------------------------------------------------------- partner */

  private partnerComment() {
    const n = this.charB.needs;
    const opts: string[] = [];
    if (n.hp < 30) opts.push("Estou ferida. Precisamos desacelerar.");
    if (n.ene < 25) opts.push("Minha reserva está no fim…");
    if (!this.fire && this.hour > 17) opts.push("Sem gerador, vamos perder temperatura.");
    if (this.buildStage === 0 && this.hour > 16) opts.push("A noite está chegando. Sugiro montar o abrigo.");
    if (n.hyd < 40) opts.push("Preciso de refrigerante.");
    if (n.nut < 40 && this.inv.food > 0) opts.push("Temos ração. Vamos comer algo.");
    if (n.nut < 40 && this.inv.food === 0) opts.push("Estou com fome e sem ração.");
    if (this.weather === "rain") opts.push("Chuva ácida na área. Cuidado com o frio.");
    if (this.trust < 40) opts.push("Precisamos trabalhar em sintonia.");
    if (this.buildStage > 0 && this.buildStage < 3) opts.push("O abrigo está tomando forma.");
    if (!opts.length) opts.push("Sinal limpo. Vamos com cautela.");
    this.log("B: " + opts[Math.floor(Math.random() * opts.length)], "info");
  }

  private updatePartner(dt: number) {
    if (!this.met) return;
    const pt = this.charB;
    const p = pt.g.position;
    const pp = this.charA.g.position;
    const debilitated = pt.needs.ene < 20 || pt.needs.hp < 25;
    if (debilitated) {
      pt.rest = true;
      pt.moving = false;
    } else if (pt.needs.ene < 30) pt.rest = true;
    else if (pt.needs.ene > 60 && pt.needs.hp > 35) pt.rest = false;

    let avoidX = 0;
    let avoidZ = 0;
    for (const hz of HAZARDS) {
      const dh = Math.hypot(p.x - hz.x, p.z - hz.z);
      if (dh < hz.r + 3) {
        avoidX += ((p.x - hz.x) / (dh || 1)) * (hz.r + 3 - dh);
        avoidZ += ((p.z - hz.z) / (dh || 1)) * (hz.r + 3 - dh);
      }
    }
    const d = Math.hypot(pp.x - p.x, pp.z - p.z);
    if (!pt.rest && (d > 5.2 || Math.hypot(avoidX, avoidZ) > 0.2)) {
      let tx = pp.x - p.x;
      let tz = pp.z - p.z;
      if (d <= 5.2) {
        tx = 0;
        tz = 0;
      }
      tx += avoidX * 2.5;
      tz += avoidZ * 2.5;
      const dd = Math.hypot(tx, tz) || 1;
      const sp = 3.6;
      p.x = clamp(p.x + (tx / dd) * sp * dt, -BOUND, BOUND);
      p.z = clamp(p.z + (tz / dd) * sp * dt, -BOUND, BOUND);
      this.resolveCollisions(p);
      pt.g.rotation.y = Math.atan2(tx, tz);
      pt.moving = true;
    } else pt.moving = false;

    if (!debilitated && !pt.rest && d <= 6.5 && pt.needs.ene > 35) {
      pt.gcd -= dt;
      if (pt.gcd <= 0) {
        pt.gcd = 9;
        let near: Res | null = null;
        let bd = 3.6;
        for (const r of this.resources) {
          if (r.dead || r.uses <= 0) continue;
          const dd = Math.hypot(p.x - r.x, p.z - r.z);
          if (dd < bd) {
            bd = dd;
            near = r;
          }
        }
        if (near) {
          const amount = 1 + Math.floor(this.effAttr(pt, "pra") / 4);
          this.inv[near.type] = (this.inv[near.type] ?? 0) + amount;
          near.uses--;
          pt.needs.ene = clamp(pt.needs.ene - 3, 0, 100);
          if (near.uses <= 0) this.removeResource(near);
          this.log("B coletou " + amount + " " + RES_META[near.type].icon + " " + RES_META[near.type].name + ".", "info");
        }
      }
    }

    pt.actCd -= dt;
    if (pt.actCd <= 0) {
      pt.actCd = 5;
      if (pt.needs.hyd < 48 && Math.abs(p.z) < CANAL_HALF + 1.2) {
        pt.needs.hyd = clamp(pt.needs.hyd + 25, 0, 100);
        this.log("B recolheu refrigerante do canal.", "info");
      } else if (pt.needs.nut < 48 && this.inv.food > 0) {
        this.inv.food--;
        pt.needs.nut = clamp(pt.needs.nut + 26, 0, 100);
        this.log("B consumiu um kit de ração.", "info");
      }
    }

    this.scanCd -= dt;
    if (this.scanCd <= 0) {
      this.scanCd = clamp(16 - pt.attrs.per * 1.5, 7, 15);
      const unfound = this.clues.find((c) => !c.found);
      if (unfound && this.day >= 2) {
        const dirZ = unfound.z < p.z ? "norte" : "sul";
        const dirX = unfound.x > p.x ? "leste" : "oeste";
        this.log("🧭 B: há sinais de passagem ao " + dirZ + "-" + dirX + ".", "info");
      } else if (this.buildStage < 3 && this.hour >= 17) {
        this.log("⚠️ B: A noite está perto e ainda não temos abrigo.", "warn");
      }
    }

    pt.comCd -= dt;
    if (pt.comCd <= 0) {
      pt.comCd = rnd(24, 38);
      this.partnerComment();
      if (pt.needs.hyd < 25 || pt.needs.nut < 25 || pt.needs.ene < 20 || pt.needs.hp < 25) {
        this.trust = clamp(this.trust - 1 / (1 + 0.5 * this.evoLevel("b_foc")), 0, 100);
      }
    }
  }

  /* ----------------------------------------------------------------- needs */

  private ambientTemp(dayF: number) {
    let t = 14 + dayF * 11 - (this.day - 1) * 1.5;
    if (this.weather === "rain") t -= 6;
    if (this.cfg.biome.id === "tower") t -= 2;
    return t;
  }

  private warmthAt(pos: THREE.Vector3) {
    let w = 0;
    const d = Math.hypot(pos.x - CAMP.x, pos.z - CAMP.z);
    if (this.fire && d < 6) w += 13;
    if (this.buildStage >= 3 && d < 6) w += 6 + 4 * this.evoLevel("c_heat");
    return w;
  }

  private updateNeeds(c: Char, dtH: number, isPlayer: boolean, dayF: number) {
    const n = c.needs;
    const resM = 1 - (this.effAttr(c, "res") - 3) * 0.05;
    const focM = 1 - (this.effAttr(c, "foc") - 3) * 0.07;
    n.hyd = clamp(n.hyd - 3.2 * resM * dtH, 0, 100);
    n.nut = clamp(n.nut - 2.6 * dtH, 0, 100);
    let eneRate = c.rest ? -15 : 4.0;
    if (c.moving) eneRate += 1.6;
    if (this.weather === "rain" && this.buildStage < 3) eneRate += 1.0;
    n.ene = clamp(n.ene - eneRate * dtH, 0, 100);
    const target = this.ambientTemp(dayF) + this.warmthAt(c.g.position);
    n.tem = lerp(n.tem, target, clamp(dtH * 2, 0, 1));

    const other = isPlayer ? this.charB : this.charA;
    const nearOther =
      Math.hypot(c.g.position.x - other.g.position.x, c.g.position.z - other.g.position.z) < 5;
    let sanRate = 0;
    if (this.hour >= 19 || this.hour < 6) sanRate += 2.1;
    if (this.weather === "rain") sanRate += 1.3;
    if (this.warmthAt(c.g.position) > 0) sanRate -= 2.6;
    if (nearOther) sanRate -= 1.6;
    if (this.tools.neon && (this.hour >= 19 || this.hour < 6)) sanRate -= 1.2;
    n.san = clamp(n.san - sanRate * focM * dtH, 0, 100);

    if (isPlayer && this.hazardCd <= 0) {
      for (const hz of HAZARDS) {
        if (Math.hypot(c.g.position.x - hz.x, c.g.position.z - hz.z) < hz.r) {
          const dmg = this.tools.shock ? 4 : 8;
          n.hp = clamp(n.hp - dmg, 0, 100);
          n.ene = clamp(n.ene - 6, 0, 100);
          this.hazardCd = 4;
          this.log(
            "⚠️ " + hz.label + "!" + (this.tools.shock ? " A vara de choque amorteceu o impacto." : ""),
            "warn"
          );
          break;
        }
      }
    }

    let hpRate = 0;
    if (n.hyd < 12) hpRate += 5;
    if (n.nut < 12) hpRate += 4;
    if (n.tem < 12) hpRate += 5;
    if (n.san < 12) hpRate += 1.2;
    if (c.rest && this.warmthAt(c.g.position) > 0 && n.hyd > 20 && n.nut > 20) hpRate -= 4.5;
    if (hpRate > 0) n.hp = clamp(n.hp - hpRate * dtH, 0, 100);
    else if (hpRate < 0) n.hp = clamp(n.hp - hpRate * dtH, 0, 100);
    else n.hp = clamp(n.hp + 0.35 * dtH, 0, 100);

    if (n.hp <= 0 && !this.over) {
      this.endGame(false, isPlayer ? "Você não resistiu ao setor." : "Sua parceira não resistiu.");
    }
  }

  private endGame(win: boolean, message: string) {
    if (this.over) return;
    this.over = true;
    this.action = null;
    if (win) this.addEp(3, "extração concluída");
    this.pushHud();
    this.onEnd({
      win,
      title: win ? "Extração concluída" : "Sinal perdido",
      message,
      stats: {
        day: this.day,
        hour: this.hour,
        clues: this.cluesFound,
        shelter: this.buildStage,
        trust: Math.round(this.trust),
        ep: this.ep,
        evoTotal: evoTotal(this.evo),
        evoMax: evoMax(),
      },
    });
  }

  /* --------------------------------------------------------------- cleanup */

  dispose() {
    this.disposed = true;
    this.sprinting = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    const el = this.renderer?.domElement;
    if (el) {
      el.removeEventListener("pointerdown", this.onPointerDown);
      el.removeEventListener("pointermove", this.onPointerMove);
      el.removeEventListener("pointerup", this.onPointerUp);
      el.removeEventListener("pointercancel", this.onPointerUp);
    }
    this.scene?.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    this.textures.forEach((t) => t.dispose());
    this.renderer?.dispose();
    if (el && el.parentElement === this.container) this.container.removeChild(el);
  }
}
