import * as THREE from 'three';
import type { NpcArchetype, NeighborhoodChallenge } from '../data/gameIdeas';
import type { MinimapSnapshot } from '../components/MinimapRadar';

export interface SolidBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
  kind: 'house' | 'coreto' | 'tree' | 'stall' | 'spot';
  blocksSight: boolean;
}

export interface TreeCanopyRef {
  x: number;
  z: number;
  materials: THREE.MeshLambertMaterial[];
}

export interface SpotEntity {
  idx: number;
  x: number;
  z: number;
  m: THREE.Group;
  t: number;
  part: boolean;
  hider: CharEntity | null;
  done: boolean;
  wob: number;
  mk: THREE.Mesh | null;
  hot: boolean;
}

export interface NpcMemory {
  burnedSpotIdxs: Set<number>;       // Spots where this NPC was caught in previous/current rounds
  lastSpotIdx: number | null;        // Avoid picking exact same spot twice in a row
  lastHeardX: number;
  lastHeardZ: number;
  suspicionTimer: number;            // Seconds remaining to investigate acoustic clue
  avoidSideSign: number;             // +1 or -1 persistent local steering bias
  stuckTimer: number;
  prevX: number;
  prevZ: number;
}

export interface CharEntity {
  id: number;
  m: THREE.Group;
  x: number;
  z: number;
  a: number;
  st: string;
  spot: SpotEntity | null;
  hid: boolean;
  vis: boolean;
  nm: string;
  colorHex: string;
  archetype: NpcArchetype;
  tgt: SpotEntity | null;
  w: number;
  rl: number;
  fs?: number;
  js?: number;
  speedMult: number;
  boldness: number;
  relocateBase: number;
  savingAll?: boolean;
  bubbleText: string;
  bubbleTimer: number;
  mem: NpcMemory;
}

export interface SoundStimulus {
  x: number;
  z: number;
  radius: number;
  source: 'bark' | 'whistle' | 'ball' | 'vendor' | 'sonar';
}

export interface SpeechBubble {
  id: number;
  name: string;
  color: string;
  text: string;
  x: number;
  y: number;
}

export interface ThermalInfo {
  label: string;
  color: string;
  emoji: string;
}

export interface ActiveChallengeState {
  challenge: NeighborhoodChallenge;
  completed: boolean;
}

export interface EngineHudSnapshot {
  phaseText: string;
  phaseRaw: string;
  timeLeft: number;
  seekerIdx: number;
  seekerName: string;
  jailCount: number;
  runningToPiqueCount: number;
  todIdx: number;
  todLabel: string;
  muted: boolean;
  bigCountdown: string;
  canSkipCount: boolean;
  actButtonVisible: boolean;
  actButtonLabel: string;
  actSpotIsPartial: boolean;
  canSalveTodos: boolean;
  nearDog: boolean;
  nearBall: boolean;
  stamina: number;
  isVendorCover: boolean;
  isPlayerFound: boolean;
  isPlayerJailed: boolean;
  isPlayerHidden: boolean;
  piqueDistance: number;
  piqueCompassAngle: number;
  sonarCooldown: number;
  whistleCooldown: number;
  inTut: boolean;
  tutTitle: string;
  tutSceneLabel: string;
  tutSceneProgress: number;
  tutText: string;
  tutPaused: boolean;
  inPrac: boolean;
  pracStepIdx: number;
  pracTotalSteps: number;
  pracStepLabel: string;
  pracText: string;
  activeChallenge: ActiveChallengeState | null;
  webglLost: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (
    hud: EngineHudSnapshot,
    minimap: MinimapSnapshot,
    thermal: ThermalInfo,
    bubbles: SpeechBubble[],
    charStatuses: { id: number; state: string }[]
  ) => void;
  onToast: (text: string, ms?: number) => void;
  onCelebration: (title: string, subtitle: string, accent: string) => void;
  onAchievement: (achId: string, extraXp?: number, extraSats?: number) => void;
  onChallengeComplete: (challenge: NeighborhoodChallenge) => void;
  onTutorialEpisodeComplete: (episodeIdx: number) => void;
  onPracticeComplete: () => void;
  onStatIncrement: (field: 'totalFound' | 'totalSelfSaves' | 'totalSalveTodos' | 'roundsPlayed') => void;
  onRequestOverlay: (overlay: 'start' | 'tutMenu' | 'none') => void;
  onWebGLError: (message: string) => void;
}
