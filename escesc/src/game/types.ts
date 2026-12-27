import type * as THREE from 'three';
import type { GameModifiers } from '../data/gameIdeas';

export interface Solid {
  x: number;
  z: number;
  hw: number;
  hd: number;
}

export interface Spot {
  /** índice fixo (0–15 ficam ao lado das casas) */
  i: number;
  /** caixa de colisão deste esconderijo */
  sol: Solid;
  /** onde o procurador para para inspecionar (canto livre ao lado do esconderijo) */
  ix: number;
  iz: number;
  x: number;
  z: number;
  m: THREE.Group;
  t: number;
  part: boolean;
  hider: Char | null;
  done: boolean;
  wob: number;
  mk: THREE.Mesh | null;
  hot: boolean;
}

export interface Char {
  id: number;
  m: THREE.Group;
  x: number;
  z: number;
  a: number;
  /** idle | free | run | hide | found | jail | seek | rescue | tutx */
  st: string;
  spot: Spot | null;
  hid: boolean;
  vis: boolean;
  nm: string;
  colorHex: string;
  tgt: Spot | null;
  w: number;
  rl: number;
  fs?: number;
  js?: number;
  speedMult: number;
  boldness: number;
  relocateBase: number;
  bubbleText: string;
  bubbleTimer: number;
  pop: number;
  /** segundos de vantagem depois de se salvar no pique (não pode ser achado de vista) */
  safe: number;
  /** como escondido: esconderijos onde foi achado há pouco (rodadas restantes de lembrança) */
  burn: Map<Spot, number>;
  /** como procurador: esconderijos onde achou alguém há pouco */
  hunch: Map<Spot, number>;
  inv: { x: number; z: number; t: number } | null;
}

export interface Dog {
  name: string;
  m: THREE.Group;
  x: number;
  z: number;
  tx: number;
  tz: number;
  a: number;
  w: number;
  cd: number;
  friend: number;
}

export type ToastKind = 'info' | 'good' | 'bad' | 'warn';
export type OverlayKind = 'start' | 'tutmenu' | 'none';
export type StatKey = 'totalFound' | 'totalSelfSaves' | 'totalSalveTodos' | 'roundsPlayed';

export interface HudState {
  phase: string;
  phaseText: string;
  timeLeft: number;
  seekerIdx: number;
  seekerName: string;
  seq: number;
  prisoners: number;
  tod: number;
  todLabel: string;
  big: string;
  canSkip: boolean;
  actVisible: boolean;
  actLabel: string;
  actDim: boolean;
  canSalve: boolean;
  nearDog: boolean;
  nearBall: boolean;
  stamina: number;
  sprinting: boolean;
  cover: boolean;
  sonarCd: number;
  whistleCd: number;
  meState: string;
  meHidden: boolean;
  thermal: number;
  tut: boolean;
  tutIdx: number;
  tutTitle: string;
  tutScene: number;
  tutScenes: number;
  tutText: string;
  tutDur: number;
  tutPaused: boolean;
  prac: boolean;
  pracStep: number;
  pracSteps: number;
  pracText: string;
  paused: boolean;
}

export const INITIAL_HUD: HudState = {
  phase: 'idle',
  phaseText: '—',
  timeLeft: 30,
  seekerIdx: 0,
  seekerName: 'Você',
  seq: 0,
  prisoners: 0,
  tod: 0,
  todLabel: '☀️ Manhã',
  big: '',
  canSkip: false,
  actVisible: false,
  actLabel: 'INSPECIONAR',
  actDim: false,
  canSalve: false,
  nearDog: false,
  nearBall: false,
  stamina: 100,
  sprinting: false,
  cover: false,
  sonarCd: 0,
  whistleCd: 0,
  meState: 'idle',
  meHidden: false,
  thermal: 0,
  tut: false,
  tutIdx: 0,
  tutTitle: '',
  tutScene: 0,
  tutScenes: 0,
  tutText: '',
  tutDur: 0,
  tutPaused: false,
  prac: false,
  pracStep: 0,
  pracSteps: 0,
  pracText: '',
  paused: false,
};

export interface EpisodeInfo {
  n: string;
  icon: string;
  scenes: number;
  secs: number;
}

/** Callbacks do motor 3D para a interface React. */
export interface EngineHooks {
  onHud(h: HudState): void;
  onToast(text: string, ms?: number, kind?: ToastKind): void;
  onAward(achId: string | null, xp: number, sats: number): void;
  onStat(key: StatKey): void;
  onOverlay(o: OverlayKind): void;
  onFlash(kind: 'good' | 'bad'): void;
  onEpisodeDone(idx: number): void;
  onContext(lost: boolean): void;
  getModifiers(): GameModifiers;
}

type Ref<T> = { current: T | null };

/** Elementos de DOM que o motor atualiza direto (sem re-render do React). */
export interface EngineRefs {
  minimap: Ref<HTMLCanvasElement>;
  bubbles: Ref<HTMLDivElement>;
  joyBase: Ref<HTMLDivElement>;
  joyKnob: Ref<HTMLDivElement>;
}

export interface EngineApi {
  episodes: EpisodeInfo[];
  startMatch(seekerIdx: number): void;
  goHome(): void;
  skipCount(): void;
  act(): void;
  salveTodos(): void;
  cycleTod(force?: number): void;
  setSprint(on: boolean): void;
  whistle(): void;
  sonar(): void;
  feedDog(): void;
  kickBall(): void;
  spawnVendor(): void;
  demoSalveTodos(): void;
  startEpisode(i: number): void;
  tutPause(): void;
  tutRepeat(): void;
  tutNext(): void;
  tutToMenu(): void;
  tutClose(): void;
  startPractice(): void;
  pracSkip(): void;
  pracExit(play: boolean): void;
  setPaused(on: boolean): void;
  refreshModifiers(): void;
  getCharStates(): string[];
}
