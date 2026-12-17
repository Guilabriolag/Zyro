import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ATTRS,
  ActionState,
  AttrKey,
  Attrs,
  BIOMES,
  CAMP_POS,
  ClueNode,
  DroneNode,
  HAZARDS,
  ICONS,
  InvKey,
  NearTarget,
  PartnerMode,
  RECIPES,
  RES_NAMES,
  ResNode,
  SHELTER_STAGES,
  SectorBiome,
  Survivor,
  TOOL_IDS,
} from './game/types';
import {
  WorldMaterials,
  buildCamp,
  buildClues,
  buildDrones,
  buildMegacitySkyline,
  buildResources,
  buildTerrain,
  clamp,
  createAcidRain,
  createCondenserVisual,
  createExoSurvivor,
  createFabricatorVisual,
  createMaterials,
  createReactorVisual,
  createScannerWave,
  createShelterGroup,
  lerp,
  rnd,
  terrainHeight,
} from './game/world';
import { sfx } from './game/sound';

const TIME_SCALE = 3.5 / 60;

type ScreenPhase = 'start' | 'draw' | 'playing' | 'end';

interface HudSnapshot {
  day: number;
  hour: number;
  weather: 'clear' | 'rain';
  biomeName: string;
  biomeCode: string;
  objective: string;
  trust: number;
  met: boolean;
  partnerMode: PartnerMode;
  cluesFound: number;
  hasExit: boolean;
  inv: Record<InvKey, number>;
  tools: Record<string, boolean>;
  buildStage: number;
  fire: boolean;
  fuel: number;
  workbench: boolean;
  condenser: boolean;
  scanCd: number;
  scanMaxCd: number;
  scanActive: boolean;
  sprintActive: boolean;
  near: NearTarget | null;
  action: { label: string; help?: boolean; pct: number } | null;
  playerNeeds: Survivor['needs'];
  partnerNeeds: Survivor['needs'];
  radar: {
    yaw: number;
    campDx: number;
    campDz: number;
    partnerDx: number;
    partnerDz: number;
    exitDx: number | null;
    exitDz: number | null;
    drones: { dx: number; dz: number }[];
    clues: { dx: number; dz: number }[];
  };
}

interface LogEntry {
  id: number;
  text: string;
  fading: boolean;
}

interface GameState {
  day: number;
  hour: number;
  weather: 'clear' | 'rain';
  biome: SectorBiome;
  trust: number;
  met: boolean;
  partnerMode: PartnerMode;
  over: boolean;
  win: boolean;
  cluesFound: number;
  scanCd: number;
  playerScanCd: number;
  playerScanReveal: number;
  scanWaveT: number;
  hazardWarnCd: number;
  weatherCd: number;
  menuOpen: boolean;
  sprintToggle: boolean;
  inv: Record<InvKey, number>;
  tools: Record<string, boolean>;
  buildStage: number;
  workbench: boolean;
  condenser: boolean;
  shelterGroup: THREE.Group | null;
  fireGroup: THREE.Group | null;
  fireCore: THREE.Mesh | null;
  workbenchMesh: THREE.Group | null;
  condenserMesh: THREE.Group | null;
  shelter: boolean;
  fire: boolean;
  fuel: number;
  action: ActionState | null;
  near: NearTarget | null;
  exit: { x: number; z: number; mesh: THREE.Mesh } | null;
  player: Survivor;
  partner: Survivor;
  resList: ResNode[];
  clues: ClueNode[];
  drones: DroneNode[];
  visorLight: THREE.PointLight | null;
  scanWave: THREE.Mesh | null;
}

const DEFAULT_ALLOC: [Attrs, Attrs] = [
  { res: 4, per: 2, pra: 4, foc: 2 },
  { res: 2, per: 4, pra: 2, foc: 4 },
];

const NEED_BARS: { key: keyof Survivor['needs']; icon: string; name: string }[] = [
  { key: 'hyd', icon: '💧', name: 'Hidratação' },
  { key: 'nut', icon: '💊', name: 'Nutrição' },
  { key: 'ene', icon: '⚡', name: 'Energia' },
  { key: 'tem', icon: '🌡️', name: 'Térmico' },
  { key: 'san', icon: '🧠', name: 'Neural' },
  { key: 'hp', icon: '❤️', name: 'Integridade' },
];

function formatReq(req: Partial<Record<InvKey, number>>): string {
  return (Object.keys(req) as InvKey[])
    .map((k) => `${req[k]}${ICONS[k]}`)
    .join(' ');
}

export default function App() {
  const [phase, setPhase] = useState<ScreenPhase>('start');
  const [alloc, setAlloc] = useState<[Attrs, Attrs]>([
    { ...DEFAULT_ALLOC[0] },
    { ...DEFAULT_ALLOC[1] },
  ]);
  const [drawnBiome, setDrawnBiome] = useState<SectorBiome | null>(null);
  const [drawnWeather, setDrawnWeather] = useState<'clear' | 'rain'>('clear');
  const [menuOpen, setMenuOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [endResult, setEndResult] = useState<{
    win: boolean;
    msg: string;
    day: number;
    clues: number;
    stage: number;
    trust: number;
  } | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef<HTMLDivElement | null>(null);

  const engineRef = useRef<{
    S: GameState | null;
    sc: THREE.Scene | null;
    cam: THREE.PerspectiveCamera | null;
    R: THREE.WebGLRenderer | null;
    sun: THREE.DirectionalLight | null;
    hemi: THREE.HemisphereLight | null;
    fireLight: THREE.PointLight | null;
    rainPts: THREE.Points | null;
    mats: WorldMaterials | null;
    yaw: number;
    keys: Record<string, boolean>;
    J: { x: number; y: number };
    rafId: number | null;
    logSeq: number;
  }>({
    S: null,
    sc: null,
    cam: null,
    R: null,
    sun: null,
    hemi: null,
    fireLight: null,
    rainPts: null,
    mats: null,
    yaw: 0,
    keys: {},
    J: { x: 0, y: 0 },
    rafId: null,
    logSeq: 1,
  });

  const pushLog = (text: string) => {
    const id = engineRef.current.logSeq++;
    setLogs((prev) => [...prev.slice(-3), { id, text, fading: false }]);
    window.setTimeout(() => {
      setLogs((prev) => prev.map((l) => (l.id === id ? { ...l, fading: true } : l)));
      window.setTimeout(() => {
        setLogs((prev) => prev.filter((l) => l.id !== id));
      }, 650);
    }, 5800);
  };

  const getObjective = (S: GameState): string => {
    if (!S.met) return 'Localize sua parceira B no setor';
    if (S.buildStage < 3) return `Construa o módulo de abrigo (${S.buildStage + 1}/3) na base`;
    if (!S.fire) return 'Ative o reator portátil (3🔩 2🔋)';
    if (S.day === 1) return 'Sobreviva à primeira noite (evite os drones!)';
    if (!S.exit) return `Decodifique sinais ao norte (${S.cluesFound}/2)`;
    return 'Alcance o feixe de extração ao norte';
  };

  const syncHud = () => {
    const eng = engineRef.current;
    const S = eng.S;
    if (!S) return;
    const pp = S.player.g.position;
    const pt = S.partner.g.position;
    const scanMaxCd = clamp(12 - S.player.attrs.per * 1.1, 5, 11);

    setHud({
      day: S.day,
      hour: S.hour,
      weather: S.weather,
      biomeName: S.biome.name,
      biomeCode: S.biome.code,
      objective: getObjective(S),
      trust: Math.round(S.trust),
      met: S.met,
      partnerMode: S.partnerMode,
      cluesFound: S.cluesFound,
      hasExit: !!S.exit,
      inv: { ...S.inv },
      tools: { ...S.tools },
      buildStage: S.buildStage,
      fire: S.fire,
      fuel: S.fuel,
      workbench: S.workbench,
      condenser: S.condenser,
      scanCd: S.playerScanCd,
      scanMaxCd,
      scanActive: S.playerScanReveal > 0,
      sprintActive: S.player.sprinting,
      near: S.near ? { ...S.near } : null,
      action: S.action
        ? {
            label: S.action.label,
            help: S.action.help,
            pct: clamp((S.action.t / S.action.dur) * 100, 0, 100),
          }
        : null,
      playerNeeds: { ...S.player.needs },
      partnerNeeds: { ...S.partner.needs },
      radar: {
        yaw: eng.yaw,
        campDx: CAMP_POS.x - pp.x,
        campDz: CAMP_POS.z - pp.z,
        partnerDx: pt.x - pp.x,
        partnerDz: pt.z - pp.z,
        exitDx: S.exit ? S.exit.x - pp.x : null,
        exitDz: S.exit ? S.exit.z - pp.z : null,
        drones: S.drones.map((d) => ({
          dx: d.g.position.x - pp.x,
          dz: d.g.position.z - pp.z,
        })),
        clues: S.playerScanReveal > 0
          ? S.clues
              .filter((c) => !c.found)
              .map((c) => ({ dx: c.x - pp.x, dz: c.z - pp.z }))
          : [],
      },
    });
  };

  const toggleMute = () => {
    sfx.muted = !sfx.muted;
    setMuted(sfx.muted);
    if (!sfx.muted) sfx.click();
  };

  const adjustAttr = (idx: 0 | 1, key: AttrKey, delta: number) => {
    sfx.click();
    setAlloc((prev) => {
      const next: [Attrs, Attrs] = [{ ...prev[0] }, { ...prev[1] }];
      const sum = next[idx].res + next[idx].per + next[idx].pra + next[idx].foc;
      if (delta > 0 && (sum >= 12 || next[idx][key] >= 6)) return prev;
      if (delta < 0 && next[idx][key] <= 1) return prev;
      next[idx][key] += delta;
      return next;
    });
  };

  const randomizeAlloc = () => {
    sfx.click();
    const gen = (): Attrs => {
      const a: Attrs = { res: 1, per: 1, pra: 1, foc: 1 };
      let rem = 8;
      const ks: AttrKey[] = ['res', 'per', 'pra', 'foc'];
      while (rem > 0) {
        const k = ks[Math.floor(Math.random() * ks.length)];
        if (a[k] < 6) {
          a[k]++;
          rem--;
        }
      }
      return a;
    };
    setAlloc([gen(), gen()]);
  };

  const sum0 = alloc[0].res + alloc[0].per + alloc[0].pra + alloc[0].foc;
  const sum1 = alloc[1].res + alloc[1].per + alloc[1].pra + alloc[1].foc;
  const allReady = sum0 === 12 && sum1 === 12;

  const handleDrawSector = () => {
    sfx.click();
    const b = BIOMES[Math.floor(Math.random() * BIOMES.length)];
    const w = Math.random() < b.rain ? 'rain' : 'clear';
    setDrawnBiome(b);
    setDrawnWeather(w);
    setPhase('draw');
  };

  const hasItems = (S: GameState, req: Partial<Record<InvKey, number>>) => {
    for (const k of Object.keys(req) as InvKey[]) {
      if ((S.inv[k] || 0) < (req[k] || 0)) return false;
    }
    return true;
  };

  const deductItems = (S: GameState, req: Partial<Record<InvKey, number>>) => {
    for (const k of Object.keys(req) as InvKey[]) {
      S.inv[k] -= req[k] || 0;
    }
  };

  const eatRation = (S: GameState, actor: Survivor): boolean => {
    if (S.inv.ration <= 0) return false;
    S.inv.ration--;
    actor.needs.nut = clamp(actor.needs.nut + 26, 0, 100);
    actor.needs.hyd = clamp(actor.needs.hyd + 6, 0, 100);
    actor.needs.san = clamp(actor.needs.san + 2, 0, 100);
    return true;
  };

  const useNanomed = (S: GameState, actor: Survivor): boolean => {
    if (S.inv.nanomed <= 0) return false;
    S.inv.nanomed--;
    actor.needs.hp = clamp(actor.needs.hp + 35, 0, 100);
    actor.needs.san = clamp(actor.needs.san + 18, 0, 100);
    return true;
  };

  const partnerCanHelp = (S: GameState): boolean => {
    if (!S.met || S.partner.rest || S.partnerMode === 'guard') return false;
    if (S.partner.needs.ene < 30 || S.partner.needs.hp < 30 || S.trust < 30) return false;
    const d = Math.hypot(
      S.player.g.position.x - S.partner.g.position.x,
      S.player.g.position.z - S.partner.g.position.z
    );
    return d <= 7;
  };

  const helpMultiplier = (S: GameState): number => {
    if (!partnerCanHelp(S)) return 1;
    return 1 + (S.partner.attrs.pra / 6) * 0.6;
  };

  const spawnRescueExit = (S: GameState, sc: THREE.Scene) => {
    if (S.exit) return;
    const y = terrainHeight(0, -52, S.biome);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 36, 10),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.48,
      })
    );
    beam.position.set(0, y + 18, -52);
    sc.add(beam);

    const pad = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.2, 24),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, y + 0.1, -52);
    sc.add(pad);

    S.exit = { x: 0, z: -52, mesh: beam };
    sfx.clue();
    pushLog('📡 Sinal de extração localizado ao norte!');
    syncHud();
  };

  const partnerComment = (S: GameState) => {
    const n = S.partner.needs;
    const opts: string[] = [];
    if (n.hp < 30) opts.push('Meu traje está danificado e perdi integridade. Precisamos desacelerar.');
    if (n.ene < 25) opts.push('Bateria corporal crítica… preciso recarregar.');
    if (!S.shelter && S.hour > 17) opts.push('O blecaute térmico se aproxima. Sugiro montar o abrigo.');
    if (!S.fire && S.hour > 18) opts.push('Sem reator ativo vamos perder temperatura rapidamente.');
    if (n.hyd < 40) opts.push('Nível de hidratação baixo.');
    if (n.nut < 40 && S.inv.ration > 0) opts.push('Temos rações sintéticas no estoque.');
    if (n.nut < 40 && S.inv.ration === 0) opts.push('Fome elevada e nenhuma ração disponível.');
    if (S.weather === 'rain') opts.push('Precipitação ácida detectada. Cuidado com a exposição.');
    if (S.trust < 40) opts.push('Nossa sintonia está baixa. Precisamos coordenar melhor.');
    if (S.buildStage > 0 && S.buildStage < 3) opts.push('O módulo de abrigo está ganhando forma.');
    if (!opts.length) opts.push('Drones patrulhando o setor norte. Fique fora dos anéis vermelhos.');
    pushLog(`B: ${opts[Math.floor(Math.random() * opts.length)]}`);
  };

  const setPartnerDirective = (mode: PartnerMode) => {
    const S = engineRef.current.S;
    if (!S || !S.met || S.over) return;
    S.partnerMode = mode;
    sfx.click();
    const label =
      mode === 'follow'
        ? '🤝 B: Entendido. Seguindo na sua cola e auxiliando construções.'
        : mode === 'gather'
        ? '📦 B: Modo de varredura ativo. Vou buscar recursos próximos.'
        : '🛡️ B: Mantendo posição na Base Segura para recuperação.';
    pushLog(label);
    syncHud();
  };

  const triggerScanner = () => {
    const S = engineRef.current.S;
    if (!S || S.over || S.menuOpen || S.playerScanCd > 0) return;
    const maxCd = clamp(12 - S.player.attrs.per * 1.1, 5, 11);
    S.playerScanCd = maxCd;
    S.playerScanReveal = 9.0;
    S.scanWaveT = 0.001;
    S.player.needs.ene = clamp(S.player.needs.ene - 2, 0, 100);
    sfx.scan();

    if (S.scanWave) {
      S.scanWave.visible = true;
      S.scanWave.position.set(
        S.player.g.position.x,
        S.player.g.position.y + 0.25,
        S.player.g.position.z
      );
      S.scanWave.scale.set(1, 1, 1);
    }

    // Report nearest unfound clue or nearest scarce resource
    const pp = S.player.g.position;
    let nearestClue: ClueNode | null = null;
    let clueDist = 1e9;
    for (const c of S.clues) {
      if (c.found) continue;
      const d = Math.hypot(c.x - pp.x, c.z - pp.z);
      if (d < clueDist) {
        clueDist = d;
        nearestClue = c;
      }
    }
    if (nearestClue) {
      const dirZ = nearestClue.z < pp.z ? 'N' : 'S';
      const dirX = nearestClue.x > pp.x ? 'L' : 'O';
      pushLog(`📡 Scanner: sinal de dados a ${Math.round(clueDist)}m (${dirZ}${dirX}).`);
    } else {
      pushLog('📡 Scanner: todos os sinais de dados deste setor já foram lidos.');
    }
    syncHud();
  };

  const toggleSprint = () => {
    const S = engineRef.current.S;
    if (!S || S.over) return;
    S.sprintToggle = !S.sprintToggle;
    sfx.click();
    syncHud();
  };

  const startAction = (a: Omit<ActionState, 't'>) => {
    const S = engineRef.current.S;
    if (!S) return;
    S.action = { ...a, t: 0 };
    syncHud();
  };

  const triggerAct = () => {
    const S = engineRef.current.S;
    if (!S || S.over || S.action || S.menuOpen) return;
    const n = S.near;
    if (!n) {
      if (S.inv.ration > 0 && S.player.needs.nut < 85) {
        startAction({ type: 'eat', dur: 1.0, label: 'Consumindo ração sintética...' });
      }
      return;
    }
    if (n.kind === 'res') {
      const r = n.ref as ResNode;
      startAction({
        type: 'gather',
        ref: r,
        dur: Math.max(1.0, 2.4 - S.player.attrs.pra * 0.15),
        label: `Coletando ${RES_NAMES[r.type]}`,
      });
    } else if (n.kind === 'water' || n.kind === 'condenser') {
      startAction({
        type: 'drink',
        dur: n.kind === 'condenser' ? 0.9 : 1.3,
        label: n.kind === 'condenser' ? 'Coletando água do condensador' : 'Filtrando água do canal',
      });
    } else if (n.kind === 'clue') {
      startAction({
        type: 'clue',
        ref: n.ref,
        dur: 1.5,
        label: 'Decodificando sinal de dados',
      });
    } else if (n.kind === 'camp') {
      openCampMenu();
    } else if (n.kind === 'partner') {
      S.trust = clamp(S.trust + 3, 0, 100);
      sfx.click();
      partnerComment(S);
      syncHud();
    } else if (n.kind === 'eat') {
      startAction({ type: 'eat', dur: 1.0, label: 'Consumindo ração sintética...' });
    }
  };

  const triggerEatQuick = () => {
    const S = engineRef.current.S;
    if (!S || S.over || S.action || S.menuOpen) return;
    if (eatRation(S, S.player)) {
      sfx.craft();
      pushLog('💊 Você consumiu uma ração sintética.');
      syncHud();
    }
  };

  const triggerHealQuick = () => {
    const S = engineRef.current.S;
    if (!S || S.over || S.action || S.menuOpen) return;
    if (useNanomed(S, S.player)) {
      sfx.craft();
      pushLog('💉 Injetor Nanomed aplicado: +35 Integridade, +18 Neural.');
      syncHud();
    }
  };

  const openCampMenu = () => {
    const eng = engineRef.current;
    const S = eng.S;
    if (!S || S.action || S.over || !S.met) return;
    sfx.click();
    S.menuOpen = true;
    eng.J = { x: 0, y: 0 };
    if (stickRef.current) {
      stickRef.current.style.transform = 'translate(-50%, -50%)';
    }
    setMenuOpen(true);
    syncHud();
  };

  const closeCampMenu = () => {
    if (engineRef.current.S) {
      engineRef.current.S.menuOpen = false;
    }
    setMenuOpen(false);
  };

  const handleCampAction = (
    act: 'build' | 'fire' | 'refuel' | 'workbench' | 'condenser' | 'craft' | 'rest',
    idx = 0
  ) => {
    const eng = engineRef.current;
    const S = eng.S;
    const sc = eng.sc;
    const mats = eng.mats;
    if (!S || !sc || !mats) return;

    closeCampMenu();

    if (act === 'build') {
      const stg = SHELTER_STAGES[idx];
      if (!stg || !hasItems(S, stg.req)) return;
      deductItems(S, stg.req);
      const help = partnerCanHelp(S);
      const hm = helpMultiplier(S);
      startAction({
        type: 'build',
        ref: idx,
        dur: stg.time / hm,
        help,
        label: `Construindo: ${stg.name}`,
      });
    } else if (act === 'fire') {
      if (!hasItems(S, { scrap: 3, battery: 2 })) return;
      deductItems(S, { scrap: 3, battery: 2 });
      S.fire = true;
      S.fuel = S.tools.coremod ? 20 : 14;
      const rv = createReactorVisual(S.biome, mats);
      sc.add(rv.group);
      sc.add(rv.light);
      S.fireGroup = rv.group;
      S.fireCore = rv.core;
      eng.fireLight = rv.light;
      S.trust = clamp(S.trust + 8, 0, 100);
      sfx.reactor();
      pushLog(
        `♨️ Reator portátil ativado.${S.tools.coremod ? ' O módulo térmico estendeu a autonomia.' : ''}`
      );
      syncHud();
    } else if (act === 'refuel') {
      if (S.inv.scrap < 1) return;
      S.inv.scrap--;
      S.fuel += 4;
      sfx.click();
      pushLog('🔩 Reator alimentado (+4h de carga).');
      syncHud();
    } else if (act === 'workbench') {
      if (!hasItems(S, { scrap: 4, battery: 2 })) return;
      deductItems(S, { scrap: 4, battery: 2 });
      S.workbench = true;
      const fm = createFabricatorVisual(S.biome, mats);
      sc.add(fm);
      S.workbenchMesh = fm;
      sfx.craft();
      pushLog('🖥️ Fabricador molecular online. Novos módulos liberados.');
      syncHud();
    } else if (act === 'condenser') {
      if (!hasItems(S, { scrap: 3, cable: 2, panel: 1 })) return;
      deductItems(S, { scrap: 3, cable: 2, panel: 1 });
      S.condenser = true;
      const cm = createCondenserVisual(S.biome, mats);
      sc.add(cm);
      S.condenserMesh = cm;
      sfx.craft();
      pushLog('💧 Condensador atmosférico instalado! Água pura disponível na base.');
      syncHud();
    } else if (act === 'craft') {
      const r = RECIPES[idx];
      if (!r || !hasItems(S, r.req)) return;
      deductItems(S, r.req);
      const help = partnerCanHelp(S);
      const hm = helpMultiplier(S);
      startAction({
        type: 'craft',
        ref: idx,
        dur: r.time / hm,
        help,
        label: `Fabricando: ${r.name}`,
      });
    } else if (act === 'rest') {
      startAction({ type: 'rest', dur: 2.5, label: 'Repousando no módulo...' });
    }
  };

  // Main WebGL Game Lifecycle
  useEffect(() => {
    if (phase !== 'playing' || !drawnBiome || !mountRef.current) return;

    const eng = engineRef.current;
    const container = mountRef.current;
    container.innerHTML = '';

    const R = new THREE.WebGLRenderer({ antialias: true });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    R.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(R.domElement);

    const sc = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      420
    );

    const hemi = new THREE.HemisphereLight(0x88d4ff, 0x101827, 0.8);
    sc.add(hemi);
    const sun = new THREE.DirectionalLight(0xdbeafe, 1.0);
    sun.position.set(30, 50, 20);
    sc.add(sun);

    const mats = createMaterials();
    buildTerrain(sc, drawnBiome, mats);
    buildMegacitySkyline(sc, drawnBiome, mats);
    const resList = buildResources(sc, drawnBiome, mats);
    buildCamp(sc, drawnBiome, mats);
    const clues = buildClues(sc, drawnBiome, mats);
    const drones = buildDrones(sc, drawnBiome, mats);
    const rainPts = createAcidRain();
    sc.add(rainPts);

    const scanWave = createScannerWave();
    sc.add(scanWave);

    const g0 = createExoSurvivor(0x0f766e, 0x00f0ff, 0xcbd5e1);
    const g1 = createExoSurvivor(0xb45309, 0xffb830, 0x94a3b8);
    g0.position.set(-10, terrainHeight(-10, 22, drawnBiome), 22);
    g1.position.set(-22, terrainHeight(-22, 10, drawnBiome), 10);
    sc.add(g0);
    sc.add(g1);

    const visorLight = new THREE.PointLight(0x00f0ff, 0, 15);
    sc.add(visorLight);

    const S: GameState = {
      day: 1,
      hour: 16,
      weather: drawnWeather,
      biome: drawnBiome,
      trust: 60,
      met: false,
      partnerMode: 'follow',
      over: false,
      win: false,
      cluesFound: 0,
      scanCd: 10,
      playerScanCd: 0,
      playerScanReveal: 0,
      scanWaveT: 0,
      hazardWarnCd: 0,
      weatherCd: rnd(4, 8),
      menuOpen: false,
      sprintToggle: false,
      inv: {
        scrap: 0,
        cable: 0,
        battery: 0,
        panel: 0,
        coolant: 0,
        ration: 0,
        conduit: 0,
        sealant: 0,
        nanomed: 0,
      },
      tools: { cutter: false, shield: false, coremod: false, visor: false, thruster: false },
      buildStage: 0,
      workbench: false,
      condenser: false,
      shelterGroup: null,
      fireGroup: null,
      fireCore: null,
      workbenchMesh: null,
      condenserMesh: null,
      shelter: false,
      fire: false,
      fuel: 0,
      action: null,
      near: null,
      exit: null,
      player: {
        g: g0,
        attrs: { ...alloc[0] },
        name: 'A',
        needs: { hyd: 85, nut: 80, ene: 90, tem: 24, san: 85, hp: 100 },
        rest: false,
        moving: false,
        sprinting: false,
        gcd: 0,
        actCd: 0,
        comCd: 8,
        walkPhase: 0,
      },
      partner: {
        g: g1,
        attrs: { ...alloc[1] },
        name: 'B',
        needs: { hyd: 85, nut: 80, ene: 90, tem: 24, san: 85, hp: 100 },
        rest: false,
        moving: false,
        sprinting: false,
        gcd: 0,
        actCd: 6,
        comCd: 12,
        walkPhase: 0,
      },
      resList,
      clues,
      drones,
      visorLight,
      scanWave,
    };

    eng.S = S;
    eng.sc = sc;
    eng.cam = cam;
    eng.R = R;
    eng.sun = sun;
    eng.hemi = hemi;
    eng.fireLight = null;
    eng.rainPts = rainPts;
    eng.mats = mats;
    eng.yaw = 0;
    eng.keys = {};
    eng.J = { x: 0, y: 0 };

    setLogs([]);
    setMenuOpen(false);
    setEndResult(null);
    pushLog(`Desembarque em ${S.biome.name}. Localize sua parceira B.`);
    syncHud();

    const endGame = (win: boolean, msg: string) => {
      if (S.over) return;
      S.over = true;
      S.win = win;
      if (win) sfx.win();
      else sfx.lose();
      setMenuOpen(false);
      setEndResult({
        win,
        msg,
        day: S.day,
        clues: S.cluesFound,
        stage: S.buildStage,
        trust: Math.round(S.trust),
      });
      setPhase('end');
    };

    const finishAction = () => {
      const a = S.action;
      if (!a) return;
      S.action = null;
      const p = S.player;

      if (a.type === 'gather') {
        const r = a.ref as ResNode;
        if (r && r.uses > 0) {
          let y = 1 + Math.floor(p.attrs.pra / 3);
          if (S.tools.cutter && r.type === 'scrap') y += 1;
          S.inv[r.type] = (S.inv[r.type] || 0) + y;
          r.uses--;
          p.needs.ene = clamp(p.needs.ene - 5, 0, 100);
          if (r.uses <= 0) sc.remove(r.g);
          sfx.gather();
          pushLog(`+${y} ${RES_NAMES[r.type]}`);
        }
      } else if (a.type === 'drink') {
        p.needs.hyd = clamp(p.needs.hyd + 30, 0, 100);
        p.needs.ene = clamp(p.needs.ene - 1, 0, 100);
        sfx.craft();
        pushLog('💧 Hidratação restaurada.');
      } else if (a.type === 'eat') {
        if (eatRation(S, p)) {
          sfx.craft();
          pushLog('💊 Ração sintética consumida.');
        }
      } else if (a.type === 'clue') {
        const c = a.ref as ClueNode;
        if (c && !c.found) {
          c.found = true;
          sc.remove(c.mesh);
          S.cluesFound++;
          p.needs.san = clamp(p.needs.san + 5, 0, 100);
          sfx.clue();
          pushLog(`🔎 ${c.txt}`);
          if (S.day >= 2 && S.cluesFound >= 2) {
            spawnRescueExit(S, sc);
          }
        }
      } else if (a.type === 'rest') {
        p.needs.ene = clamp(p.needs.ene + 28, 0, 100);
        p.needs.san = clamp(p.needs.san + 8, 0, 100);
        if (S.fire || S.shelter) p.needs.hp = clamp(p.needs.hp + 10, 0, 100);
        sfx.craft();
        pushLog('🛌 Você repousou no módulo de base.');
      } else if (a.type === 'build') {
        const stageIdx = a.ref as number;
        S.buildStage = stageIdx + 1;
        S.trust = clamp(S.trust + 12, 0, 100);
        sfx.craft();
        if (a.help) {
          S.partner.needs.ene = clamp(S.partner.needs.ene - 12, 0, 100);
          pushLog(`🤝 Etapa concluída em dupla: ${SHELTER_STAGES[stageIdx].name}.`);
        } else {
          pushLog(`🏗️ Etapa concluída: ${SHELTER_STAGES[stageIdx].name}.`);
        }
        if (S.buildStage >= SHELTER_STAGES.length) {
          S.shelter = true;
          pushLog('🛡️ Módulo de abrigo completo! Blindagem contra chuva ácida e frio.');
        }
        if (S.shelterGroup) {
          sc.remove(S.shelterGroup);
          S.shelterGroup = null;
        }
        const sg = createShelterGroup(S.buildStage, S.biome, mats);
        if (sg) {
          sc.add(sg);
          S.shelterGroup = sg;
        }
      } else if (a.type === 'craft') {
        const r = RECIPES[a.ref as number];
        if (TOOL_IDS[r.id]) {
          S.tools[r.id] = true;
        } else {
          S.inv[r.id as InvKey] = (S.inv[r.id as InvKey] || 0) + 1;
        }
        if (a.help) {
          S.partner.needs.ene = clamp(S.partner.needs.ene - 8, 0, 100);
          S.trust = clamp(S.trust + 4, 0, 100);
        }
        sfx.craft();
        pushLog(`⚙️ Fabricado: ${r.icon} ${r.name}.`);
      }

      syncHud();
    };

    const effectivePerception = (c: Survivor) => {
      const pen = S.biome.perPenalty || 0;
      const sanFactor = c.needs.san < 35 ? -1 : 0;
      return clamp(c.attrs.per - pen + sanFactor, 1, 7);
    };

    const computeNear = () => {
      const p = S.player.g.position;
      const effPer = effectivePerception(S.player);
      let best: NearTarget | null = null;
      let bd = 1e9;

      const consider = (
        kind: NearTarget['kind'],
        ref: any,
        x: number,
        z: number,
        rad: number,
        label: string
      ) => {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < rad && d < bd) {
          bd = d;
          best = { kind, ref, label };
        }
      };

      for (const r of S.resList) {
        if (r.uses <= 0) continue;
        const rad = r.r * (1 + (effPer - 3) * 0.1);
        consider('res', r, r.x, r.z, rad, `Coletar ${RES_NAMES[r.type]}`);
      }
      for (const c of S.clues) {
        if (c.found) continue;
        const rad = 3.2 * (1 + (effPer - 3) * 0.12);
        consider('clue', c, c.x, c.z, rad, 'Decodificar sinal');
      }
      if (S.condenser) {
        consider('condenser', null, CAMP_POS.x - 3.4, CAMP_POS.z, 2.5, 'Coletar água do condensador');
      }
      const dw = Math.abs(p.z);
      if (dw < 4.8) consider('water', null, p.x, 0, dw + 0.2, 'Filtrar água do canal');
      consider('camp', null, CAMP_POS.x, CAMP_POS.z, 4.0, 'Acessar módulo de base');
      if (S.met) {
        consider(
          'partner',
          null,
          S.partner.g.position.x,
          S.partner.g.position.z,
          3.0,
          'Comunicar com B'
        );
      }
      if (!best && S.inv.ration > 0 && S.player.needs.nut < 85) {
        best = { kind: 'eat', ref: null, label: 'Consumir ração sintética' };
      }
      S.near = best;
    };

    const animateLimbs = (c: Survivor, dt: number) => {
      const leftArm = c.g.getObjectByName('leftArm');
      const rightArm = c.g.getObjectByName('rightArm');
      const leftLeg = c.g.getObjectByName('leftLeg');
      const rightLeg = c.g.getObjectByName('rightLeg');
      if (c.moving) {
        c.walkPhase += dt * (c.sprinting ? 14 : 9);
        const sw = Math.sin(c.walkPhase) * (c.sprinting ? 0.65 : 0.45);
        if (leftArm) leftArm.rotation.x = sw;
        if (rightArm) rightArm.rotation.x = -sw;
        if (leftLeg) leftLeg.rotation.x = -sw;
        if (rightLeg) rightLeg.rotation.x = sw;
      } else {
        c.walkPhase = 0;
        if (leftArm) leftArm.rotation.x = lerp(leftArm.rotation.x, 0, 0.2);
        if (rightArm) rightArm.rotation.x = lerp(rightArm.rotation.x, 0, 0.2);
        if (leftLeg) leftLeg.rotation.x = lerp(leftLeg.rotation.x, 0, 0.2);
        if (rightLeg) rightLeg.rotation.x = lerp(rightLeg.rotation.x, 0, 0.2);
      }
    };

    const updateDrones = (dt: number) => {
      const pp = S.player.g.position;
      for (const dr of S.drones) {
        dr.phase += dr.speed * dt;
        const nx = dr.cx + Math.cos(dr.phase) * dr.rx;
        const nz = dr.cz + Math.sin(dr.phase) * dr.rz;
        const dx = nx - dr.g.position.x;
        const dz = nz - dr.g.position.z;
        const ny = terrainHeight(nx, nz, S.biome);
        dr.g.position.set(nx, ny, nz);
        dr.g.rotation.y = Math.atan2(dx, dz);

        if (dr.alertCd > 0) dr.alertCd -= dt;

        const distP = Math.hypot(pp.x - nx, pp.z - nz);
        const ringMat = dr.ring.material as THREE.MeshBasicMaterial;
        const eyeMat = dr.eye.material as THREE.MeshBasicMaterial;

        if (distP < dr.scanRadius) {
          ringMat.opacity = 0.85;
          eyeMat.color.setHex(0xffffff);
          if (dr.alertCd <= 0) {
            dr.alertCd = 3.2;
            const hpDmg = S.tools.shield ? 6 : 13;
            const eneDmg = S.tools.shield ? 5 : 10;
            S.player.needs.hp = clamp(S.player.needs.hp - hpDmg, 0, 100);
            S.player.needs.ene = clamp(S.player.needs.ene - eneDmg, 0, 100);
            sfx.alert();
            pushLog(
              `🚨 Drone sentinela disparou pulso EMP!${
                S.tools.shield ? ' Escudo cinético absorveu parte do choque.' : ''
              }`
            );
          }
        } else {
          ringMat.opacity = 0.35 + Math.sin(dr.phase * 4) * 0.1;
          eyeMat.color.setHex(0xff3d5a);
        }
      }
    };

    const updatePartner = (dt: number) => {
      const pt = S.partner;
      const pp = S.player.g.position;
      const p = pt.g.position;
      if (!S.met) return;

      const debilitated = pt.needs.ene < 20 || pt.needs.hp < 25;
      if (debilitated) {
        pt.rest = true;
        pt.moving = false;
      } else if (S.partnerMode === 'guard') {
        // Guarding camp allows faster rest threshold
        pt.rest = Math.hypot(p.x - CAMP_POS.x, p.z - CAMP_POS.z) < 4.5 && pt.needs.ene < 85;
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
      for (const dr of S.drones) {
        const dd = Math.hypot(p.x - dr.g.position.x, p.z - dr.g.position.z);
        if (dd < dr.scanRadius + 2.5) {
          avoidX += ((p.x - dr.g.position.x) / (dd || 1)) * (dr.scanRadius + 2.5 - dd);
          avoidZ += ((p.z - dr.g.position.z) / (dd || 1)) * (dr.scanRadius + 2.5 - dd);
        }
      }

      // Determine target destination based on tactical directive
      let anchorX = pp.x;
      let anchorZ = pp.z;
      let stopDist = 5.2;

      if (S.partnerMode === 'guard') {
        anchorX = CAMP_POS.x + 1.5;
        anchorZ = CAMP_POS.z - 1.5;
        stopDist = 2.2;
      } else if (S.partnerMode === 'gather' && !debilitated && pt.needs.ene > 35) {
        let bestRes: ResNode | null = null;
        let bestD = 15;
        for (const r of S.resList) {
          if (r.uses <= 0) continue;
          const dr = Math.hypot(r.x - pp.x, r.z - pp.z);
          if (dr < bestD) {
            bestD = dr;
            bestRes = r;
          }
        }
        if (bestRes) {
          anchorX = bestRes.x;
          anchorZ = bestRes.z;
          stopDist = 2.0;
        }
      }

      const dAnchor = Math.hypot(anchorX - p.x, anchorZ - p.z);
      const shouldMove =
        (!pt.rest || S.partnerMode === 'guard') &&
        (dAnchor > stopDist || Math.hypot(avoidX, avoidZ) > 0.2);

      if (shouldMove) {
        let tx = anchorX - p.x;
        let tz = anchorZ - p.z;
        if (dAnchor <= stopDist) {
          tx = 0;
          tz = 0;
        }
        tx += avoidX * 2.5;
        tz += avoidZ * 2.5;
        const dd = Math.hypot(tx, tz) || 1;
        const sp = S.partnerMode === 'gather' ? 3.8 : 3.5;
        p.x = clamp(p.x + (tx / dd) * sp * dt, -95, 95);
        p.z = clamp(p.z + (tz / dd) * sp * dt, -95, 95);
        pt.g.rotation.y = Math.atan2(-tx, -tz);
        pt.moving = true;
      } else {
        pt.moving = false;
      }

      animateLimbs(pt, dt);

      const dPlayer = Math.hypot(pp.x - p.x, pp.z - p.z);
      const canScavenge =
        !debilitated &&
        !pt.rest &&
        pt.needs.ene > 35 &&
        S.partnerMode !== 'guard' &&
        (S.partnerMode === 'gather' ? dPlayer <= 18 : dPlayer <= 6.8);

      if (canScavenge) {
        pt.gcd -= dt;
        if (pt.gcd <= 0) {
          pt.gcd = S.partnerMode === 'gather' ? 6.5 : 9;
          let near: ResNode | null = null;
          let bd = 3.5;
          for (const r of S.resList) {
            if (r.uses <= 0) continue;
            const dd = Math.hypot(p.x - r.x, p.z - r.z);
            if (dd < bd) {
              bd = dd;
              near = r;
            }
          }
          if (near) {
            const y = 1 + Math.floor(pt.attrs.pra / 4);
            S.inv[near.type] = (S.inv[near.type] || 0) + y;
            near.uses--;
            if (near.uses <= 0) sc.remove(near.g);
            pt.needs.ene = clamp(pt.needs.ene - 3, 0, 100);
            pushLog(`B recuperou ${y} ${RES_NAMES[near.type]}.`);
          }
        }
      }

      pt.actCd -= dt;
      if (pt.actCd <= 0) {
        pt.actCd = 5;
        const nearCondenser =
          S.condenser && Math.hypot(p.x - (CAMP_POS.x - 3.4), p.z - CAMP_POS.z) < 4.5;
        if (pt.needs.hyd < 48 && (Math.abs(p.z) < 4.8 || nearCondenser)) {
          pt.needs.hyd = clamp(pt.needs.hyd + 25, 0, 100);
          pushLog(nearCondenser ? 'B coletou água do condensador.' : 'B filtrou água do canal.');
        } else if (pt.needs.nut < 48 && S.inv.ration > 0) {
          eatRation(S, pt);
          pushLog('B consumiu uma ração sintética.');
        } else if (pt.needs.hp < 40 && S.inv.nanomed > 0) {
          useNanomed(S, pt);
          pushLog('B aplicou um injetor nanomed.');
        }
      }

      S.scanCd -= dt;
      if (S.scanCd <= 0) {
        S.scanCd = clamp(16 - pt.attrs.per * 1.5, 7, 15);
        const unfound = S.clues.find((c) => !c.found);
        if (unfound && S.day >= 2) {
          const dirZ = unfound.z < p.z ? 'norte' : 'sul';
          const dirX = unfound.x > p.x ? 'leste' : 'oeste';
          pushLog(`🧭 B: meu scanner captou frequência residual ao ${dirZ}-${dirX}.`);
        } else if (!S.shelter && S.hour >= 17) {
          pushLog('⚠️ B: O blecaute térmico está próximo e o abrigo não está pronto.');
        }
      }

      pt.comCd -= dt;
      if (pt.comCd <= 0) {
        pt.comCd = rnd(24, 38);
        partnerComment(S);
        if (pt.needs.hyd < 25 || pt.needs.nut < 25 || pt.needs.ene < 20 || pt.needs.hp < 25) {
          S.trust = clamp(S.trust - 1, 0, 100);
        }
      }

      p.y = terrainHeight(p.x, p.z, S.biome);
    };

    const ambientTemp = (dayF: number) => {
      let t = 14 + dayF * 11;
      if (S.weather === 'rain') t -= 6;
      if (S.biome.id === 'torre') t -= 2;
      return t;
    };

    const warmthAt = (pos: THREE.Vector3) => {
      let w = 0;
      const distCamp = Math.hypot(pos.x - CAMP_POS.x, pos.z - CAMP_POS.z);
      if (S.fire && distCamp < 5.5) w += 13;
      if (S.shelter && distCamp < 5.5) w += 6;
      return w;
    };

    const updateNeeds = (c: Survivor, dtH: number, isPlayer: boolean, dayF: number) => {
      const n = c.needs;
      const resM = 1 - (c.attrs.res - 3) * 0.05;
      const focM = 1 - (c.attrs.foc - 3) * 0.07;

      n.hyd = clamp(n.hyd - 3.2 * resM * dtH, 0, 100);
      n.nut = clamp(n.nut - 2.6 * dtH, 0, 100);

      let eneRate = c.rest ? -15 : 4.0;
      if (c.moving) eneRate += 1.6;
      if (c.sprinting) eneRate += isPlayer && S.tools.thruster ? 5.2 : 9.5;
      if (S.weather === 'rain' && !S.shelter) eneRate += 1.0;
      n.ene = clamp(n.ene - eneRate * dtH, 0, 100);

      const target = ambientTemp(dayF) + warmthAt(c.g.position);
      n.tem = lerp(n.tem, target, clamp(dtH * 2, 0, 1));

      const other = isPlayer ? S.partner : S.player;
      const nearOther =
        Math.hypot(c.g.position.x - other.g.position.x, c.g.position.z - other.g.position.z) < 5;

      let sanRate = 0;
      if (S.hour >= 19 || S.hour < 6) sanRate += 2.1;
      if (S.weather === 'rain') sanRate += 1.3;
      if (warmthAt(c.g.position) > 0) sanRate -= 2.6;
      if (nearOther) sanRate -= 1.6;
      if (S.tools.visor && (S.hour >= 19 || S.hour < 6)) sanRate -= 1.2;
      n.san = clamp(n.san - sanRate * focM * dtH, 0, 100);

      if (isPlayer && S.hazardWarnCd <= 0) {
        for (const hz of HAZARDS) {
          if (Math.hypot(c.g.position.x - hz.x, c.g.position.z - hz.z) < hz.r) {
            const dmg = S.tools.shield ? 4 : 8;
            n.hp = clamp(n.hp - dmg, 0, 100);
            n.ene = clamp(n.ene - 6, 0, 100);
            S.hazardWarnCd = 4;
            sfx.alert();
            pushLog(
              `⚠️ ${hz.label}!${S.tools.shield ? ' Escudo cinético absorveu parte do impacto.' : ''}`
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
      if (c.rest && warmthAt(c.g.position) > 0 && n.hyd > 20 && n.nut > 20) hpRate -= 4.5;

      if (hpRate > 0) n.hp = clamp(n.hp - hpRate * dtH, 0, 100);
      else if (hpRate < 0) n.hp = clamp(n.hp - hpRate * dtH, 0, 100);
      else n.hp = clamp(n.hp + 0.35 * dtH, 0, 100);

      if (n.hp <= 0 && !S.over) {
        endGame(
          false,
          isPlayer
            ? 'Seu traje entrou em colapso nas ruínas do Setor Zero.'
            : 'Os sinais vitais de sua parceira B se extinguiram.'
        );
      }
    };

    const updateSky = (dayF: number) => {
      const sky = new THREE.Color().lerpColors(
        new THREE.Color(0x050914),
        new THREE.Color(0x284366),
        dayF
      );
      if (S.weather === 'rain') sky.lerp(new THREE.Color(0x0f2428), 0.52);
      sc.background = sky;
      if (sc.fog instanceof THREE.Fog) sc.fog.color.copy(sky);
      sun.intensity = 0.14 + dayF * 0.92;
      hemi.intensity = 0.25 + dayF * 0.62;
      const ang = ((S.hour - 6) / 12) * Math.PI;
      sun.position.set(Math.cos(ang) * 40, Math.sin(ang) * 50 + 6, 20);
    };

    const updateRain = (dt: number, pp: THREE.Vector3) => {
      if (S.weather !== 'rain') {
        rainPts.visible = false;
        return;
      }
      rainPts.visible = true;
      const p = rainPts.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - dt * 20;
        if (y < 0) y = 26;
        p.setY(i, y);
      }
      p.needsUpdate = true;
      rainPts.position.set(pp.x, pp.y, pp.z);
    };

    const updateWeather = (dtH: number) => {
      S.weatherCd -= dtH;
      if (S.weatherCd > 0) return;
      S.weatherCd = rnd(6, 12);
      const next = Math.random() < S.biome.rain ? 'rain' : 'clear';
      if (next !== S.weather) {
        S.weather = next;
        pushLog(next === 'rain' ? '☢️ Chuva ácida começou a cair.' : '🌌 A precipitação ácida cessou.');
        syncHud();
      }
    };

    const onResize = () => {
      R.setSize(window.innerWidth, window.innerHeight);
      cam.aspect = window.innerWidth / window.innerHeight;
      cam.updateProjectionMatrix();
    };
    window.addEventListener('resize', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      eng.keys[e.code] = true;
      if (e.code === 'KeyE' || e.code === 'Space') triggerAct();
      if (e.code === 'KeyF') triggerEatQuick();
      if (e.code === 'KeyH') triggerHealQuick();
      if (e.code === 'KeyQ') triggerScanner();
      if (e.code === 'Digit1') setPartnerDirective('follow');
      if (e.code === 'Digit2') setPartnerDirective('gather');
      if (e.code === 'Digit3') setPartnerDirective('guard');
      if (e.code === 'KeyC' && !S.menuOpen && S.near?.kind === 'camp') openCampMenu();
      if (e.code === 'Escape' && S.menuOpen) closeCampMenu();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      eng.keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let dragX: number | null = null;
    const onPointerDown = (e: PointerEvent) => {
      if (e.target === R.domElement) {
        dragX = e.clientX;
        R.domElement.setPointerCapture(e.pointerId);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragX !== null) {
        eng.yaw -= (e.clientX - dragX) * 0.006;
        dragX = e.clientX;
      }
    };
    const onPointerUp = () => {
      dragX = null;
    };
    R.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let last = performance.now();
    let hudAcc = 0;

    const loop = (now: number) => {
      eng.rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (S.over || S.menuOpen) {
        R.render(sc, cam);
        return;
      }

      const dtH = dt * TIME_SCALE;
      S.hour += dtH;
      if (S.hour >= 24) {
        S.hour -= 24;
        S.day++;
      }
      if (S.hazardWarnCd > 0) S.hazardWarnCd -= dt;
      if (S.playerScanCd > 0) S.playerScanCd = Math.max(0, S.playerScanCd - dt);
      if (S.playerScanReveal > 0) S.playerScanReveal = Math.max(0, S.playerScanReveal - dt);

      const dayF = clamp(Math.sin(((S.hour - 6) / 12) * Math.PI), 0, 1);
      updateSky(dayF);

      const pp = S.player.g.position;
      const wantsSprint =
        Boolean(eng.keys.ShiftLeft || eng.keys.ShiftRight || S.sprintToggle) &&
        S.player.needs.ene > 12;

      if (!S.action) {
        let ix =
          eng.J.x +
          (eng.keys.KeyD || eng.keys.ArrowRight ? 1 : 0) -
          (eng.keys.KeyA || eng.keys.ArrowLeft ? 1 : 0);
        let iy =
          eng.J.y +
          (eng.keys.KeyS || eng.keys.ArrowDown ? 1 : 0) -
          (eng.keys.KeyW || eng.keys.ArrowUp ? 1 : 0);
        const m = Math.hypot(ix, iy);
        if (m > 0.08) {
          if (m > 1) {
            ix /= m;
            iy /= m;
          }
          const vx = -Math.sin(eng.yaw) * -iy + Math.cos(eng.yaw) * ix;
          const vz = -Math.cos(eng.yaw) * -iy - Math.sin(eng.yaw) * ix;
          const baseSp = 4.2 * (S.tools.thruster ? 1.2 : 1.0);
          const sprintMult = wantsSprint ? 1.45 : 1.0;
          const sp = baseSp * sprintMult * (0.6 + (0.4 * S.player.needs.ene) / 100);
          pp.x += vx * sp * dt;
          pp.z += vz * sp * dt;
          S.player.g.rotation.y = Math.atan2(-vx, -vz);
          S.player.moving = true;
          S.player.sprinting = wantsSprint;
        } else {
          S.player.moving = false;
          S.player.sprinting = false;
        }
      } else {
        S.player.moving = false;
        S.player.sprinting = false;
      }

      pp.x = clamp(pp.x, -95, 95);
      pp.z = clamp(pp.z, -95, 95);
      pp.y = terrainHeight(pp.x, pp.z, S.biome);
      animateLimbs(S.player, dt);

      // Expanding holographic scanner wave
      if (S.scanWave && S.scanWaveT > 0) {
        S.scanWaveT += dt * 1.4;
        const scFactor = 1 + S.scanWaveT * 26;
        S.scanWave.scale.set(scFactor, scFactor, 1);
        const wMat = S.scanWave.material as THREE.MeshBasicMaterial;
        wMat.opacity = clamp(0.85 * (1 - S.scanWaveT), 0, 0.85);
        if (S.scanWaveT >= 1) {
          S.scanWaveT = 0;
          S.scanWave.visible = false;
        }
      }

      // Visor light at night
      if (S.visorLight) {
        S.visorLight.position.set(pp.x, pp.y + 1.8, pp.z);
        const isNight = S.hour >= 18.5 || S.hour < 6.2;
        S.visorLight.intensity = S.tools.visor && isNight ? 1.7 : 0;
      }

      // Clue rotation & scanner-revealed sky beams
      for (const c of S.clues) {
        if (!c.found) {
          c.mesh.rotation.y += dt * 1.6;
          const bMat = c.beam.material as THREE.MeshBasicMaterial;
          bMat.opacity = S.playerScanReveal > 0 ? 0.52 : 0.0;
        }
      }

      const cx = pp.x + Math.sin(eng.yaw) * 8;
      const cz = pp.z + Math.cos(eng.yaw) * 8;
      cam.position.set(cx, Math.max(pp.y + 4.5, terrainHeight(cx, cz, S.biome) + 2.5), cz);
      cam.lookAt(pp.x, pp.y + 1.3, pp.z);

      if (S.action) {
        S.action.t += dt;
        if (S.action.t >= S.action.dur) {
          finishAction();
        }
      }

      updateDrones(dt);
      updatePartner(dt);
      updateNeeds(S.player, dtH, true, dayF);
      updateNeeds(S.partner, dtH, false, dayF);
      updateWeather(dtH);

      if (S.fire) {
        S.fuel -= dtH;
        if (eng.fireLight) eng.fireLight.intensity = 1.7 + Math.sin(now * 0.01) * 0.3;
        if (S.fireCore) {
          S.fireCore.rotation.y += dt * 2.2;
          const scPulse = 1 + Math.sin(now * 0.014) * 0.1;
          S.fireCore.scale.set(scPulse, scPulse, scPulse);
        }
        if (S.fuel <= 0) {
          S.fire = false;
          if (eng.fireLight) {
            sc.remove(eng.fireLight);
            eng.fireLight = null;
          }
          if (S.fireGroup) {
            sc.remove(S.fireGroup);
            S.fireGroup = null;
            S.fireCore = null;
          }
          pushLog('⚠️ O reator portátil esgotou o combustível.');
        }
      }

      if (!S.met && Math.hypot(pp.x - S.partner.g.position.x, pp.z - S.partner.g.position.z) < 4) {
        S.met = true;
        sfx.clue();
        pushLog('B: Você também recebeu o sinal de queda neste setor?');
        window.setTimeout(() => {
          pushLog('A: Sim. Precisamos montar um módulo de abrigo antes do blecaute.');
        }, 1400);
        S.trust = clamp(S.trust + 5, 0, 100);
        syncHud();
      }

      if (S.day >= 2 && S.cluesFound >= 2 && !S.exit) {
        spawnRescueExit(S, sc);
      }

      if (S.exit && Math.hypot(pp.x - S.exit.x, pp.z - S.exit.z) < 3.2) {
        endGame(
          true,
          'Vocês resistiram às ruínas do Setor Zero, escaparam dos drones e alcançaram a extração.'
        );
      }

      updateRain(dt, pp);
      computeNear();

      hudAcc += dt;
      if (hudAcc > 0.12) {
        hudAcc = 0;
        syncHud();
      }

      R.render(sc, cam);
    };

    eng.rafId = requestAnimationFrame(loop);

    return () => {
      if (eng.rafId !== null) cancelAnimationFrame(eng.rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      R.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      R.dispose();
      container.innerHTML = '';
      eng.S = null;
    };
  }, [phase, drawnBiome]);

  const updateJoystick = (e: React.PointerEvent<HTMLDivElement>) => {
    const jel = joyRef.current;
    const st = stickRef.current;
    if (!jel || !st) return;
    const r = jel.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2;
    const dy = e.clientY - r.top - r.height / 2;
    const Rr = r.width / 2;
    const d = Math.min(Math.hypot(dx, dy), Rr);
    const a = Math.atan2(dy, dx);
    engineRef.current.J = {
      x: (Math.cos(a) * d) / Rr,
      y: (Math.sin(a) * d) / Rr,
    };
    st.style.transform = `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px))`;
  };

  const resetJoystick = () => {
    engineRef.current.J = { x: 0, y: 0 };
    if (stickRef.current) {
      stickRef.current.style.transform = 'translate(-50%, -50%)';
    }
  };

  const radarDot = (dx: number, dz: number, yaw: number) => {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    const dist = Math.hypot(rx, rz);
    const maxR = 45;
    const scaled = Math.min(dist, maxR) / maxR;
    const ang = Math.atan2(rz, rx);
    return {
      x: Math.cos(ang) * scaled * 24,
      y: Math.sin(ang) * scaled * 24,
    };
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05080f] text-cyan-50">
      {/* 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Cyber Scanlines Overlay */}
      <div className="pointer-events-none absolute inset-0 cyber-scanlines z-[1]" />

      {/* === SCREEN 1: CHARACTER ALLOCATION === */}
      {phase === 'start' && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center p-4 overflow-y-auto bg-[radial-gradient(circle_at_50%_0%,#0f2942,#05080f_72%)]">
          <div className="mb-1 px-3 py-0.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 text-[10px] tracking-[0.25em] uppercase text-cyan-300">
            Protocolo de Sobrevivência Urbana · v0.4
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-[0.14em] text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-200 to-amber-300 text-center">
            OPERAÇÃO: SETOR ZERO
          </h1>
          <p className="text-xs sm:text-sm text-cyan-100/70 mb-5 text-center">
            Dois trajes. Drones hostis. Uma megacidade morta.
          </p>

          <div className="flex flex-wrap gap-3 justify-center w-full max-w-[680px]">
            {([0, 1] as const).map((i) => {
              const sum = alloc[i].res + alloc[i].per + alloc[i].pra + alloc[i].foc;
              const isOk = sum === 12;
              return (
                <div key={i} className="flex-1 basis-[280px] cyber-panel rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm sm:text-base font-bold text-white">
                      Sobrevivente {i === 0 ? 'A' : 'B'}
                    </h3>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                        i === 0
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {i === 0 ? 'Você controla' : 'Parceira I.A.'}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {ATTRS.map((attr) => (
                      <div key={attr.key} className="flex items-center gap-2">
                        <div className="flex-1">
                          <div className="text-xs sm:text-sm font-medium text-cyan-50">
                            {attr.label}
                          </div>
                          <div className="text-[10px] text-cyan-200/50 leading-tight">
                            {attr.hint}
                          </div>
                        </div>
                        <button
                          onClick={() => adjustAttr(i, attr.key, -1)}
                          className="w-7 h-7 rounded-lg border border-cyan-400/30 bg-slate-900/90 hover:bg-cyan-500/20 text-cyan-100 font-bold transition cursor-pointer"
                        >
                          −
                        </button>
                        <b className="w-5 text-center text-amber-300 text-sm">
                          {alloc[i][attr.key]}
                        </b>
                        <button
                          onClick={() => adjustAttr(i, attr.key, 1)}
                          className="w-7 h-7 rounded-lg border border-cyan-400/30 bg-slate-900/90 hover:bg-cyan-500/20 text-cyan-100 font-bold transition cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ))}
                  </div>

                  <div
                    className={`mt-3 pt-2 border-t border-cyan-400/15 text-xs ${
                      isOk ? 'text-emerald-400 font-semibold' : 'text-cyan-200/75'
                    }`}
                  >
                    {isOk
                      ? '✔ Configuração neural pronta (12/12)'
                      : `Pontos restantes: ${12 - sum}`}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              onClick={randomizeAlloc}
              className="px-4 py-3 rounded-xl border border-cyan-400/30 bg-slate-900/80 hover:bg-slate-800 text-xs font-semibold text-cyan-200 transition cursor-pointer"
            >
              🎲 Aleatorizar perfis
            </button>
            <button
              disabled={!allReady}
              onClick={handleDrawSector}
              className="px-7 py-3 rounded-xl bg-gradient-to-b from-cyan-400 to-sky-500 text-slate-950 font-extrabold text-sm sm:text-base shadow-[0_5px_0_#0369a1] active:translate-y-0.5 disabled:opacity-40 disabled:grayscale transition cursor-pointer"
            >
              Sortear setor urbano
            </button>
          </div>
        </div>
      )}

      {/* === SCREEN 2: SECTOR DRAW === */}
      {phase === 'draw' && drawnBiome && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center p-5 bg-[radial-gradient(circle_at_50%_0%,#0f2942,#05080f_72%)]">
          <div className="text-[11px] tracking-[0.25em] uppercase text-amber-300 mb-1">
            {drawnBiome.code}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-wider text-cyan-300 mb-4 text-center">
            SETOR SORTEADO
          </h1>

          <div className="cyber-panel rounded-2xl p-5 max-w-[460px] w-full text-center space-y-3">
            <h2 className="text-xl font-bold text-amber-300">{drawnBiome.name}</h2>
            <p className="text-xs sm:text-sm text-cyan-100/85 leading-relaxed">
              {drawnBiome.desc}
            </p>
            <div className="rounded-xl bg-slate-950/60 border border-cyan-400/20 p-3 text-xs text-cyan-100/80 space-y-1">
              <div>
                Atmosfera inicial:{' '}
                <b className={drawnWeather === 'rain' ? 'text-emerald-300' : 'text-cyan-300'}>
                  {drawnWeather === 'rain' ? '☢️ Chuva ácida' : '🌌 Céu limpo'}
                </b>
              </div>
              <div>Chegada às 16h · Drones sentinelas patrulham a zona norte.</div>
            </div>
            <div className="text-[11px] text-cyan-300/75 pt-1 leading-relaxed">
              <b>WASD / Joystick</b> mover · <b>Shift</b> sprint · <b>Q</b> scanner tático ·{' '}
              <b>E / A</b> interagir · <b>1/2/3</b> ordens para B
            </div>
          </div>

          <button
            onClick={() => {
              sfx.click();
              setPhase('playing');
            }}
            className="mt-5 px-8 py-3.5 rounded-xl bg-gradient-to-b from-cyan-400 to-sky-500 text-slate-950 font-extrabold text-base shadow-[0_5px_0_#0369a1] active:translate-y-0.5 transition cursor-pointer"
          >
            Desembarcar no setor
          </button>
        </div>
      )}

      {/* === HUD (PLAYING) === */}
      {phase === 'playing' && hud && (
        <div className="fixed inset-0 z-10 pointer-events-none">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-2 p-2 sm:p-3">
            <div className="flex-1 cyber-panel rounded-xl px-3 py-2 text-xs leading-snug">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-cyan-300 font-semibold">
                <span>DIA {hud.day}</span>
                <span>·</span>
                <span>{String(Math.floor(hud.hour)).padStart(2, '0')}h</span>
                <span>·</span>
                <span>{hud.weather === 'rain' ? '☢️ Chuva ácida' : '🌌 Limpo'}</span>
                {hud.met && (
                  <>
                    <span>·</span>
                    <span className="text-amber-300">Sintonia {hud.trust}%</span>
                  </>
                )}
              </div>
              <div className="text-white font-medium mt-0.5">{hud.objective}</div>
              {(hud.tools.cutter ||
                hud.tools.shield ||
                hud.tools.coremod ||
                hud.tools.visor ||
                hud.tools.thruster) && (
                <div className="flex flex-wrap gap-1 mt-1 text-[10px] text-cyan-200">
                  {hud.tools.cutter && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/30">
                      ⚡ Cortador
                    </span>
                  )}
                  {hud.tools.shield && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/30">
                      🔰 Escudo
                    </span>
                  )}
                  {hud.tools.coremod && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/30">
                      ♨️ Módulo
                    </span>
                  )}
                  {hud.tools.visor && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/30">
                      🔦 Visor
                    </span>
                  )}
                  {hud.tools.thruster && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30">
                      🚀 Propulsor
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-start gap-1.5">
              <div className="cyber-panel rounded-xl px-2.5 py-2 text-[11px] leading-relaxed whitespace-nowrap text-right font-mono">
                <div>
                  🔩{hud.inv.scrap} 🔌{hud.inv.cable} 🔋{hud.inv.battery}
                </div>
                <div>
                  🛡️{hud.inv.panel} 🧪{hud.inv.coolant} 💊{hud.inv.ration}
                  {hud.inv.nanomed > 0 ? ` 💉${hud.inv.nanomed}` : ''}
                </div>
              </div>
              <button
                onPointerDown={(e) => {
                  e.preventDefault();
                  toggleMute();
                }}
                title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
                className="pointer-events-auto cyber-panel rounded-xl px-2.5 py-2 text-sm cursor-pointer hover:bg-cyan-500/20 transition"
              >
                {muted ? '🔇' : '🔊'}
              </button>
            </div>
          </div>

          {/* Left & Right Bio-Monitors */}
          {(['A', 'B'] as const).map((who) => {
            const needs = who === 'A' ? hud.playerNeeds : hud.partnerNeeds;
            const isLeft = who === 'A';
            return (
              <div
                key={who}
                className={`fixed top-[88px] sm:top-[82px] ${
                  isLeft ? 'left-2 sm:left-3' : 'right-2 sm:right-3'
                } w-[132px] sm:w-[152px] flex flex-col gap-1`}
              >
                <div
                  className={`text-[10px] font-bold tracking-wider uppercase px-1.5 ${
                    isLeft ? 'text-cyan-300' : 'text-amber-300 text-right'
                  }`}
                >
                  {isLeft ? 'Traje A (Você)' : 'Traje B (I.A.)'}
                </div>
                {NEED_BARS.map((bar) => {
                  let val = needs[bar.key];
                  if (bar.key === 'tem') val = clamp(((val - 5) / 30) * 100, 0, 100);
                  const colorClass =
                    val < 20
                      ? 'bg-rose-500'
                      : val < 45
                      ? 'bg-amber-400'
                      : isLeft
                      ? 'bg-cyan-400'
                      : 'bg-emerald-400';
                  return (
                    <div
                      key={bar.key}
                      className="flex items-center gap-1.5 bg-slate-950/75 border border-cyan-400/15 rounded-md px-1.5 py-0.5"
                    >
                      <span className="text-[10px] w-3.5 text-center">{bar.icon}</span>
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${colorClass}`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* Partner Tactical Directives (Right under Partner B bars) */}
          {hud.met && (
            <div className="pointer-events-auto fixed top-[224px] right-2 sm:right-3 flex gap-1">
              {(
                [
                  { id: 'follow', label: '🤝', title: 'Seguir & Auxiliar (1)' },
                  { id: 'gather', label: '📦', title: 'Coletar Área (2)' },
                  { id: 'guard', label: '🛡️', title: 'Manter Base (3)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  title={m.title}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setPartnerDirective(m.id);
                  }}
                  className={`px-2 py-1 rounded-lg text-xs border transition cursor-pointer ${
                    hud.partnerMode === m.id
                      ? 'bg-amber-400/25 border-amber-300 text-amber-200 shadow-[0_0_10px_rgba(255,184,48,0.25)]'
                      : 'bg-slate-950/80 border-cyan-400/20 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {/* Mini Tactical Radar */}
          <div className="fixed top-[224px] left-2 sm:left-3 w-16 h-16 rounded-full cyber-panel flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_#fff]" />
            {/* Base dot */}
            {(() => {
              const d = radarDot(hud.radar.campDx, hud.radar.campDz, hud.radar.yaw);
              return (
                <div
                  className="absolute w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_6px_#00f0ff]"
                  style={{ transform: `translate(${d.x}px, ${d.y}px)` }}
                />
              );
            })()}
            {/* Partner dot */}
            {(() => {
              const d = radarDot(hud.radar.partnerDx, hud.radar.partnerDz, hud.radar.yaw);
              return (
                <div
                  className="absolute w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_6px_#ffb830]"
                  style={{ transform: `translate(${d.x}px, ${d.y}px)` }}
                />
              );
            })()}
            {/* Drone dots */}
            {hud.radar.drones.map((dr, idx) => {
              const d = radarDot(dr.dx, dr.dz, hud.radar.yaw);
              return (
                <div
                  key={`dr-${idx}`}
                  className="absolute w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_6px_#ff3d5a]"
                  style={{ transform: `translate(${d.x}px, ${d.y}px)` }}
                />
              );
            })}
            {/* Scanned Clues */}
            {hud.radar.clues.map((cl, idx) => {
              const d = radarDot(cl.dx, cl.dz, hud.radar.yaw);
              return (
                <div
                  key={`cl-${idx}`}
                  className="absolute w-2 h-2 rotate-45 bg-amber-300 animate-pulse shadow-[0_0_8px_#ffb830]"
                  style={{ transform: `translate(${d.x}px, ${d.y}px)` }}
                />
              );
            })}
            {/* Exit dot */}
            {hud.radar.exitDx !== null &&
              hud.radar.exitDz !== null &&
              (() => {
                const d = radarDot(hud.radar.exitDx, hud.radar.exitDz, hud.radar.yaw);
                return (
                  <div
                    className="absolute w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#10b981]"
                    style={{ transform: `translate(${d.x}px, ${d.y}px)` }}
                  />
                );
              })()}
            <span className="absolute -bottom-4 text-[9px] text-cyan-300/70 tracking-wider">
              RADAR
            </span>
          </div>

          {/* Contextual Prompt */}
          {hud.near && !hud.action && (
            <div className="fixed left-1/2 top-[43%] -translate-x-1/2 cyber-panel rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-cyan-200 border-cyan-400/50">
              Toque A / E: <span className="text-amber-300">{hud.near.label}</span>
            </div>
          )}

          {/* Action Progress */}
          {hud.action && (
            <div className="fixed left-1/2 bottom-[165px] -translate-x-1/2 flex flex-col items-center gap-1.5">
              <div className="bg-slate-950/90 border border-cyan-400/30 px-3 py-1 rounded-lg text-xs text-amber-300 font-medium text-center">
                {hud.action.label}
                {hud.action.help ? ' · B está ajudando!' : ''}
              </div>
              <div className="w-44 h-2.5 rounded-full bg-slate-950/90 border border-cyan-400/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-amber-300 transition-all duration-100"
                  style={{ width: `${hud.action.pct}%` }}
                />
              </div>
            </div>
          )}

          {/* Tactical Log Feed */}
          <div className="fixed left-1/2 bottom-[198px] -translate-x-1/2 w-[min(90vw,460px)] flex flex-col items-center gap-1.5">
            {logs.map((l) => (
              <div
                key={l.id}
                className={`bg-slate-950/85 border-l-2 border-cyan-400 px-3 py-1.5 rounded-lg text-xs text-cyan-50 shadow-lg transition-opacity duration-500 max-w-full ${
                  l.fading ? 'opacity-0' : 'opacity-100'
                }`}
              >
                {l.text}
              </div>
            ))}
          </div>

          {/* Virtual Joystick + Sprint Toggle (Left) */}
          <div
            ref={joyRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoystick(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) updateJoystick(e);
            }}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            className="pointer-events-auto fixed left-5 bottom-[calc(26px+env(safe-area-inset-bottom,0px))] w-[114px] h-[114px] rounded-full bg-cyan-400/10 border-2 border-cyan-400/50 touch-none"
          >
            <div
              ref={stickRef}
              className="absolute left-1/2 top-1/2 w-11 h-11 rounded-full bg-cyan-400/90 shadow-[0_0_16px_rgba(0,240,255,0.6)] -translate-x-1/2 -translate-y-1/2"
            />
          </div>

          {/* Sprint & Scanner Quick Buttons */}
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              toggleSprint();
            }}
            className={`pointer-events-auto fixed left-[146px] bottom-[calc(32px+env(safe-area-inset-bottom,0px))] px-3 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer ${
              hud.sprintActive || engineRef.current.S?.sprintToggle
                ? 'border-amber-300 bg-amber-500/25 text-amber-200'
                : 'border-cyan-400/40 bg-slate-950/85 text-cyan-100'
            }`}
          >
            ⚡ Sprint
          </button>

          <button
            onPointerDown={(e) => {
              e.preventDefault();
              triggerScanner();
            }}
            disabled={hud.scanCd > 0}
            className="pointer-events-auto fixed left-[146px] bottom-[calc(72px+env(safe-area-inset-bottom,0px))] px-3 py-1.5 rounded-full border border-cyan-400/60 bg-slate-950/90 text-xs font-bold text-cyan-200 disabled:opacity-45 cursor-pointer"
          >
            {hud.scanCd > 0 ? `📡 ${Math.ceil(hud.scanCd)}s` : '📡 Scanner (Q)'}
          </button>

          {/* Consumables & Primary Action Button (Right) */}
          {hud.inv.nanomed > 0 && (
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                triggerHealQuick();
              }}
              disabled={Boolean(hud.action || menuOpen)}
              className="pointer-events-auto fixed right-7 bottom-[calc(170px+env(safe-area-inset-bottom,0px))] px-3 py-1.5 rounded-full border border-emerald-400/60 bg-slate-950/90 text-xs font-bold text-emerald-200 disabled:opacity-30 cursor-pointer"
            >
              💉 Nanomed
            </button>
          )}

          <button
            onPointerDown={(e) => {
              e.preventDefault();
              triggerEatQuick();
            }}
            disabled={!(hud.inv.ration > 0 && !hud.action && !menuOpen)}
            className="pointer-events-auto fixed right-7 bottom-[calc(132px+env(safe-area-inset-bottom,0px))] px-3.5 py-1.5 rounded-full border border-cyan-400/60 bg-slate-950/90 text-xs font-bold text-cyan-100 disabled:opacity-30 disabled:grayscale cursor-pointer"
          >
            💊 Ração
          </button>

          <button
            onPointerDown={(e) => {
              e.preventDefault();
              triggerAct();
            }}
            className="pointer-events-auto fixed right-6 bottom-[calc(44px+env(safe-area-inset-bottom,0px))] w-[74px] h-[74px] rounded-full bg-gradient-to-b from-amber-500 to-orange-700 border-[3px] border-cyan-300 text-white font-black text-2xl shadow-[0_0_24px_rgba(255,184,48,0.45)] active:scale-95 transition cursor-pointer"
          >
            A
          </button>

          {/* Desktop Shortcut Hint */}
          <div className="hidden sm:block fixed bottom-2 left-1/2 -translate-x-1/2 text-[10px] text-cyan-200/50 tracking-wide">
            WASD Mover · Shift Sprint · Q Scanner · E/Espaço Ação · F Ração · H Nanomed · C Base · 1/2/3 Ordens B
          </div>
        </div>
      )}

      {/* === BASE MODULE MENU === */}
      {phase === 'playing' && menuOpen && hud && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="cyber-panel rounded-2xl w-full max-w-[480px] max-h-[88vh] overflow-y-auto p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base sm:text-lg font-extrabold text-amber-300">
                🛰️ Módulo de Base Segura
              </h3>
              <span className="text-[11px] font-mono text-cyan-300">
                🔩{hud.inv.scrap} 🔌{hud.inv.cable} 🔋{hud.inv.battery} 🛡️{hud.inv.panel} 🧪
                {hud.inv.coolant} 🪢{hud.inv.conduit} 💠{hud.inv.sealant}
              </span>
            </div>

            <h4 className="mt-3 mb-1.5 pb-1 border-b border-cyan-400/20 text-[11px] font-bold uppercase tracking-widest text-cyan-300">
              Estrutura & Energia
            </h4>
            <div className="space-y-1.5">
              {SHELTER_STAGES.map((stg, idx) => {
                const S = engineRef.current.S;
                if (idx < hud.buildStage) {
                  return (
                    <div
                      key={stg.name}
                      className="px-3 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
                    >
                      ✓ {stg.name}
                    </div>
                  );
                }
                if (idx === hud.buildStage && S) {
                  const ok = hasItems(S, stg.req);
                  return (
                    <button
                      key={stg.name}
                      disabled={!ok}
                      onClick={() => handleCampAction('build', idx)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs sm:text-sm transition ${
                        ok
                          ? 'bg-slate-900/90 border-cyan-400/40 hover:bg-cyan-500/15 cursor-pointer'
                          : 'bg-slate-900/50 border-slate-700/50 opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-white">{stg.name}</div>
                        <div className="text-[11px] text-cyan-200/70">{stg.desc}</div>
                      </div>
                      <div className="font-mono text-xs whitespace-nowrap">
                        {formatReq(stg.req)} {ok ? '' : '❌'}
                      </div>
                    </button>
                  );
                }
                return (
                  <div
                    key={stg.name}
                    className="px-3 py-2 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-400 opacity-50"
                  >
                    🔒 {stg.name}
                  </div>
                );
              })}

              {/* Plasma Reactor */}
              {!hud.fire ? (
                (() => {
                  const S = engineRef.current.S;
                  const ok = S ? hasItems(S, { scrap: 3, battery: 2 }) : false;
                  return (
                    <button
                      disabled={!ok}
                      onClick={() => handleCampAction('fire')}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs sm:text-sm transition ${
                        ok
                          ? 'bg-slate-900/90 border-cyan-400/40 hover:bg-cyan-500/15 cursor-pointer'
                          : 'bg-slate-900/50 border-slate-700/50 opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-white">♨️ Ativar reator portátil</div>
                        <div className="text-[11px] text-cyan-200/70">
                          Aquece o perímetro e estabiliza o traje à noite
                        </div>
                      </div>
                      <div className="font-mono text-xs whitespace-nowrap">
                        3🔩 2🔋 {ok ? '' : '❌'}
                      </div>
                    </button>
                  );
                })()
              ) : (
                <>
                  <div className="px-3 py-2 rounded-xl bg-amber-950/30 border border-amber-500/40 text-amber-300 text-xs flex justify-between">
                    <span>♨️ Reator portátil ativo</span>
                    <span className="font-mono">{hud.fuel.toFixed(1)}h restantes</span>
                  </div>
                  <button
                    disabled={hud.inv.scrap < 1}
                    onClick={() => handleCampAction('refuel')}
                    className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between text-xs sm:text-sm ${
                      hud.inv.scrap >= 1
                        ? 'bg-slate-900/90 border-cyan-400/40 hover:bg-cyan-500/15 cursor-pointer'
                        : 'bg-slate-900/50 border-slate-700/50 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <span>Alimentar reator (+4h)</span>
                    <span className="font-mono">1🔩 {hud.inv.scrap >= 1 ? '' : '❌'}</span>
                  </button>
                </>
              )}

              {/* Atmospheric Water Condenser */}
              {!hud.condenser ? (
                (() => {
                  const S = engineRef.current.S;
                  const ok = S ? hasItems(S, { scrap: 3, cable: 2, panel: 1 }) : false;
                  return (
                    <button
                      disabled={!ok}
                      onClick={() => handleCampAction('condenser')}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs sm:text-sm transition ${
                        ok
                          ? 'bg-slate-900/90 border-cyan-400/40 hover:bg-cyan-500/15 cursor-pointer'
                          : 'bg-slate-900/50 border-slate-700/50 opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-white">💧 Condensador atmosférico</div>
                        <div className="text-[11px] text-cyan-200/70">
                          Gera água potável diretamente na base segura
                        </div>
                      </div>
                      <div className="font-mono text-xs whitespace-nowrap">
                        3🔩 2🔌 1🛡️ {ok ? '' : '❌'}
                      </div>
                    </button>
                  );
                })()
              ) : (
                <div className="px-3 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs font-semibold">
                  ✓ Condensador atmosférico ativo
                </div>
              )}

              {/* Molecular Fabricator */}
              {!hud.workbench ? (
                (() => {
                  const S = engineRef.current.S;
                  const ok = S ? hasItems(S, { scrap: 4, battery: 2 }) : false;
                  return (
                    <button
                      disabled={!ok}
                      onClick={() => handleCampAction('workbench')}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs sm:text-sm transition ${
                        ok
                          ? 'bg-slate-900/90 border-cyan-400/40 hover:bg-cyan-500/15 cursor-pointer'
                          : 'bg-slate-900/50 border-slate-700/50 opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-white">🖥️ Fabricador molecular</div>
                        <div className="text-[11px] text-cyan-200/70">
                          Libera criação de ferramentas e módulos avançados
                        </div>
                      </div>
                      <div className="font-mono text-xs whitespace-nowrap">
                        4🔩 2🔋 {ok ? '' : '❌'}
                      </div>
                    </button>
                  );
                })()
              ) : (
                <div className="px-3 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs font-semibold">
                  ✓ Fabricador molecular online
                </div>
              )}
            </div>

            {hud.workbench && (
              <>
                <h4 className="mt-4 mb-1.5 pb-1 border-b border-cyan-400/20 text-[11px] font-bold uppercase tracking-widest text-cyan-300">
                  Fabricação Molecular
                </h4>
                <div className="space-y-1.5">
                  {RECIPES.map((r, idx) => {
                    if (TOOL_IDS[r.id] && hud.tools[r.id]) {
                      return (
                        <div
                          key={r.id}
                          className="px-3 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
                        >
                          ✓ {r.icon} {r.name}
                        </div>
                      );
                    }
                    const S = engineRef.current.S;
                    const ok = S ? hasItems(S, r.req) : false;
                    return (
                      <button
                        key={r.id}
                        disabled={!ok}
                        onClick={() => handleCampAction('craft', idx)}
                        className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs sm:text-sm transition ${
                          ok
                            ? 'bg-slate-900/90 border-cyan-400/40 hover:bg-cyan-500/15 cursor-pointer'
                            : 'bg-slate-900/50 border-slate-700/50 opacity-45 cursor-not-allowed'
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {r.icon} {r.name}
                          </div>
                          <div className="text-[11px] text-cyan-200/70">{r.desc}</div>
                        </div>
                        <div className="font-mono text-xs whitespace-nowrap">
                          {formatReq(r.req)} {ok ? '' : '❌'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <h4 className="mt-4 mb-1.5 pb-1 border-b border-cyan-400/20 text-[11px] font-bold uppercase tracking-widest text-cyan-300">
              Recuperação
            </h4>
            <button
              onClick={() => handleCampAction('rest')}
              className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-900/90 border border-cyan-400/40 hover:bg-cyan-500/15 text-xs sm:text-sm cursor-pointer"
            >
              <div className="font-semibold text-white">🛌 Descansar no módulo</div>
              <div className="text-[11px] text-cyan-200/70">
                Recupera energia, estabilidade neural e integridade (se protegido)
              </div>
            </button>

            <button
              onClick={closeCampMenu}
              className="mt-4 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-100 font-bold text-sm transition cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* === SCREEN 4: END SCREEN === */}
      {phase === 'end' && endResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-5 bg-slate-950/90 backdrop-blur-md">
          <div className="cyber-panel rounded-2xl p-6 max-w-[420px] w-full text-center space-y-4">
            <div className="text-3xl">{endResult.win ? '📡' : '⚠️'}</div>
            <h2
              className={`text-2xl font-black ${
                endResult.win ? 'text-cyan-300' : 'text-rose-400'
              }`}
            >
              {endResult.win ? 'Extração Concluída.' : 'Sinal Perdido.'}
            </h2>
            <p className="text-sm text-cyan-100/80 leading-relaxed">{endResult.msg}</p>

            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-950/70 border border-cyan-400/20 rounded-xl p-3 font-mono">
              <div>Dias no setor: {endResult.day}</div>
              <div>Sinais lidos: {endResult.clues}/3</div>
              <div>Abrigo: {endResult.stage}/3</div>
              <div>Sintonia: {endResult.trust}%</div>
            </div>

            <button
              onClick={() => {
                sfx.click();
                setPhase('start');
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-b from-cyan-400 to-sky-500 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              Reiniciar Operação
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
