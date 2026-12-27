import * as THREE from 'three';
import { FRIENDS_DATA } from '../data/gameIdeas';
import { sound } from '../utils/soundEngine';
import { bx, cy, sp, bake, disposeTree, LIGHT_K } from './kit';
import { buildWorld } from './world';
import { makeChar, makeDog, makeBall } from './actors';
import { buildEpisodes, buildPractice, type Episode, type TutCtx } from './tutorial';
import { createNav } from './nav';
import { fade, pickSearchTarget, pickSpot, remember, type BrainCtx } from './brain';
import type { Char, Dog, EngineApi, EngineHooks, EngineRefs, HudState, Spot, ToastKind } from './types';
import { INITIAL_HUD } from './types';

const R = (a: number, b: number) => a + Math.random() * (b - a);
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const lerpAngle = (a: number, b: number, k: number) => {
  const d = ((((b - a) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
  return a + d * k;
};

const TOD = [
  { label: '☀️ Manhã', sky: 0x9fd3ee, hemi: 1, sun: 0.7, sunC: 0xffffff },
  { label: '🌇 Tardezinha', sky: 0xf2a878, hemi: 0.85, sun: 0.55, sunC: 0xffb070 },
  { label: '🌙 Noite', sky: 0x0d1430, hemi: 0.35, sun: 0.15, sunC: 0x7088ff },
];

export function createGame(canvas: HTMLCanvasElement, refs: EngineRefs, hooks: EngineHooks): { api: EngineApi; dispose: () => void } {
  const mods = () => hooks.getModifiers();
  const toast = (t: string, ms?: number, kind?: ToastKind) => hooks.onToast(t, ms, kind);
  const fixedQuality = /[?&]hq=1/.test(window.location.search);

  /* ------------------------------------------------------------ renderer */
  let rd: THREE.WebGLRenderer;
  try {
    rd = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    throw new Error('WEBGL_UNAVAILABLE');
  }
  rd.outputColorSpace = THREE.LinearSRGBColorSpace;
  let cw = window.innerWidth;
  let ch = window.innerHeight;
  let quality = Math.min(window.devicePixelRatio || 1, 2);
  rd.setPixelRatio(quality);
  rd.setSize(cw, ch, false);

  const sc = new THREE.Scene();
  const sky = new THREE.Color(0x9fd3ee);
  sc.background = sky;
  const fog = new THREE.Fog(0x9fd3ee, 50, 130);
  sc.fog = fog;
  const cam = new THREE.PerspectiveCamera(55, cw / ch, 0.1, 300);
  const fitCamera = () => {
    cam.aspect = cw / ch;
    cam.fov = cam.aspect < 1 ? 55 + (1 - cam.aspect) * 24 : 55; // retrato: abre o campo de visão
    cam.updateProjectionMatrix();
  };
  fitCamera();

  const hemi = new THREE.HemisphereLight(0xffffff, 0x5a7a4a, LIGHT_K);
  const sun = new THREE.DirectionalLight(0xffffff, 0.7 * LIGHT_K);
  sun.position.set(30, 50, 20);
  const plazaLight = new THREE.PointLight(0xffc56e, 0, 34, 0);
  plazaLight.position.set(0, 7.5, 0);
  const torch = new THREE.SpotLight(0xfff0b8, 0, 24, 0.62, 0.6, 0);
  const torchT = new THREE.Object3D();
  torch.target = torchT;
  sc.add(hemi, sun, plazaLight, torch, torchT);

  /* --------------------------------------------------------------- mundo */
  const W = buildWorld(sc);
  const solids = W.solids;
  const hit = (x: number, z: number, m = 0.5) => solids.some((b) => Math.abs(x - b.x) < b.hw + m && Math.abs(z - b.z) < b.hd + m);
  const N = createNav(solids);
  const nav = N.nav;
  /**
   * Onde o procurador para para inspecionar: o canto (+1,3; +1,3) do jogo original.
   * Se esse canto está bloqueado (casa, árvore), usa o canto livre mais distante do pique —
   * assim quem é achado sempre tem uma corrida justa até o círculo amarelo.
   */
  function inspectPoint(x: number, z: number) {
    const cands = [
      [1.3, 1.3],
      [-1.3, 1.3],
      [1.3, -1.3],
      [-1.3, -1.3],
    ].map(([ox, oz]) => ({ ix: x + ox, iz: z + oz }));
    const free = cands.filter((c) => !N.blockedAt(c.ix, c.iz));
    // fora de "bolsos" entre obstáculos encostados, de onde o procurador teria dificuldade de sair
    const open = free.filter((c) => !N.inGroup(c.ix, c.iz));
    const pool = open.length ? open : free;
    if (!pool.length) return cands[0];
    if (pool.includes(cands[0])) return cands[0];
    return pool.reduce((a, b) => (Math.hypot(b.ix, b.iz) > Math.hypot(a.ix, a.iz) ? b : a));
  }

  const spots: Spot[] = W.spots.map((d, i) => ({ i, sol: d.sol, ...inspectPoint(d.x, d.z), x: d.x, z: d.z, m: d.m, t: d.t, part: d.t === 5, hider: null, done: false, wob: 0, mk: null, hot: false }));

  const mkGeo = new THREE.ConeGeometry(0.25, 0.7, 6);
  mkGeo.userData.shared = true;
  const mkGrey = new THREE.MeshBasicMaterial({ color: 0xaaaaaa });
  const mkGold = new THREE.MeshBasicMaterial({ color: 0xffd54f });
  const unmark = (s: Spot) => {
    if (s.mk) {
      sc.remove(s.mk);
      s.mk = null;
    }
  };

  /* --------------------------------------------------------- personagens */
  const P: Char[] = FRIENDS_DATA.map((fd, i) => {
    const m = makeChar(fd.color, fd.accessory);
    m.rotation.order = 'YXZ';
    sc.add(m);
    return {
      id: i,
      m,
      x: 0,
      z: 0,
      a: 0,
      st: 'idle',
      spot: null,
      hid: false,
      vis: true,
      nm: fd.name,
      colorHex: fd.hex,
      tgt: null,
      w: 0,
      rl: fd.relocateFreq,
      speedMult: fd.speedMult,
      boldness: fd.boldness,
      relocateBase: fd.relocateFreq,
      bubbleText: '',
      bubbleTimer: 0,
      pop: 0,
      safe: 0,
      burn: new Map(),
      hunch: new Map(),
      inv: null,
    };
  });
  const me = P[0];
  const baseScale = (p: Char) => (p === me ? 0.85 : 1);

  const vend = W.stallXs.map((x, i) => {
    const m = makeChar([0xd08040, 0x40a0d0, 0xd0c040, 0x60c070][i]);
    m.position.set(x, 0, -10.9);
    sc.add(m);
    return m;
  });
  const shop = [0xf09090, 0x90b0f0, 0xb0e090, 0xe0b0f0, 0xf0d090].map((c) => {
    const m = makeChar(c);
    sc.add(m);
    return { m, x: R(-7, 7), z: R(-7, -4), tx: R(-8, 8), tz: R(-8, -4), a: 0, w: R(0, 3) };
  });

  const dogs: Dog[] = [0, 1].map((i) => {
    const m = makeDog(i === 0 ? 0xff5252 : 0x40c4ff);
    sc.add(m);
    const [x, z] = N.freePoint(-22, 22, -22, 22);
    const [tx, tz] = N.freePoint(-25, 25, -25, 25);
    return { name: i === 0 ? 'Caramelo' : 'Paçoca', m, x, z, tx, tz, a: 0, w: 0, cd: R(8, 14), friend: 0 };
  });

  const ballM = makeBall();
  sc.add(ballM.g);
  const ball = { x: 5.2, z: -4.2, vx: 0, vz: 0, cd: 0 };

  /* ------------------------------------------------------------- efeitos */
  const pingGeo = new THREE.RingGeometry(0.8, 1.15, 32);
  const pings: { m: THREE.Mesh; x: number; z: number; r: number; max: number; col: string }[] = [];
  function ping(x: number, z: number, c: number, max = 14) {
    const m = new THREE.Mesh(pingGeo, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.17, z);
    sc.add(m);
    pings.push({ m, x, z, r: 1, max, col: '#' + c.toString(16).padStart(6, '0') });
  }

  // Pool fixo de partículas (poeira, confete, estrelas): zero alocação durante o jogo
  const FXN = 56;
  const fxGeo = new THREE.SphereGeometry(0.16, 6, 5);
  const fx = Array.from({ length: FXN }, () => {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const m = new THREE.Mesh(fxGeo, mat);
    m.visible = false;
    sc.add(m);
    return { m, mat, vx: 0, vy: 0, vz: 0, life: 0, max: 1, g: 0, s0: 1, s1: 1 };
  });
  let fxI = 0;
  function emit(x: number, y: number, z: number, c: number, vx: number, vy: number, vz: number, life: number, g: number, s0: number, s1: number) {
    const f = fx[(fxI = (fxI + 1) % FXN)];
    f.m.position.set(x, y, z);
    f.mat.color.setHex(c);
    f.vx = vx;
    f.vy = vy;
    f.vz = vz;
    f.life = f.max = life;
    f.g = g;
    f.s0 = s0;
    f.s1 = s1;
    f.m.visible = true;
  }
  function burst(x: number, z: number, cols: number[], n: number, pow: number) {
    for (let i = 0; i < n; i++) {
      const a = R(0, TAU);
      const v = R(0.4, 1) * pow;
      emit(x, 1, z, cols[i % cols.length], Math.cos(a) * v, R(3, 6.5), Math.sin(a) * v, R(0.7, 1.2), 13, 0.95, 0.45);
    }
  }
  const CONFETTI = [0xffd54f, 0x8fd66f, 0xff7a6b, 0x6bb8ff, 0xffffff];

  const HL = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.4, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
  HL.rotation.x = -Math.PI / 2;
  HL.position.y = 0.19;
  HL.visible = false;
  const NR = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.42, 28), new THREE.MeshBasicMaterial({ color: 0x8fd66f, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
  NR.rotation.x = -Math.PI / 2;
  NR.position.y = 0.18;
  NR.visible = false;
  const CG = new THREE.Group();
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
  const CN = new THREE.Mesh(new THREE.CircleGeometry(11, 24, -Math.PI / 2 - 0.9, 1.8), coneMat);
  CN.rotation.x = -Math.PI / 2;
  CN.position.y = 0.14;
  CG.add(CN);
  CG.visible = false;
  sc.add(HL, NR, CG);

  /* -------------------------------------------------------------- estado */
  const S = {
    ph: 'idle' as string,
    t: 30,
    yaw: 0,
    pit: 0.55,
    zoom: 1,
    sk: 0,
    near: null as Spot | null,
    clue: 8,
    tod: 0,
    round: 0,
    jail: [] as Char[],
    jc: 0,
    tut: 0,
    prac: 0,
    stamina: 100,
    sprintHeld: false,
    sprinting: false,
    dustCd: 0,
    sonarCd: 0,
    whistleCd: 0,
    cover: false,
    paused: false,
    pend: null as null | { t: number; fn: () => void },
    camPit: 0.55,
    camD: 12,
    shake: 0,
    tick: -1,
    time: 0,
    lost: false,
  };
  const keys: Record<string, boolean> = {};
  const brain: BrainCtx = { dogs, seeker: () => P[S.sk], searching: () => S.ph === 'search', night: () => S.tod === 2 };
  const joy = { x: 0, z: 0 };
  const evs: { m: THREE.Group; ty: number; dir: number; sp: number; snd: number }[] = [];
  let evT = 20;

  function bubble(p: Char, cat: 'found' | 'saved' | 'jailed' | 'taunt', custom?: string) {
    if (!mods().speechBubbles) return;
    const list = (FRIENDS_DATA[p.id] || FRIENDS_DATA[0]).catchphrases[cat];
    p.bubbleText = custom || list[Math.floor(Math.random() * list.length)];
    p.bubbleTimer = 3.2;
  }

  function setTod(i: number) {
    S.tod = ((i % 3) + 3) % 3;
    const d = TOD[S.tod];
    sky.setHex(d.sky);
    fog.color.setHex(d.sky);
    hemi.intensity = d.hemi * LIGHT_K;
    sun.intensity = d.sun * LIGHT_K;
    sun.color.setHex(d.sunC);
    const night = S.tod === 2 && mods().nightFlashlight;
    // Fora da noite as duas luzes saem da cena: o shader volta a calcular só 2 luzes por pixel.
    plazaLight.visible = night;
    torch.visible = night;
    plazaLight.intensity = night ? 2.4 : 0;
    torch.intensity = night ? 5.5 : 0;
    W.fireflies.visible = night;
    W.windowMat.color.setHex(night ? 0xffd56b : 0x8ac4e8);
    W.bulbMat.color.setHex(night ? 0xffeeb0 : 0xdbe6ec);
    coneMat.opacity = S.tod === 2 ? 0.16 : 0.24;
  }

  function poseIdle() {
    P.forEach((p, i) => {
      const a = (i / P.length) * TAU;
      p.x = Math.sin(a) * 6.3;
      p.z = Math.cos(a) * 6.3;
      p.a = a;
      p.st = 'idle';
      p.hid = false;
      p.vis = true;
      p.spot = null;
      p.bubbleTimer = 0;
      p.m.visible = true;
      p.m.position.set(p.x, 0, p.z);
      p.m.rotation.set(0, a, 0);
      p.m.scale.setScalar(baseScale(p));
    });
    spots.forEach((s) => {
      s.hider = null;
      s.done = false;
      s.wob = 0;
      s.m.rotation.z = 0;
      unmark(s);
    });
    HL.visible = NR.visible = CG.visible = false;
    W.canopies.forEach((c) => (c.mat.opacity = 1));
  }

  function setup(sk: number) {
    S.pend = null;
    S.sk = sk;
    S.ph = 'count';
    S.t = 30;
    S.tick = -1;
    S.clue = 8;
    S.jail = [];
    S.jc = 0;
    S.stamina = 100;
    S.round++;
    if (S.round > 1 && !S.tut && !S.prac) setTod(S.tod + 1);
    spots.forEach((s) => {
      s.hider = null;
      s.done = false;
      s.wob = 0;
      s.hot = false;
      s.m.rotation.z = 0;
      unmark(s);
    });
    P.forEach((p, i) => {
      p.hid = false;
      p.vis = true;
      p.spot = null;
      p.tgt = null;
      p.inv = null;
      p.w = 0;
      p.fs = 0;
      p.pop = 0;
      p.safe = 0;
      p.bubbleTimer = 0;
      p.m.visible = true;
      p.m.rotation.x = 0;
      const an = R(0, TAU);
      const rr = R(4.6, 6.8);
      p.x = Math.cos(an) * rr;
      p.z = Math.sin(an) * rr;
      p.st = i === sk ? 'seek' : i ? 'run' : 'free';
      p.rl = R(p.relocateBase * 0.75, p.relocateBase * 1.35);
      if (i === sk) {
        p.x = 0;
        p.z = -3.6;
        p.a = 0;
      }
    });
    // Cada criança escolhe o esconderijo do seu jeito — e evita onde foi achada há pouco.
    if (!S.tut && !S.prac) {
      P.forEach((p) => {
        fade(p.burn);
        fade(p.hunch);
      });
    }
    P.map((_, i) => i)
      .filter((i) => i && i !== sk)
      .sort(() => Math.random() - 0.5)
      .forEach((i) => {
        const p = P[i];
        const s = pickSpot(
          p,
          spots.filter((q) => !q.hider),
          brain
        );
        if (s) {
          p.spot = s;
          s.hider = p;
        }
      });
    if (!S.tut && !S.prac) {
      toast(sk === 0 ? 'Conte até 30! Os amigos vão se esconder.' : `${P[sk].nm} vai contar. Corra e se esconda!`, 2800);
    }
  }

  function over(h: Char, seeker: Char) {
    if (S.ph !== 'search' || h.st === 'jail' || h.st === 'found' || h === seeker) return;
    if (h.spot && !S.tut && !S.prac) {
      remember(h.burn, h.spot); // não volta tão cedo para onde foi achado
      if (seeker !== me) remember(seeker.hunch, h.spot); // e o procurador guarda o palpite
    }
    if (h.spot) {
      h.spot.hider = null;
      h.spot = null;
    }
    h.hid = false;
    h.vis = true;
    h.st = 'found';
    h.m.visible = true;
    h.pop = 1;
    S.jail.push(h);
    sound.found();
    bubble(h, 'found');
    burst(h.x, h.z, [0xffd54f, 0xffffff], 8, 3);
    if (h === me) {
      hooks.onFlash('bad');
      sound.buzz(80);
    }
    if (seeker === me && !S.tut && !S.prac) {
      hooks.onStat('totalFound');
      hooks.onAward('first_find', 15, 2);
    }
    const n = S.jail.length;
    toast(`${h === me ? 'Você foi achado! Corra até o pique!' : `${h.nm} foi achado! Corre pro pique!`} (${n}/3)`, 2400, h === me ? 'bad' : 'info');
    if (n >= 3 && !S.tut && !S.prac) {
      S.ph = 'over';
      const nx = S.jail[0];
      if (seeker === me) hooks.onAward('three_streak', 40, 8);
      toast(nx === me ? '3 pegos! Você bate cara agora.' : `3 pegos! ${nx.nm} bate cara agora.`, 3000, 'warn');
      S.pend = { t: 3.3, fn: () => setup(P.indexOf(nx)) };
    }
  }

  function sees(sk: Char, h: Char) {
    if (!h.vis || h.safe > 0) return false; // quem acabou de bater no pique tem vantagem para fugir
    if (h === me && S.cover) return false;
    const dx = h.x - sk.x;
    const dz = h.z - sk.z;
    const d = Math.hypot(dx, dz);
    return d < 11 && (Math.sin(sk.a) * dx + Math.cos(sk.a) * dz) / (d || 1) > Math.cos(0.9);
  }

  function inspectSpot(s: Spot, seeker: Char) {
    s.done = true;
    s.wob = 0;
    s.hot = false;
    s.m.rotation.z = 0;
    const f = s.hider && s.hider.hid && s.hider !== seeker ? s.hider : null;
    if (f) over(f, seeker);
    else if (seeker === me) {
      toast('Ninguém aqui…', 1200);
      sound.note(300, 0.08, 'sine', 0.04);
    }
    if (!s.mk) {
      const k = new THREE.Mesh(mkGeo, f ? mkGold : mkGrey);
      k.position.set(s.x, 2.2, s.z);
      k.rotation.x = Math.PI;
      sc.add(k);
      s.mk = k;
    }
  }

  function assign(p: Char) {
    const s = pickSpot(
      p,
      spots.filter((q) => !q.hider),
      brain
    );
    if (!s) return;
    p.spot = s;
    s.hider = p;
    s.done = false;
    unmark(s);
    p.st = 'run';
    p.hid = false;
    p.vis = true;
    p.m.visible = true;
  }

  const prisoners = () => P.filter((p) => p.st === 'jail');

  /** "1, 2, 3 Salve Todos!": liberta todos os presos (e quem estava correndo pro pique). */
  function salveTodos(rescuer: Char) {
    if (S.ph !== 'search') return;
    const freed = P.filter((p) => p.st === 'jail' || p.st === 'found');
    if (!freed.length) return;
    freed.forEach((q) => {
      if (q === me) {
        me.st = 'free';
        me.hid = false;
        me.vis = true;
        me.m.visible = true;
      } else assign(q);
      q.pop = 1;
      q.safe = 6;
    });
    S.jail = [];
    S.jc = 0;
    sound.salveTodos();
    sound.buzz(120);
    ping(0, 0, 0x8fd66f, 22);
    burst(0, 4, CONFETTI, 26, 6);
    bubble(rescuer, 'saved', '1, 2, 3 SALVE TODOS!');
    if (freed.includes(me)) hooks.onFlash('good');
    if (rescuer === me) {
      hooks.onFlash('good');
      if (!S.tut && !S.prac) {
        hooks.onStat('totalSalveTodos');
        hooks.onAward('salve_todos', 50, 10);
      }
      toast(`🦸 1, 2, 3 SALVE TODOS! Você libertou ${freed.length} amigo(s). Corra e se esconda!`, 3400, 'good');
    } else {
      assign(rescuer);
      toast(`🦸 ${rescuer.nm} bateu no pique: SALVE TODOS! ${freed.includes(me) ? 'Você está livre — corra!' : 'A turma foi libertada!'}`, 3200, 'good');
    }
  }

  function act() {
    const s = S.near;
    sound.init();
    if (S.paused || me.st === 'jail') return;
    if (me.st === 'found') {
      toast('Corra até o pique para se salvar!', 1500, 'warn');
      return;
    }
    if (me.hid) {
      const o = me.spot;
      me.hid = false;
      me.vis = true;
      me.m.visible = true;
      me.pop = 1;
      if (o) {
        o.hider = null;
        me.x = o.x + 1.7;
        me.z = o.z + 1.7;
      }
      me.spot = null;
      toast('Saiu do esconderijo. Corra para outro!', 1500);
      return;
    }
    if (!s) return;
    if (S.sk === 0) {
      if (S.ph === 'search') {
        if (s.done) toast('Já inspecionado.', 1000);
        else inspectSpot(s, me);
      }
    } else {
      if (s.hider && s.hider !== me) {
        toast('Já tem alguém aqui!', 1300, 'warn');
        return;
      }
      s.hider = me;
      me.spot = s;
      me.hid = true;
      me.x = s.x;
      me.z = s.z + (s.part ? 0.8 : 0);
      me.vis = s.part;
      me.m.visible = s.part;
      s.wob = 0.35;
      sound.note(520, 0.09, 'triangle', 0.05);
      toast(s.part ? 'Cobertura parcial: não fique à vista!' : 'Escondido! Fique quieto.', 1800, s.part ? 'warn' : 'good');
    }
  }

  function spawnEv() {
    const ty = Math.floor(Math.random() * 3);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const h = new THREE.Group();
    let spd = 6.2;
    let z = dir > 0 ? -2 : 2;
    if (ty === 0) {
      bx(h, 3, 1.6, 1.6, 0xfdf6ee, 0, 1, 0);
      bx(h, 3.02, 0.4, 1.62, 0xff8ab0, 0, 0.6, 0);
      bx(h, 0.8, 0.8, 1.6, 0xffd0e0, -1.4, 0.7, 0);
      for (const x of [-1, 1]) cy(h, 0.35, 0.35, 0.3, 0x222222, x, 0.3, 0.85).rotation.x = 1.57;
      toast('🍦 O sorveteiro está passando!', 2600);
    } else if (ty === 1) {
      spd = 3.2;
      z = dir > 0 ? -3.4 : 3.4;
      bx(h, 1.4, 1, 1, 0xd03a2a, 0, 1, 0);
      cy(h, 0.45, 0.45, 0.1, 0x222222, 0, 0.45, 0.6).rotation.x = 1.57;
      sp(h, 0.5, 0xfff2b0, 0, 1.8, 0);
      toast('🍿 Pipoqueiro buzinando!', 2600);
    } else {
      spd = 2.6;
      z = dir > 0 ? -3.6 : 3.6;
      h.add(makeChar(0xf4a0c0));
      cy(h, 0.03, 0.03, 1.4, 0xdddddd, 0.6, 1.2, 0, 6);
      sp(h, 0.4, 0xff9ad0, 0.6, 1.9, 0);
      toast('🍭 Algodão doce, olha o algodão doce!', 2600);
    }
    bake(h);
    h.position.set(-dir * 62, 0, z);
    h.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    sc.add(h);
    evs.push({ m: h, ty, dir, sp: spd, snd: 0 });
  }
  function clearEvs() {
    evs.forEach((e) => {
      sc.remove(e.m);
      disposeTree(e.m);
    });
    evs.length = 0;
  }

  function walk(o: { x: number; z: number; a?: number }, tx: number, tz: number, spd: number, dt: number) {
    const dx = tx - o.x;
    const dz = tz - o.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.4) return true;
    const k = Math.min(spd * dt, d) / d;
    o.x += dx * k;
    o.z += dz * k;
    o.a = Math.atan2(dx, dz);
    return false;
  }

  function befriend(d: Dog) {
    d.friend = 28;
    d.cd = 28;
    [d.tx, d.tz] = N.freeNear(cl(-me.x + R(-10, 10), -30, 30), cl(-me.z + R(-10, 10), -30, 30));
    d.w = 0.9;
    sound.dogHappy();
    burst(d.x, d.z, [0xff5277, 0xff9ab0], 7, 2);
  }

  /** Barulho na praça: o procurador NPC larga o que está fazendo e vai conferir. */
  function noise(x: number, z: number) {
    const sk = P[S.sk];
    if (S.sk !== 0 && S.ph === 'search' && sk.st === 'seek') {
      const [fx, fz] = N.freeNear(cl(x, -55, 55), cl(z, -55, 55)); // nunca manda investigar dentro de uma casa
      sk.inv = { x: fx, z: fz, t: 7 };
    }
  }
  function kickBall(dx: number, dz: number, pow: number) {
    ball.vx = dx * pow;
    ball.vz = dz * pow;
    ball.cd = 0.35;
    sound.kickBall();
    ping(ball.x, ball.z, 0xffffff, 15);
    noise(ball.x + ball.vx / 2.4, ball.z + ball.vz / 2.4);
  }

  /* --------------------------------------------- tutorial e prática guiada */
  function tr(sk: number, ph: string, o?: string) {
    clearEvs();
    S.round = 0;
    setup(sk);
    S.ph = ph;
    S.t = 999;
    P.forEach((p, i) => {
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
    me.st = 'free';
    me.spot = null;
    if (o === 'me') {
      me.hid = false;
      me.vis = true;
      me.m.visible = true;
      me.x = 0;
      me.z = -7;
    } else {
      me.hid = true;
      me.vis = false;
      me.m.visible = false;
      me.x = 500;
      me.z = 500;
    }
  }
  function claim(i: number, si: number, off: number) {
    const p = P[i];
    const s = spots[si];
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
  function hideAt(i: number, si: number) {
    const p = P[i];
    const s = spots[si];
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
  function hideMe(si: number) {
    const s = spots[si];
    s.hider = me;
    me.spot = s;
    me.hid = true;
    me.x = s.x;
    me.z = s.z;
    me.vis = false;
    me.m.visible = false;
  }
  function pego(p: Char) {
    p.st = 'jail';
    p.js = S.jc++;
    p.hid = false;
    p.vis = true;
    p.m.visible = true;
  }

  const Prac = {
    i: 0,
    t: 0,
    y0: 0,
    start() {
      S.tut = 0;
      Tut.panel = false;
      Tut.ep = null;
      S.prac = 1;
      hooks.onOverlay('none');
      setTod(0);
      tr(1, 'tut', 'me');
      me.a = 0;
      this.go(0);
    },
    go(n: number) {
      this.i = n;
      this.t = 0;
      this.y0 = S.yaw;
      PR[n].en?.();
      if (n > 0) {
        sound.found();
        burst(me.x, me.z, CONFETTI, 8, 3);
      }
    },
    upd(dt: number) {
      const s = PR[this.i];
      this.t += dt;
      const g = s.g ? s.g() : null;
      HL.visible = !!g;
      if (g) {
        HL.position.set(g[0], 0.19, g[1]);
        HL.scale.setScalar(1 + 0.18 * Math.sin(this.t * 6));
      }
      if (s.ok()) {
        if (this.i >= PR.length - 1) this.exit(true);
        else this.go(this.i + 1);
      }
    },
    exit(play: boolean) {
      S.prac = 0;
      HL.visible = false;
      if (play) {
        S.round = 0;
        setup(0);
      } else goHome();
    },
  };

  const ctx: TutCtx = {
    S,
    P,
    me,
    spots,
    dogs,
    ball,
    tr,
    claim,
    hideAt,
    hideMe,
    pego,
    over,
    act,
    walk,
    setTod,
    spawnEv,
    toast,
    befriend,
    ping,
    whistleFx: () => {
      sound.whistle();
      ping(me.x, me.z, 0x8fd66f, 18);
      bubble(me, 'taunt');
    },
    kickFx: () => kickBall(0.9, 0.4, 15),
    pracTime: () => Prac.t,
    pracYaw0: () => Prac.y0,
  };
  const EP: Episode[] = buildEpisodes(ctx);
  const PR = buildPractice(ctx);

  const LP = new THREE.Vector3(0, 1, 0);
  const tv = new THREE.Vector3();
  const Tut = {
    ep: null as Episode | null,
    i: 0,
    si: 0,
    t: 0,
    pz: false,
    panel: false,
    f: [] as boolean[],
    start(i: number) {
      S.prac = 0;
      this.i = i;
      this.ep = EP[i];
      S.tut = 1;
      this.pz = false;
      this.panel = true;
      hooks.onOverlay('none');
      setTod(0);
      this.go(0);
    },
    go(n: number) {
      const e = this.ep;
      if (!e) return;
      if (n >= e.s.length) {
        hooks.onEpisodeDone(this.i);
        this.toMenu();
        return;
      }
      this.si = n;
      this.t = 0;
      this.f = [];
      e.s[n].en?.();
    },
    toMenu() {
      this.panel = false;
      HL.visible = false;
      CG.visible = false;
      hooks.onOverlay('tutmenu');
    },
    upd(dt: number) {
      if (!this.ep || this.pz || !this.panel) return;
      const s = this.ep.s[this.si];
      this.t += dt;
      const c = typeof s.c === 'function' ? s.c() : s.c;
      let tp: number[];
      let lk: number[];
      if (!Array.isArray(c)) {
        const p = P[c.f];
        tp = [p.x + c.o[0], c.o[1], p.z + c.o[2]];
        lk = [p.x, 1, p.z];
      } else {
        tp = c;
        lk = [c[3], c[4], c[5]];
      }
      // retrato: afasta um pouco a câmera para caber a cena
      const far = cam.aspect < 1 ? 1.25 : 1;
      cam.position.lerp(tv.set(lk[0] + (tp[0] - lk[0]) * far, lk[1] + (tp[1] - lk[1]) * far, lk[2] + (tp[2] - lk[2]) * far), 1 - Math.exp(-dt * 2.5));
      LP.lerp(tv.set(lk[0], lk[1], lk[2]), 1 - Math.exp(-dt * 4));
      cam.lookAt(LP);
      const h = typeof s.hl === 'number' ? [P[s.hl].x, P[s.hl].z] : s.hl;
      HL.visible = !!h;
      if (h) {
        HL.position.set(h[0], 0.19, h[1]);
        HL.scale.setScalar(1 + 0.18 * Math.sin(this.t * 6));
      }
      CG.visible = !!this.ep.cone && S.ph === 'search';
      CG.position.set(P[1].x, 0, P[1].z);
      CG.rotation.y = P[1].a;
      (s.at || []).forEach((a, k) => {
        if (!this.f[k] && this.t >= a[0]) {
          this.f[k] = true;
          a[1]();
        }
      });
      s.run?.(dt);
      if (this.t >= s.d) this.go(this.si + 1);
    },
  };

  function goHome() {
    S.tut = 0;
    S.prac = 0;
    Tut.panel = false;
    Tut.ep = null;
    S.ph = 'idle';
    S.pend = null;
    clearEvs();
    setTod(0);
    poseIdle();
    hooks.onOverlay('start');
  }

  function startMatch(sk: number) {
    sound.init();
    S.tut = 0;
    S.prac = 0;
    Tut.panel = false;
    Tut.ep = null;
    HL.visible = false;
    hooks.onOverlay('none');
    S.round = 0;
    setup(sk);
  }

  /* -------------------------------------------------------------- update */
  /** Ponto dentro de uma casa? Paredes até 4,4 m e telhado em pirâmide até ~6,9 m no centro. */
  function inHouse(px: number, py: number, pz: number) {
    for (const h of W.houses) {
      const m = Math.max(Math.abs(px - h.x), Math.abs(pz - h.z));
      if (m < 4.7 && py < 4.4 + 2.5 * (1 - m / 4.7)) return true;
    }
    return false;
  }
  /** Maior distância livre de casas entre o jogador e a câmera, para um dado ângulo. */
  function clearDist(pit: number, yaw: number, want: number) {
    const cp = Math.cos(pit);
    const sy = Math.sin(pit);
    const sx = Math.sin(yaw) * cp;
    const sz = Math.cos(yaw) * cp;
    for (let t = 0.6; t <= want; t += 0.5) {
      if (inHouse(me.x + sx * t, 2 + sy * t, me.z + sz * t)) return t - 0.7;
    }
    return want;
  }

  function placeChar(p: Char, hop: number, lean: number, dt: number) {
    p.m.position.set(p.x, hop, p.z);
    p.m.rotation.y = lerpAngle(p.m.rotation.y, p.a, 1 - Math.exp(-dt * 16));
    p.m.rotation.x += (lean - p.m.rotation.x) * (1 - Math.exp(-dt * 10));
    let sc_ = baseScale(p);
    if (p.pop > 0) {
      p.pop = Math.max(0, p.pop - dt * 2.6);
      sc_ *= 1 + Math.sin(p.pop * Math.PI) * 0.32;
    }
    p.m.scale.setScalar(sc_);
    const sh = p.m.userData.shadow as THREE.Mesh | undefined;
    if (sh) sh.position.y = (0.13 - hop) / sc_;
  }

  function upd(dt: number) {
    const sk = P[S.sk];
    const now = performance.now();
    const active = S.ph === 'count' || S.ph === 'search';
    const real = !S.tut && !S.prac;
    S.time += dt;
    N.tick();
    if (S.sonarCd > 0) S.sonarCd = Math.max(0, S.sonarCd - dt);
    if (S.whistleCd > 0) S.whistleCd = Math.max(0, S.whistleCd - dt);
    if (S.pend) {
      S.pend.t -= dt;
      if (S.pend.t <= 0) {
        const fn = S.pend.fn;
        S.pend = null;
        fn();
        return;
      }
    }

    if (active && real) {
      S.t -= dt;
      if (S.ph === 'count') {
        const c = Math.ceil(S.t);
        if (c !== S.tick) {
          S.tick = c;
          if (S.sk === 0 && c <= 5 && c > 0) sound.tick();
        }
        if (S.t <= 0) {
          S.ph = 'search';
          S.t = 150;
          hooks.onStat('roundsPlayed');
          toast(S.sk === 0 ? 'Lá vou eu!' : `${P[S.sk].nm} começou a procurar!`, 2000, 'warn');
          sound.note(440, 0.3, 'square', 0.04);
        }
      } else if (S.t <= 0) {
        S.ph = 'over';
        toast('Tempo esgotado! O procurador tenta de novo.', 2600, 'warn');
        const again = S.sk;
        S.pend = { t: 3, fn: () => setup(again) };
      }
    }

    /* NPCs */
    const jailed = prisoners().length;
    let someoneRescuing = P.some((p) => p.st === 'rescue');
    P.forEach((p, i) => {
      if (p.bubbleTimer > 0) p.bubbleTimer = Math.max(0, p.bubbleTimer - dt);
      if (p.safe > 0) p.safe = Math.max(0, p.safe - dt);
      if (i === 0) return;
      if (p.st === 'run' && p.spot) {
        if (nav(p, p.spot.x, p.spot.z + (p.spot.part ? 0.8 : 0), 6.8 * p.speedMult, dt, p.spot.sol)) {
          p.st = 'hide';
          p.rl = R(p.relocateBase * 0.8, p.relocateBase * 1.4);
          p.hid = true;
          p.vis = p.spot.part;
          p.m.visible = p.spot.part;
          p.spot.wob = 0.3;
        }
      }
      if (p.st === 'found') nav(p, 0, 0, p.fs || 6.4 * p.speedMult, dt, W.coreto);
      if (p.st === 'hide' && S.ph === 'search' && real) {
        p.rl -= dt;
        if (mods().salveTodosRule && jailed >= 2 && !someoneRescuing && p.boldness > 0.85 && Math.hypot(sk.x, sk.z) > 20 && Math.random() < dt * 0.12) {
          if (p.spot) p.spot.hider = null;
          p.spot = null;
          p.hid = false;
          p.vis = true;
          p.m.visible = true;
          p.st = 'rescue';
          someoneRescuing = true; // um herói por vez (antes dois podiam sair no mesmo quadro)
          bubble(p, 'taunt', 'Vou salvar todo mundo!');
        } else if (p.rl <= 0) {
          p.rl = R(p.relocateBase * 0.8, p.relocateBase * 1.4);
          if (p.spot) p.spot.hider = null;
          p.hid = false;
          p.vis = true;
          p.m.visible = true;
          assign(p);
        }
      }
      if (p.st === 'rescue' && (nav(p, 0, 0, 7.1 * p.speedMult, dt, W.coreto) || Math.hypot(p.x, p.z) < 4)) {
        if (prisoners().length) salveTodos(p);
        else assign(p);
      }
      if (p.st === 'jail') {
        const an = 1.2 + (p.js || 0) * 0.5;
        p.x = Math.cos(an) * 5.4;
        p.z = Math.sin(an) * 5.4;
        p.a = an + Math.PI / 2 + Math.sin(now * 0.002 + i) * 0.4;
        p.m.visible = true;
      }
      if (p.st === 'seek' && S.ph === 'search') {
        const fr = P.find((q) => (q.st === 'found' || q.st === 'rescue') && Math.hypot(q.x - p.x, q.z - p.z) < 30);
        if (fr) nav(p, fr.x, fr.z, 6.1 * p.speedMult, dt);
        else if (p.inv) {
          p.inv.t -= dt;
          if (Math.hypot(p.inv.x - p.x, p.inv.z - p.z) < 1.6 || nav(p, p.inv.x, p.inv.z, 5.6 * p.speedMult, dt) || p.inv.t <= 0) p.inv = null;
        } else {
          if (!p.tgt || p.tgt.done) {
            p.tgt = pickSearchTarget(p, spots);
            p.w = 0;
          }
          if (p.tgt) {
            const t = p.tgt;
            if (nav(p, t.ix, t.iz, 5.6 * p.speedMult, dt)) {
              p.a = Math.atan2(t.x - p.x, t.z - p.z); // para ao lado e olha para o esconderijo
              p.w += dt;
              if (p.w > 0.8) inspectSpot(t, p);
            }
          }
        }
      }
      const moving = p.st === 'run' || p.st === 'found' || p.st === 'rescue' || (p.st === 'seek' && S.ph === 'search');
      placeChar(p, moving ? Math.abs(Math.sin(now * 0.013 + i)) * 0.12 : 0, moving ? 0.1 : 0, dt);
    });

    /* cone de visão e lanterna */
    if (!S.tut) {
      CG.visible = mods().seekerVisionCone && S.ph === 'search';
      CG.position.set(sk.x, 0, sk.z);
      CG.rotation.y = sk.a;
    }
    if (torch.intensity > 0) {
      torch.position.set(sk.x - Math.sin(sk.a) * 1.5, 6, sk.z - Math.cos(sk.a) * 1.5);
      torchT.position.set(sk.x + Math.sin(sk.a) * 6.5, 0, sk.z + Math.cos(sk.a) * 6.5);
    }
    if (W.fireflies.visible) W.updateFireflies(S.time);

    /* visão do procurador, captura e salvamento no pique */
    if (S.ph === 'search') {
      P.forEach((h, i) => {
        if (i !== S.sk && h.st !== 'jail' && h.st !== 'tutx' && sees(sk, h)) over(h, sk);
      });
      P.forEach((q) => {
        if (q.st !== 'found') return;
        if (Math.hypot(sk.x - q.x, sk.z - q.z) < 1.5) {
          q.st = 'jail';
          q.js = S.jc++;
          q.pop = 1;
          sound.jailed();
          bubble(q, 'jailed');
          S.shake = 0.25;
          if (q === me) {
            sound.buzz(160);
            hooks.onFlash('bad');
            toast(mods().salveTodosRule ? 'Você foi pego! Torça para alguém bater SALVE TODOS no pique.' : 'Você foi pego antes de chegar ao pique!', 3000, 'bad');
          } else toast(`${q.nm} foi pego antes de chegar ao pique!`, 2000);
        } else if (Math.hypot(q.x, q.z) < 4.2) {
          S.jail = [];
          q.pop = 1;
          q.safe = 6;
          if (q === me) {
            me.st = 'free';
            hooks.onFlash('good');
            if (real) {
              hooks.onStat('totalSelfSaves');
              hooks.onAward('self_save', 30, 6);
            }
          } else assign(q);
          sound.selfSave();
          bubble(q, 'saved');
          burst(q.x, q.z, CONFETTI, 14, 4);
          toast(q === me ? 'Você se salvou no pique! A sequência zerou — você tem 6 s para se esconder de novo.' : `${q.nm} se salvou no pique! A sequência zerou.`, q === me ? 3000 : 2400, q === me ? 'good' : 'info');
        }
      });
    }

    /* pistas */
    spots.forEach((s, i) => {
      if (s.wob > 0) {
        s.wob -= dt;
        s.m.rotation.z = s.wob > 0 ? Math.sin(s.wob * 40) * 0.12 : 0;
      }
      if (s.mk) s.mk.position.y = 2.2 + Math.sin(S.time * 3 + i) * 0.09;
    });
    if (S.ph === 'search' && real) {
      S.clue -= dt;
      if (S.clue <= 0) {
        S.clue = R(6, 9);
        const c = spots.filter((s) => s.hider && s.hider.hid && !s.done && s.hider !== me);
        if (c.length) {
          const s = c[Math.floor(Math.random() * c.length)];
          s.wob = 1.4;
          if (Math.hypot(s.x - me.x, s.z - me.z) < 26 && S.sk === 0) toast('Algo se mexeu por perto…', 1500);
        }
      }
    }

    /* cães */
    dogs.forEach((d, i) => {
      if (d.friend > 0) d.friend = Math.max(0, d.friend - dt);
      const heart = d.m.userData.heart as THREE.Mesh;
      const tail = d.m.userData.tail as THREE.Group;
      heart.visible = d.friend > 0;
      if (heart.visible) heart.position.y = 1.5 + Math.sin(now * 0.008) * 0.1;
      tail.rotation.y = Math.sin(now * (d.friend > 0 ? 0.03 : 0.008) + i) * (d.friend > 0 ? 0.9 : 0.3);
      d.w -= dt;
      let moving = false;
      if (d.w <= 0) {
        moving = true;
        if (nav(d, d.tx, d.tz, d.friend > 20 ? 4.2 : 2.6, dt)) {
          [d.tx, d.tz] = N.freePoint(-30, 30, -30, 30);
          d.w = R(0.5, 3);
        }
      }
      d.cd -= dt;
      if (d.cd <= 0 && S.ph === 'search') {
        const c = spots.filter((s) => s.hider && s.hider.hid && !s.done && Math.hypot(s.x - d.x, s.z - d.z) < 16 && !(d.friend > 0 && s.hider === me));
        if (c.length) {
          d.cd = R(14, 22);
          d.w = 3;
          c[0].hot = true;
          const v = cl(1 - Math.hypot(d.x - me.x, d.z - me.z) / 45, 0.1, 1);
          sound.bark(v);
          ping(d.x, d.z, 0xf0b958, 15);
          if ((S.sk === 0 && v > 0.2) || S.tut) toast(`🐕 Au! O ${d.name} farejou alguém na área.`, 2200, 'warn');
        } else d.cd = 3;
      }
      d.m.position.set(d.x, moving ? Math.abs(Math.sin(now * 0.016 + i)) * 0.07 : 0, d.z);
      if (moving) d.m.rotation.y = lerpAngle(d.m.rotation.y, d.a, 1 - Math.exp(-dt * 8));
    });

    /* bola */
    if (ball.cd > 0) ball.cd -= dt;
    const bv = Math.hypot(ball.vx, ball.vz);
    if (bv > 0.05) {
      let nx = ball.x + ball.vx * dt;
      let nz = ball.z + ball.vz * dt;
      if (hit(nx, ball.z, 0.3) || Math.abs(nx) > 56) {
        ball.vx *= -0.55;
        nx = ball.x;
      }
      if (hit(ball.x, nz, 0.3) || Math.abs(nz) > 56) {
        ball.vz *= -0.55;
        nz = ball.z;
      }
      ball.x = nx;
      ball.z = nz;
      const k = Math.exp(-2.4 * dt);
      ball.vx *= k;
      ball.vz *= k;
      ballM.roll.rotation.x += ball.vz * dt * 2.6;
      ballM.roll.rotation.z -= ball.vx * dt * 2.6;
    }
    ballM.g.position.set(ball.x, bv > 2 ? Math.abs(Math.sin(now * 0.02)) * 0.16 : 0, ball.z);

    /* ondas sonoras e partículas */
    for (let i = pings.length - 1; i >= 0; i--) {
      const pw = pings[i];
      pw.r += dt * 11;
      pw.m.scale.set(pw.r, pw.r, 1);
      const mat = pw.m.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.85 * (1 - pw.r / pw.max));
      if (pw.r >= pw.max) {
        sc.remove(pw.m);
        mat.dispose();
        pings.splice(i, 1);
      }
    }
    for (const f of fx) {
      if (!f.m.visible) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.m.visible = false;
        continue;
      }
      f.vy -= f.g * dt;
      f.m.position.x += f.vx * dt;
      f.m.position.y += f.vy * dt;
      f.m.position.z += f.vz * dt;
      if (f.m.position.y < 0.12) {
        f.m.position.y = 0.12;
        f.vy *= -0.35;
      }
      const k = f.life / f.max;
      f.m.scale.setScalar(f.s1 + (f.s0 - f.s1) * k);
      f.mat.opacity = Math.min(1, k * 1.6) * 0.9;
    }

    /* feira */
    shop.forEach((s, i) => {
      s.w -= dt;
      const moving = s.w <= 0;
      if (moving && nav(s, s.tx, s.tz, 1.6, dt)) {
        [s.tx, s.tz] = N.freePoint(-8, 8, -8, -4);
        s.w = R(1, 4);
      }
      s.m.position.set(s.x, moving ? Math.abs(Math.sin(now * 0.01 + i)) * 0.05 : 0, s.z);
      if (moving) s.m.rotation.y = lerpAngle(s.m.rotation.y, s.a, 1 - Math.exp(-dt * 8));
    });
    vend.forEach((v, i) => (v.position.y = Math.abs(Math.sin(now * 0.003 + i)) * 0.06));

    /* eventos de rua + cobertura móvel */
    if (active && real) {
      evT -= dt;
      if (evT <= 0) {
        evT = R(32, 48);
        spawnEv();
      }
    }
    let nearVendor = false;
    for (let i = evs.length - 1; i >= 0; i--) {
      const e = evs[i];
      e.m.position.x += e.dir * e.sp * dt;
      const dist = Math.hypot(e.m.position.x - me.x, e.m.position.z - me.z);
      if (dist < 3.2) nearVendor = true;
      e.snd -= dt;
      if (e.snd <= 0) {
        e.snd = e.ty === 0 ? 4.5 : e.ty === 1 ? 5 : 9;
        const v = cl(1 - dist / 50, 0.08, 1);
        if (e.ty === 0) sound.jingle(v);
        else if (e.ty === 1) sound.horn(v);
        else sound.seq([784, 880, 784], 'sine', 0.04 * v, 0.2);
      }
      if (Math.abs(e.m.position.x) > 70) {
        sc.remove(e.m);
        disposeTree(e.m);
        evs.splice(i, 1);
      }
    }
    const cover = nearVendor && mods().mobileVendorCover && S.sk !== 0 && S.ph === 'search' && !me.hid && me.st === 'free';
    if (cover && !S.cover && real) hooks.onAward('vendor_stealth', 25, 5);
    S.cover = cover;

    /* jogador */
    const can = me.st === 'free' || me.st === 'found' || (S.sk === 0 && S.ph === 'search');
    let ix = joy.x + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let iz = joy.z + (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    const mg = Math.hypot(ix, iz);
    if (mg > 1) {
      ix /= mg;
      iz /= mg;
    }
    const y = S.yaw;
    const dx = ix * Math.cos(y) + iz * Math.sin(y);
    const dz = -ix * Math.sin(y) + iz * Math.cos(y);
    const mv = can && !me.hid && mg > 0.15 && !(S.tut && Tut.panel);
    const wants = !!(keys.ShiftLeft || keys.ShiftRight || keys.Space || S.sprintHeld);
    S.sprinting = mv && wants && S.stamina > 4;
    if (S.sprinting) {
      S.stamina = Math.max(0, S.stamina - dt * 26);
      S.dustCd -= dt;
      if (S.dustCd <= 0) {
        S.dustCd = 0.1;
        emit(me.x + R(-0.25, 0.25), 0.2, me.z + R(-0.25, 0.25), 0xe6dec8, 0, 0.7, 0, 0.45, 0, 1, 2.4);
      }
    } else S.stamina = Math.min(100, S.stamina + dt * (mv ? 14 : 22));
    if (mv) {
      const s = (S.sprinting ? 9.4 : 6) * Math.min(1, mg) * dt;
      let nx = me.x + dx * s;
      let nz = me.z + dz * s;
      if (!hit(me.x, me.z)) {
        if (hit(nx, me.z)) nx = me.x;
        if (hit(me.x, nz)) nz = me.z;
      }
      me.x = cl(nx, -60, 60);
      me.z = cl(nz, -60, 60);
      me.a = Math.atan2(dx, dz);
      if (mods().dogTreatsAndBall && ball.cd <= 0 && Math.hypot(ball.x - me.x, ball.z - me.z) < 0.95) kickBall(dx, dz, S.sprinting ? 15 : 11);
    }
    if (me.st === 'jail') {
      const an = 1.2 + (me.js || 0) * 0.5;
      me.x = Math.cos(an) * 5.4;
      me.z = Math.sin(an) * 5.4;
    }
    placeChar(me, mv ? Math.abs(Math.sin(now * (S.sprinting ? 0.018 : 0.012))) * 0.1 : 0, S.sprinting ? 0.2 : mv ? 0.08 : 0, dt);

    /* esconderijo mais próximo */
    let best = 2.8;
    let near: Spot | null = null;
    if ((S.sk === 0 ? S.ph === 'search' : true) && !me.hid && me.st !== 'jail' && me.st !== 'found' && S.ph !== 'over') {
      for (const s of spots) {
        const d = Math.hypot(s.x - me.x, s.z - me.z);
        if (d < best) {
          best = d;
          near = s;
        }
      }
    }
    S.near = near;
    NR.visible = !!near && !S.tut && !(S.sk === 0 && near.done);
    if (near) {
      NR.position.set(near.x, 0.18, near.z);
      NR.scale.setScalar(1 + Math.sin(S.time * 7) * 0.06);
    }

    /* pique pulsa quando há corrida ou resgate possível */
    const drama = S.ph === 'search' && (P.some((p) => p.st === 'found' || p.st === 'rescue') || (S.sk !== 0 && jailed > 0 && me.st === 'free'));
    W.ring.scale.setScalar(drama ? 1 + Math.sin(S.time * 8) * 0.035 : 1);
    W.ringMat.color.setHex(drama && Math.sin(S.time * 8) > 0.4 ? 0xfff3b0 : 0xffd54f);

    /* câmera */
    if (!S.tut) {
      const lock = S.sk === 0 && S.ph === 'count';
      const want = (lock ? 26 : 12 * S.zoom) * (cam.aspect < 1 ? 1.1 : 1);
      // Colisão da câmera com as casas (paredes + telhado inclinado). Se a linha jogador→câmera
      // bate numa casa, primeiro a câmera SOBE por cima do telhado; só em último caso aproxima.
      let pit = lock ? 0.95 : S.pit;
      let d = want;
      let blocked = false;
      if (!lock) {
        d = clearDist(pit, y, want);
        for (let i = 0; i < 7 && d < Math.min(want, 7) && pit < 1.38; i++) {
          blocked = true;
          pit = Math.min(1.4, pit + 0.15);
          d = clearDist(pit, y, want);
        }
        d = Math.max(d, 1.6);
        const k = 1 - Math.exp(-dt * (blocked ? 14 : 4));
        S.camD += (d - S.camD) * (d < S.camD ? 1 - Math.exp(-dt * 16) : k);
        S.camPit += (pit - S.camPit) * k;
        d = S.camD;
        pit = S.camPit;
      }
      const cp = Math.cos(pit);
      cam.position.lerp(tv.set(me.x + Math.sin(y) * d * cp, 2 + d * Math.sin(pit), me.z + Math.cos(y) * d * cp), 1 - Math.exp(-dt * (blocked ? 12 : 5)));
      if (S.shake > 0) {
        S.shake = Math.max(0, S.shake - dt);
        cam.position.x += R(-1, 1) * S.shake * 0.6;
        cam.position.y += R(-1, 1) * S.shake * 0.6;
      }
      cam.lookAt(me.x, 1, me.z);
      // copas de árvore entre a câmera e o jogador ficam translúcidas
      const cx = cam.position.x;
      const cyy = cam.position.y;
      const cz = cam.position.z;
      const vx = me.x - cx;
      const vy = 1 - cyy;
      const vz = me.z - cz;
      const vl = vx * vx + vy * vy + vz * vz || 1;
      for (const c of W.canopies) {
        const t = cl(((c.x - cx) * vx + (c.y - cyy) * vy + (c.z - cz) * vz) / vl, 0, 1);
        const dd = Math.hypot(c.x - (cx + vx * t), c.y - (cyy + vy * t), c.z - (cz + vz * t));
        const target = dd < c.r * 1.15 ? 0.22 : 1;
        c.mat.opacity += (target - c.mat.opacity) * (1 - Math.exp(-dt * 9));
      }
    }
  }

  /* ----------------------------------------------------- balões de fala */
  const bubbleEls = new Map<number, HTMLDivElement>();
  const bv3 = new THREE.Vector3();
  function clearBubbles() {
    bubbleEls.forEach((el) => el.remove());
    bubbleEls.clear();
  }
  function updBubbles() {
    const layer = refs.bubbles.current;
    if (!layer) return;
    const on = mods().speechBubbles && S.ph !== 'idle';
    for (const p of P) {
      let el = bubbleEls.get(p.id);
      if (!on || p.bubbleTimer <= 0 || !p.bubbleText || !(p.m.visible || p === me)) {
        if (el) {
          el.remove();
          bubbleEls.delete(p.id);
        }
        continue;
      }
      if (!el) {
        el = document.createElement('div');
        el.className = 'tt-bubble';
        layer.appendChild(el);
        bubbleEls.set(p.id, el);
      }
      if (el.dataset.t !== p.bubbleText) {
        el.dataset.t = p.bubbleText;
        el.textContent = '';
        const dot = document.createElement('i');
        dot.style.background = p.colorHex;
        const nm = document.createElement('b');
        nm.textContent = p.nm + ':';
        el.append(dot, nm, document.createTextNode(' ' + p.bubbleText));
      }
      bv3.set(p.x, 2.35, p.z).project(cam);
      if (bv3.z > 1 || Math.abs(bv3.x) > 1.15 || Math.abs(bv3.y) > 1.15) {
        el.style.opacity = '0';
        continue;
      }
      el.style.opacity = String(Math.min(1, p.bubbleTimer * 3));
      el.style.transform = `translate(${((bv3.x * 0.5 + 0.5) * cw).toFixed(1)}px,${((-bv3.y * 0.5 + 0.5) * ch).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  /* -------------------------------------------------------------- minimapa */
  function drawMinimap() {
    const cv = refs.minimap.current;
    if (!cv) return;
    const css = cv.clientWidth;
    if (css < 8) return;
    const Wp = Math.round(css * Math.min(window.devicePixelRatio || 1, 2));
    if (cv.width !== Wp) {
      cv.width = Wp;
      cv.height = Wp;
    }
    const c = cv.getContext('2d');
    if (!c) return;
    const sk = P[S.sk];
    const iAmSeeker = S.sk === 0;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, Wp, Wp);
    c.save();
    c.beginPath();
    c.arc(Wp / 2, Wp / 2, Wp / 2 - 1, 0, TAU);
    c.clip();
    c.fillStyle = '#0d1a10';
    c.fillRect(0, 0, Wp, Wp);
    c.translate(Wp / 2, Wp / 2);
    c.rotate(S.yaw); // "para cima" no mapa = para onde a câmera olha
    const k = Wp / 2 / 62;
    c.scale(k, k);
    const dot = (x: number, z: number, r: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, z, r, 0, TAU);
      c.fill();
    };
    c.fillStyle = S.tod === 2 ? '#14261a' : '#1f4024';
    c.fillRect(-62, -62, 124, 124);
    c.fillStyle = '#3b4248';
    c.fillRect(-4, -62, 8, 124);
    c.fillRect(-62, -4, 124, 8);
    dot(0, 0, 12, '#6f6853');
    c.fillStyle = '#7c6552';
    for (const h of W.houses) c.fillRect(h.x - 4, h.z - 3.5, 8, 7);
    c.strokeStyle = '#ffd54f';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, 4.1, 0, TAU);
    c.stroke();
    for (const p of pings) {
      c.strokeStyle = p.col;
      c.globalAlpha = Math.max(0, 1 - p.r / p.max);
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(p.x, p.z, p.r, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const s of spots) {
      // o mapa só destaca o que também dá para ver na cena (balanço por perto); o faro do cão NÃO entrega o lugar
      const wob = s.wob > 0 && Math.hypot(s.x - me.x, s.z - me.z) < 26;
      if (me.spot === s) dot(s.x, s.z, 2.8, '#8fd66f');
      else if (wob) dot(s.x, s.z, 2.6, '#f0b958');
      else if (s.done) dot(s.x, s.z, 1.3, '#5b626b');
      else dot(s.x, s.z, 1.6, '#86ab7d');
    }
    for (const d of dogs) dot(d.x, d.z, 2, '#d28b4c');
    dot(ball.x, ball.z, 1.5, '#ffffff');
    for (const p of P) if (p.st === 'jail') dot(p.x, p.z, 1.5, '#ff7a6b');
    if (!iAmSeeker && (S.ph === 'count' || S.ph === 'search')) {
      if (S.ph === 'search') {
        const ang = Math.PI / 2 - sk.a;
        c.fillStyle = 'rgba(255,122,107,.26)';
        c.beginPath();
        c.moveTo(sk.x, sk.z);
        c.arc(sk.x, sk.z, 11, ang - 0.9, ang + 0.9);
        c.closePath();
        c.fill();
      }
      dot(sk.x, sk.z, 2.8, '#ff7a6b');
    }
    c.save();
    c.translate(me.x, me.z);
    c.rotate(Math.PI / 2 - me.a);
    c.fillStyle = iAmSeeker ? '#f0b958' : '#8fd66f';
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(4.4, 0);
    c.lineTo(-3, 3);
    c.lineTo(-1.4, 0);
    c.lineTo(-3, -3);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    c.restore();
    // norte
    const r = Wp / 2 - Wp * 0.085;
    c.fillStyle = 'rgba(240,247,234,.85)';
    c.font = `700 ${Math.round(Wp * 0.1)}px sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('N', Wp / 2 + Math.sin(S.yaw) * r, Wp / 2 - Math.cos(S.yaw) * r);
  }

  /* ------------------------------------------------------------------ HUD */
  let lastHud: HudState = { ...INITIAL_HUD };
  function pushHud() {
    const sk = P[S.sk];
    const ceilT = Math.max(0, Math.ceil(S.t));
    const n = S.near;
    const jailed = prisoners().length;
    const search = S.ph === 'search';
    const inTut = !!S.tut && Tut.panel;
    let thermal = 0;
    if (search) {
      let minD = 999;
      if (S.sk === 0) {
        for (const s of spots) if (s.hider && s.hider.hid && !s.done) minD = Math.min(minD, Math.hypot(s.x - me.x, s.z - me.z));
      } else minD = Math.hypot(sk.x - me.x, sk.z - me.z);
      thermal = minD < 9 ? 3 : minD < 18 ? 2 : minD < 30 ? 1 : 0;
    }
    const ep = Tut.ep;
    const h: HudState = {
      phase: S.ph,
      phaseText: S.prac
        ? 'PRÁTICA'
        : S.tut
        ? 'TUTORIAL'
        : S.ph === 'count'
        ? S.sk
          ? 'ESCONDA-SE!'
          : 'CONTAGEM'
        : search
        ? S.sk === 0
          ? 'PROCURANDO'
          : me.st === 'jail'
          ? 'PRESO NO PIQUE'
          : me.st === 'found'
          ? 'CORRA PRO PIQUE!'
          : me.hid
          ? 'ESCONDIDO'
          : 'À VISTA!'
        : S.ph === 'over'
        ? 'FIM DA RODADA'
        : '—',
      timeLeft: ceilT > 900 ? 0 : ceilT,
      seekerIdx: S.sk,
      seekerName: sk.nm,
      seq: S.jail.length,
      prisoners: jailed,
      tod: S.tod,
      todLabel: TOD[S.tod].label,
      big: S.ph === 'count' && S.sk === 0 && ceilT <= 5 && ceilT > 0 && !S.tut && !S.prac ? String(ceilT) : '',
      canSkip: S.sk === 0 && S.ph === 'count' && !S.tut && !S.prac,
      actVisible: (!!n || me.hid) && S.ph !== 'idle' && S.ph !== 'over',
      actLabel: me.hid ? 'SAIR' : S.sk === 0 ? (n && n.done ? 'JÁ VERIFICADO' : 'INSPECIONAR') : 'ESCONDER-SE',
      actDim: !me.hid && S.sk === 0 && !!n && n.done,
      canSalve: mods().salveTodosRule && search && S.sk !== 0 && me.st === 'free' && !me.hid && jailed > 0 && Math.hypot(me.x, me.z) < 5.2 && !S.tut && !S.prac,
      nearDog: mods().dogTreatsAndBall && (S.ph === 'count' || search) && me.st !== 'jail' && dogs.some((d) => d.friend <= 0 && Math.hypot(d.x - me.x, d.z - me.z) < 5.5),
      nearBall: mods().dogTreatsAndBall && (S.ph === 'count' || search) && !me.hid && me.st !== 'jail' && Math.hypot(ball.x - me.x, ball.z - me.z) < 4.2,
      stamina: Math.round(S.stamina / 2) * 2,
      sprinting: S.sprinting,
      cover: S.cover,
      sonarCd: Math.ceil(S.sonarCd),
      whistleCd: Math.ceil(S.whistleCd),
      meState: me.st,
      meHidden: me.hid,
      thermal,
      tut: inTut,
      tutIdx: Tut.i,
      tutTitle: ep ? ep.n : '',
      tutScene: Tut.si,
      tutScenes: ep ? ep.s.length : 0,
      tutText: ep ? ep.s[Tut.si]?.t || '' : '',
      tutDur: ep ? ep.s[Tut.si]?.d || 0 : 0,
      tutPaused: Tut.pz,
      prac: !!S.prac,
      pracStep: Prac.i,
      pracSteps: PR.length,
      pracText: PR[Prac.i]?.t || '',
      paused: S.paused,
    };
    const keysH = Object.keys(h) as (keyof HudState)[];
    if (keysH.some((kk) => h[kk] !== lastHud[kk])) {
      lastHud = h;
      hooks.onHud(h);
    }
  }

  /* ----------------------------------------------------------------- loop */
  let last = performance.now();
  let raf = 0;
  let hudAcc = 1;
  let fAcc = 0;
  let fN = 0;
  let disposed = false;
  function loop(n: number) {
    if (disposed) return;
    raf = requestAnimationFrame(loop);
    const raw = (n - last) / 1000;
    const dt = Math.min(raw, 0.06);
    last = n;
    if (S.lost || document.hidden) return;

    // qualidade adaptativa: se o aparelho não segura ~40 fps, reduz a resolução interna
    if (!fixedQuality && raw < 0.5) {
      fAcc += raw;
      fN++;
      if (fN >= 90) {
        const fps = fN / fAcc;
        fAcc = 0;
        fN = 0;
        const next = fps < 24 && quality > 0.75 ? Math.max(0.75, quality - 0.5) : fps < 40 && quality > 1 ? Math.max(1, quality - 0.5) : quality;
        if (next !== quality) {
          quality = next;
          rd.setPixelRatio(quality);
        }
      }
    }

    if (S.ph !== 'idle') {
      if (!S.paused && !(S.tut && Tut.pz)) {
        upd(dt);
        if (S.tut) Tut.upd(dt);
        if (S.prac) Prac.upd(dt);
      }
    } else {
      const t = n * 1e-4;
      cam.position.set(Math.sin(t) * 45, 22, Math.cos(t) * 45);
      cam.lookAt(0, 0, 0);
      P.forEach((p, i) => (p.m.position.y = Math.abs(Math.sin(n * 0.004 + i * 0.9)) * 0.14));
      vend.forEach((v, i) => (v.position.y = Math.abs(Math.sin(n * 0.003 + i)) * 0.06));
      if (W.fireflies.visible) W.updateFireflies(n * 0.001);
    }
    updBubbles();
    hudAcc += dt;
    if (hudAcc >= 0.09) {
      hudAcc = 0;
      pushHud();
      if (S.ph !== 'idle') drawMinimap();
    }
    rd.render(sc, cam);
  }

  /* -------------------------------------------------------------- entrada */
  const JR = 46;
  let joyId = -1;
  let jcx = 0;
  let jcy = 0;
  const camPts = new Map<number, { x: number; y: number }>();
  let pinchD = 0;

  function joyMove(e: PointerEvent) {
    const x = e.clientX - jcx;
    const yy = e.clientY - jcy;
    const l = Math.min(1, Math.hypot(x, yy) / JR);
    const a = Math.atan2(yy, x);
    joy.x = Math.cos(a) * l;
    joy.z = Math.sin(a) * l;
    const k = refs.joyKnob.current;
    if (k) k.style.transform = `translate(${(joy.x * JR * 0.8).toFixed(1)}px,${(joy.z * JR * 0.8).toFixed(1)}px)`;
  }
  function joyStart(e: PointerEvent): boolean {
    const base = refs.joyBase.current;
    if (!base || (S.tut && Tut.panel) || S.paused) return false;
    base.style.transform = '';
    const r = base.getBoundingClientRect();
    if (r.width < 4) return false;
    const hx = r.left + r.width / 2;
    const hy = r.top + r.height / 2;
    const inBase = Math.hypot(e.clientX - hx, e.clientY - hy) < r.width / 2 + 16;
    // toque: joystick flutuante — nasce onde o polegar encostar na metade esquerda
    const inZone = e.pointerType !== 'mouse' && e.clientX < cw * 0.5 && e.clientY > ch * 0.3;
    if (!inBase && !inZone) return false;
    joyId = e.pointerId;
    if (inBase) {
      jcx = hx;
      jcy = hy;
    } else {
      jcx = cl(e.clientX, r.width / 2 + 6, cw * 0.5);
      jcy = cl(e.clientY, r.height / 2 + 6, ch - r.height / 2 - 6);
      base.style.transform = `translate(${(jcx - hx).toFixed(1)}px,${(jcy - hy).toFixed(1)}px)`;
    }
    base.classList.add('on');
    joyMove(e);
    return true;
  }
  function joyEnd() {
    joyId = -1;
    joy.x = joy.z = 0;
    const base = refs.joyBase.current;
    const k = refs.joyKnob.current;
    if (base) {
      base.style.transform = '';
      base.classList.remove('on');
    }
    if (k) k.style.transform = '';
  }
  const pinchDist = () => {
    const [a, b] = [...camPts.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const onDown = (e: PointerEvent) => {
    sound.init();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ponteiro já liberado */
    }
    if (joyId < 0 && joyStart(e)) return;
    camPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (camPts.size === 2) pinchD = pinchDist();
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId === joyId) {
      joyMove(e);
      return;
    }
    const c = camPts.get(e.pointerId);
    if (!c) return;
    if (camPts.size >= 2) {
      c.x = e.clientX;
      c.y = e.clientY;
      const d = pinchDist();
      if (pinchD > 0 && d > 0) S.zoom = cl((S.zoom * pinchD) / d, 0.6, 1.7);
      pinchD = d;
      return;
    }
    S.yaw -= (e.clientX - c.x) * 0.006;
    S.pit = cl(S.pit + (e.clientY - c.y) * 0.004, 0.25, 1.1);
    c.x = e.clientX;
    c.y = e.clientY;
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId === joyId) joyEnd();
    camPts.delete(e.pointerId);
    pinchD = 0;
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    S.zoom = cl(S.zoom + e.deltaY * 0.001, 0.6, 1.7);
  };
  const noMenu = (e: Event) => e.preventDefault();

  const api: EngineApi = {
    episodes: EP.map((e) => ({ n: e.n, icon: e.icon, scenes: e.s.length, secs: Math.round(e.s.reduce((a, s) => a + s.d, 0)) })),
    startMatch,
    goHome,
    skipCount: () => {
      if (S.ph !== 'count') return;
      S.t = Math.min(S.t, 0.05);
      // "Avançar" a contagem: quem ainda corria termina de chegar ao esconderijo.
      // (Antes o procurador via todo mundo no meio da praça e a rodada acabava na hora.)
      P.forEach((p, i) => {
        if (i && p.st === 'run' && p.spot) {
          p.x = p.spot.x;
          p.z = p.spot.z + (p.spot.part ? 0.8 : 0);
        }
      });
    },
    act,
    salveTodos: () => {
      sound.init();
      if (mods().salveTodosRule && S.ph === 'search' && S.sk !== 0 && me.st === 'free' && !me.hid && prisoners().length > 0 && Math.hypot(me.x, me.z) < 5.4) salveTodos(me);
    },
    cycleTod: (force) => {
      setTod(force !== undefined ? force : S.tod + 1);
      pushHud();
    },
    setSprint: (on) => {
      S.sprintHeld = on;
    },
    whistle: () => {
      sound.init();
      if (S.whistleCd > 0 || S.ph !== 'search' || S.sk === 0 || me.st === 'jail' || S.paused) return;
      S.whistleCd = 6;
      sound.whistle();
      ping(me.x, me.z, 0x8fd66f, 18);
      bubble(me, 'taunt');
      hooks.onAward('cheeky_whistle', 25, 5);
      toast('🎵 Fiu-fiu! Você provocou o procurador (+25 XP de ousadia).', 2200, 'good');
      const nearSpots = spots.filter((s) => !s.done && Math.hypot(s.x - me.x, s.z - me.z) < 16);
      if (nearSpots.length) nearSpots[Math.floor(Math.random() * nearSpots.length)].hot = true;
    },
    sonar: () => {
      sound.init();
      if (S.sonarCd > 0 || S.ph !== 'search' || S.sk !== 0 || S.paused) return;
      S.sonarCd = 7;
      sound.sonarPulse();
      ping(me.x, me.z, 0x6bb8ff, 22);
      const occ = spots
        .filter((s) => s.hider && s.hider.hid && !s.done && s.hider !== me)
        .sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
      if (occ.length) {
        const c = occ[0];
        const dist = Math.hypot(c.x - me.x, c.z - me.z);
        if (dist < 26) {
          c.wob = 2;
          ping(c.x, c.z, 0xf0b958, 9);
        }
        toast(dist < 10 ? '🔥🔥🔥 PELANDO! Tem alguém bem pertinho!' : dist < 20 ? '🔥 QUENTE! Algo se mexeu a poucos metros.' : dist < 32 ? '🌤️ MORNO… o som veio de mais longe.' : '❄️ FRIO! Ninguém por perto.', 2400, dist < 20 ? 'warn' : 'info');
      } else toast('❄️ Tudo quieto por aqui…', 1500);
    },
    feedDog: () => {
      sound.init();
      if (S.paused) return;
      const d = dogs.find((q) => q.friend <= 0 && Math.hypot(q.x - me.x, q.z - me.z) < 6);
      if (!d) return;
      befriend(d);
      if (S.sk === 0) {
        d.cd = 0.6; // amigo do procurador: fareja a área na hora
        d.tx = d.x;
        d.tz = d.z;
        toast(`🦴 ${d.name} adorou o biscoito e vai farejar a área pra você!`, 2600, 'good');
      } else toast(`🦴 ${d.name} virou seu amigo: não te dedura e vai farejar longe daqui!`, 2800, 'good');
      hooks.onAward('caramelo_friend', 20, 4);
    },
    kickBall: () => {
      sound.init();
      if (S.paused || me.hid || me.st === 'jail') return;
      const dx = ball.x - me.x;
      const dz = ball.z - me.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 4.6) return;
      kickBall((dx / d) * 0.75 + Math.sin(me.a) * 0.25, (dz / d) * 0.75 + Math.cos(me.a) * 0.25, 22);
      hooks.onAward('gol_praca', 20, 4);
      toast(S.sk !== 0 && S.ph === 'search' ? '⚽ Chutão! O procurador foi conferir o barulho.' : '⚽ Chutão na bola!', 2200, 'good');
    },
    spawnVendor: () => {
      spawnEv();
    },
    demoSalveTodos: () => {
      startMatch(1);
      S.ph = 'search';
      S.t = 140;
      [P[2], P[3]].forEach((p) => {
        if (p.spot) p.spot.hider = null;
        p.spot = null;
        pego(p);
      });
      P[1].x = 24;
      P[1].z = 22;
      P[1].a = 0.8;
      me.x = -7;
      me.z = -6;
      toast('🚨 Malu e Dudu estão presos! Corra até o círculo amarelo e toque em SALVE TODOS.', 4200, 'warn');
    },
    startEpisode: (i) => {
      sound.init();
      Tut.start(i);
    },
    tutPause: () => {
      Tut.pz = !Tut.pz;
      pushHud();
    },
    tutRepeat: () => Tut.start(Tut.i),
    tutNext: () => Tut.go(Tut.si + 1),
    tutToMenu: () => Tut.toMenu(),
    tutClose: () => {
      if (S.tut || S.prac || S.ph === 'idle') goHome();
      else hooks.onOverlay('none');
    },
    startPractice: () => {
      sound.init();
      Prac.start();
    },
    pracSkip: () => {
      if (Prac.i >= PR.length - 1) Prac.exit(true);
      else Prac.go(Prac.i + 1);
    },
    pracExit: (play) => Prac.exit(play),
    setPaused: (on) => {
      S.paused = on;
      if (on) {
        joyEnd();
        S.sprintHeld = false;
        for (const k in keys) keys[k] = false;
      }
      pushHud();
    },
    refreshModifiers: () => {
      setTod(S.tod);
      if (!mods().speechBubbles) clearBubbles();
    },
    getCharStates: () => P.map((p) => p.st),
  };

  // Gancho para testes automatizados e depuração: só existe com ?debug=1 na URL.
  const dbg = { clips: 0 };
  if (/[?&]debug=1/.test(window.location.search)) {
    (window as unknown as Record<string, unknown>).__tt = {
      S,
      me,
      P,
      spots,
      dogs,
      ball,
      api,
      cam,
      houses: W.houses,
      info: rd.info,
      quality: () => quality,
      nav,
      navStats: N.stats,
      blockedAt: N.blockedAt,
      pickSpot: (p: Char, free: Spot[]) => pickSpot(p, free, brain),
      /** avança a simulação sem renderizar (testes de estabilidade) */
      sim: (seconds: number) => {
        for (let i = 0, n = Math.round(seconds * 30); i < n; i++) {
          upd(1 / 30);
          if (S.tut) Tut.upd(1 / 30);
          if (S.prac) Prac.upd(1 / 30);
          // conta, quadro a quadro, NPC em movimento dentro de uma casa (deve ser sempre zero)
          for (const p of P) {
            if (p === me || !(p.st === 'run' || p.st === 'found' || p.st === 'rescue' || p.st === 'seek')) continue;
            for (const h of W.houses) if (Math.abs(p.x - h.x) < h.hw - 0.3 && Math.abs(p.z - h.z) < h.hd - 0.3) dbg.clips++;
          }
          for (const d of dogs) for (const h of W.houses) if (Math.abs(d.x - h.x) < h.hw - 0.3 && Math.abs(d.z - h.z) < h.hd - 0.3) dbg.clips++;
        }
      },
      dbg,
      solids,
    };
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
    if (S.ph !== 'idle' && /^(Arrow|Space)/.test(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat || S.paused || S.ph === 'idle' || (S.tut && Tut.panel)) return;
    if (e.code === 'KeyE') act();
    else if (e.code === 'KeyQ') (S.sk === 0 ? api.sonar : api.whistle)();
    else if (e.code === 'KeyF') api.salveTodos();
    else if (e.code === 'KeyG') api.feedDog();
    else if (e.code === 'KeyB') api.kickBall();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys[e.code] = false;
  };
  const onBlur = () => {
    for (const k in keys) keys[k] = false;
    S.sprintHeld = false;
    if (joyId >= 0) joyEnd();
    camPts.clear();
  };
  const onResize = () => {
    cw = window.innerWidth;
    ch = window.innerHeight;
    rd.setSize(cw, ch, false);
    fitCamera();
  };
  const onVis = () => {
    last = performance.now();
    if (document.hidden) {
      onBlur();
      sound.suspend();
    } else sound.resume();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    S.lost = true;
    hooks.onContext(true);
  };
  const onRestored = () => {
    S.lost = false;
    last = performance.now();
    hooks.onContext(false);
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', noMenu);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  document.addEventListener('visibilitychange', onVis);

  sound.startAmbientLoop(() => ({ active: S.ph !== 'idle' && !S.paused && !document.hidden, tod: S.tod }));
  setTod(0);
  poseIdle();
  raf = requestAnimationFrame(loop);

  return {
    api,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      sound.stopAmbientLoop();
      clearBubbles();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', noMenu);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('visibilitychange', onVis);
      disposeTree(sc, true); // geometrias + materiais próprios (partículas, copas, anéis…)
      pings.forEach((p) => (p.m.material as THREE.Material).dispose());
      mkGeo.dispose();
      mkGrey.dispose();
      mkGold.dispose();
      pingGeo.dispose();
      rd.dispose();
    },
  };
}
