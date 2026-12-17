import type * as THREE from 'three';

export type AttrKey = 'res' | 'per' | 'pra' | 'foc';

export interface Attrs {
  res: number;
  per: number;
  pra: number;
  foc: number;
}

export type ResourceType = 'scrap' | 'cable' | 'battery' | 'panel' | 'coolant' | 'ration';
export type CraftItemType =
  | 'conduit'
  | 'sealant'
  | 'cutter'
  | 'shield'
  | 'coremod'
  | 'visor'
  | 'nanomed'
  | 'thruster';
export type InvKey = ResourceType | 'conduit' | 'sealant' | 'nanomed';
export type PartnerMode = 'follow' | 'gather' | 'guard';

export interface SectorBiome {
  id: 'canal' | 'torre' | 'praca';
  name: string;
  code: string;
  desc: string;
  rain: number;
  hillAmp: number;
  canalAmp: number;
  perPenalty: number;
  spawns: Record<ResourceType, number>;
}

export interface Recipe {
  id: CraftItemType;
  name: string;
  icon: string;
  req: Partial<Record<InvKey, number>>;
  time: number;
  desc: string;
}

export interface ShelterStage {
  name: string;
  desc: string;
  req: Partial<Record<InvKey, number>>;
  time: number;
}

export interface Needs {
  hyd: number;
  nut: number;
  ene: number;
  tem: number;
  san: number;
  hp: number;
}

export interface Survivor {
  g: THREE.Group;
  attrs: Attrs;
  name: 'A' | 'B';
  needs: Needs;
  rest: boolean;
  moving: boolean;
  sprinting: boolean;
  gcd: number;
  actCd: number;
  comCd: number;
  walkPhase: number;
}

export interface ResNode {
  type: ResourceType;
  g: THREE.Group;
  x: number;
  z: number;
  y: number;
  uses: number;
  r: number;
}

export interface ClueNode {
  x: number;
  z: number;
  txt: string;
  found: boolean;
  mesh: THREE.Group;
  beam: THREE.Mesh;
}

export interface DroneNode {
  g: THREE.Group;
  ring: THREE.Mesh;
  eye: THREE.Mesh;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  scanRadius: number;
  alertCd: number;
}

export interface ActionState {
  type: 'gather' | 'drink' | 'eat' | 'heal' | 'clue' | 'rest' | 'build' | 'craft';
  ref?: any;
  dur: number;
  t: number;
  help?: boolean;
  label: string;
}

export interface NearTarget {
  kind: 'res' | 'water' | 'condenser' | 'clue' | 'camp' | 'partner' | 'eat';
  ref: any;
  label: string;
}

export const ATTRS: { key: AttrKey; label: string; hint: string }[] = [
  { key: 'res', label: 'Resistência', hint: 'Reduz perda de hidratação e desgaste físico' },
  { key: 'per', label: 'Percepção', hint: 'Amplia alcance de leitura e varredura do scanner' },
  { key: 'pra', label: 'Prática', hint: 'Acelera coleta, fabricação e construção em dupla' },
  { key: 'foc', label: 'Foco', hint: 'Protege a estabilidade neural no escuro e na chuva ácida' },
];

export const ICONS: Record<InvKey, string> = {
  scrap: '🔩',
  cable: '🔌',
  battery: '🔋',
  panel: '🛡️',
  coolant: '🧪',
  ration: '💊',
  conduit: '🪢',
  sealant: '💠',
  nanomed: '💉',
};

export const RES_NAMES: Record<InvKey, string> = {
  scrap: 'sucata metálica',
  cable: 'fibra óptica',
  battery: 'célula de energia',
  panel: 'placa composta',
  coolant: 'gel térmico',
  ration: 'ração sintética',
  conduit: 'chicote blindado',
  sealant: 'selante nanotérmico',
  nanomed: 'injetor nanomed',
};

export const BIOMES: SectorBiome[] = [
  {
    id: 'canal',
    name: 'Canal de Resfriamento',
    code: 'SETOR-04 // HIDRÁULICO',
    desc: 'Vala industrial inundada com condensadores ativos e cabos de fibra óptica abundantes. Escassez de células de energia.',
    rain: 0.25,
    hillAmp: 1.9,
    canalAmp: 4.4,
    perPenalty: 0,
    spawns: { scrap: 0.85, cable: 1.75, battery: 0.55, panel: 1.2, coolant: 0.65, ration: 1.1 },
  },
  {
    id: 'torre',
    name: 'Distrito da Torre Colapsada',
    code: 'SETOR-09 // CORPORATIVO',
    desc: 'Escombros íngremes de arranha-céus, alta concentração de ligas metálicas e placas compostas. Névoa densa (-1 Percepção) e chuva ácida frequente.',
    rain: 0.45,
    hillAmp: 4.3,
    canalAmp: 2.6,
    perPenalty: 1,
    spawns: { scrap: 1.8, cable: 0.75, battery: 1.15, panel: 1.5, coolant: 1.0, ration: 0.7 },
  },
  {
    id: 'praca',
    name: 'Praça Holográfica',
    code: 'SETOR-01 // NÚCLEO ABERTO',
    desc: 'Esplanada ampla e nivelada com terminais de ração sintética preservados e excelente linha de visão para rastrear sinais de extração.',
    rain: 0.28,
    hillAmp: 1.2,
    canalAmp: 3.0,
    perPenalty: 0,
    spawns: { scrap: 1.0, cable: 1.0, battery: 1.0, panel: 0.95, coolant: 0.85, ration: 1.5 },
  },
];

export const BASE_SPAWNS: Record<ResourceType, number> = {
  scrap: 68,
  cable: 40,
  battery: 25,
  panel: 30,
  coolant: 16,
  ration: 22,
};

export const RECIPES: Recipe[] = [
  {
    id: 'conduit',
    name: 'Chicote blindado',
    icon: '🪢',
    req: { cable: 3 },
    time: 4,
    desc: 'Base estrutural para módulos e equipamentos.',
  },
  {
    id: 'cutter',
    name: 'Cortador de plasma',
    icon: '⚡',
    req: { scrap: 2, battery: 1, conduit: 1 },
    time: 5,
    desc: '+1 sucata metálica por coleta.',
  },
  {
    id: 'shield',
    name: 'Escudo cinético',
    icon: '🔰',
    req: { scrap: 2, battery: 1, conduit: 1 },
    time: 5,
    desc: 'Reduz dano de arcos elétricos, radiação e drones.',
  },
  {
    id: 'sealant',
    name: 'Selante nanotérmico',
    icon: '💠',
    req: { coolant: 2 },
    time: 4,
    desc: 'Isolamento hermético contra chuva ácida.',
  },
  {
    id: 'coremod',
    name: 'Módulo térmico',
    icon: '♨️',
    req: { scrap: 2, panel: 1 },
    time: 3,
    desc: 'Reator portátil opera por +6h.',
  },
  {
    id: 'visor',
    name: 'Visor tático',
    icon: '🔦',
    req: { scrap: 1, coolant: 1, conduit: 1 },
    time: 4,
    desc: 'Ilumina a escuridão e estabiliza a mente à noite.',
  },
  {
    id: 'nanomed',
    name: 'Injetor Nanomed',
    icon: '💉',
    req: { coolant: 1, ration: 1 },
    time: 3.5,
    desc: 'Consumível: restaura +35 Integridade e +18 Neural.',
  },
  {
    id: 'thruster',
    name: 'Propulsor Exo',
    icon: '🚀',
    req: { scrap: 2, battery: 2, conduit: 1 },
    time: 5.5,
    desc: '+20% velocidade e reduz gasto de energia no sprint.',
  },
];

export const TOOL_IDS: Record<string, boolean> = {
  cutter: true,
  shield: true,
  coremod: true,
  visor: true,
  thruster: true,
};

export const SHELTER_STAGES: ShelterStage[] = [
  { name: 'Armação de Titânio', desc: 'Pilares estruturais de base', req: { scrap: 6, cable: 4 }, time: 10 },
  { name: 'Cobertura Composta', desc: 'Teto defletor de chuva ácida', req: { panel: 5, conduit: 2 }, time: 8 },
  { name: 'Vedação Hermética', desc: 'Isolamento térmico e blindagem total', req: { cable: 4, sealant: 2 }, time: 9 },
];

export const CAMP_POS = { x: 0, z: 12 };
export const WATER_Y = -1.4;

export const HAZARDS = [
  { x: -34, z: -24, r: 8, label: 'Arco elétrico de alta tensão' },
  { x: 36, z: -18, r: 8, label: 'Vazamento de radiação ionizante' },
];
