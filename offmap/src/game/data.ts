export type AttrKey = "res" | "per" | "pra" | "foc";
export type Attrs = Record<AttrKey, number>;

export const ATTR_META: { key: AttrKey; name: string; short: string; desc: string }[] = [
  { key: "res", name: "Resistência", short: "RES", desc: "Aguenta mais frio e esforço" },
  { key: "per", name: "Percepção", short: "PER", desc: "Encontra recursos mais longe" },
  { key: "pra", name: "Prática", short: "PRA", desc: "Coleta e constrói mais rápido" },
  { key: "foc", name: "Foco", short: "FOC", desc: "Mantém o sinal neural estável" },
];

export const POINTS_PER_SURVIVOR = 12;
export const ATTR_MIN = 1;
export const ATTR_MAX = 6;

export const PRESET_A: Attrs = { res: 4, per: 2, pra: 4, foc: 2 };
export const PRESET_B: Attrs = { res: 2, per: 4, pra: 2, foc: 4 };

export type GatherKey = "metal" | "cable" | "concrete" | "panel" | "polymer" | "food";
export type MaterialKey = GatherKey | "rope" | "polymerFine";
export type ToolKey = "saw" | "shock" | "generator" | "neon";

export type Inventory = Record<MaterialKey, number>;
export type Tools = Record<ToolKey, boolean>;

export const EMPTY_INV: Inventory = {
  metal: 0,
  cable: 0,
  concrete: 0,
  panel: 0,
  polymer: 0,
  food: 0,
  rope: 0,
  polymerFine: 0,
};

export const EMPTY_TOOLS: Tools = { saw: false, shock: false, generator: false, neon: false };

export const RES_META: Record<
  MaterialKey,
  { name: string; icon: string; color: string; hint: string }
> = {
  metal: { name: "sucata", icon: "⚙️", color: "#ffb347", hint: "Placas e chassis de máquinas" },
  cable: { name: "cabo", icon: "🧵", color: "#5ad2ff", hint: "Feixes de fibra óptica" },
  concrete: { name: "concreto", icon: "🧱", color: "#c9d4e0", hint: "Blocos de estrutura" },
  panel: { name: "painel", icon: "🟦", color: "#7cffb2", hint: "Células solares quebradas" },
  polymer: { name: "polímero", icon: "🧴", color: "#ff7ad9", hint: "Reservatórios selados" },
  food: { name: "ração", icon: "🥫", color: "#b6ff6b", hint: "Kits de nutriente" },
  rope: { name: "amarração", icon: "🪢", color: "#d9c27a", hint: "Cabo trançado de fibra" },
  polymerFine: { name: "polímero fino", icon: "🧪", color: "#ff9ff3", hint: "Selante de blindagem" },
};

export const HUD_INV_KEYS: MaterialKey[] = [
  "metal",
  "cable",
  "concrete",
  "panel",
  "polymer",
  "food",
  "rope",
  "polymerFine",
];

export type BiomeId = "dock" | "tower" | "plaza";

export interface Biome {
  id: BiomeId;
  name: string;
  code: string;
  desc: string;
  accent: string;
  rain: number;
  hillAmp: number;
  canalAmp: number;
  perPenalty: number;
  spawns: Record<GatherKey, number>;
  tags: string[];
}

export const BIOMES: Biome[] = [
  {
    id: "dock",
    name: "Doca de Dados",
    code: "SETOR 07",
    desc: "Canal de refrigeração, fibras ópticas expostas e acesso fácil à água. Pouco concreto.",
    accent: "#5ad2ff",
    rain: 0.28,
    hillAmp: 0.6,
    canalAmp: 1,
    perPenalty: 0,
    spawns: { metal: 0.8, cable: 1.8, concrete: 0.5, panel: 1.2, polymer: 0.6, food: 1.1 },
    tags: ["Canal aberto", "Muita fibra", "Pouco concreto"],
  },
  {
    id: "tower",
    name: "Torre Hélice",
    code: "SETOR 12",
    desc: "Ruínas empilhadas em 40 andares. Sucata abundante, sinal ruim e chuva ácida frequente.",
    accent: "#ff7ad9",
    rain: 0.5,
    hillAmp: 1.4,
    canalAmp: 0.4,
    perPenalty: 1,
    spawns: { metal: 1.8, cable: 0.7, concrete: 1.1, panel: 1.5, polymer: 1.0, food: 0.7 },
    tags: ["Relevo alto", "Sucata densa", "Sinal reduzido"],
  },
  {
    id: "plaza",
    name: "Praça Central",
    code: "SETOR 01",
    desc: "Área aberta e plana, com ração e boa visibilidade para rastrear sinais.",
    accent: "#7cffb2",
    rain: 0.24,
    hillAmp: 0.3,
    canalAmp: 0.8,
    perPenalty: 0,
    spawns: { metal: 1.0, cable: 1.0, concrete: 1.0, panel: 0.9, polymer: 0.8, food: 1.5 },
    tags: ["Terreno plano", "Muita ração", "Boa visibilidade"],
  },
];

export const BASE_SPAWNS: Record<GatherKey, number> = {
  metal: 62,
  cable: 42,
  concrete: 28,
  panel: 24,
  polymer: 16,
  food: 26,
};

export type RecipeKind = "tool" | "material";

export interface Recipe {
  id: ToolKey | "rope" | "polymerFine";
  name: string;
  icon: string;
  req: Partial<Inventory>;
  time: number;
  desc: string;
  kind: RecipeKind;
}

export const RECIPES: Recipe[] = [
  {
    id: "rope",
    name: "Cabo de amarração",
    icon: "🪢",
    req: { cable: 3 },
    time: 4,
    desc: "Base de estruturas e ferramentas.",
    kind: "material",
  },
  {
    id: "saw",
    name: "Serra de sucata",
    icon: "🪚",
    req: { metal: 2, concrete: 1, rope: 1 },
    time: 5,
    desc: "+1 sucata por coleta.",
    kind: "tool",
  },
  {
    id: "shock",
    name: "Vara de choque",
    icon: "⚡",
    req: { metal: 2, concrete: 1, rope: 1 },
    time: 5,
    desc: "Reduz o dano de zonas instáveis.",
    kind: "tool",
  },
  {
    id: "polymerFine",
    name: "Polímero refinado",
    icon: "🧪",
    req: { polymer: 2 },
    time: 4,
    desc: "Selante de blindagem.",
    kind: "material",
  },
  {
    id: "generator",
    name: "Gerador portátil",
    icon: "🔋",
    req: { metal: 2, panel: 1 },
    time: 3,
    desc: "Gerador de campo dura +6h.",
    kind: "tool",
  },
  {
    id: "neon",
    name: "Lanterna de neon",
    icon: "🔦",
    req: { metal: 1, polymer: 1, rope: 1 },
    time: 4,
    desc: "Luz à noite.",
    kind: "tool",
  },
];

export const TOOL_IDS: ToolKey[] = ["saw", "shock", "generator", "neon"];

export interface ShelterStage {
  name: string;
  req: Partial<Inventory>;
  time: number;
  desc: string;
}

export const SHELTER_STAGES: ShelterStage[] = [
  { name: "Estrutura", req: { metal: 6, cable: 4 }, time: 10, desc: "Chassi de painéis" },
  { name: "Blindagem", req: { panel: 5, rope: 2 }, time: 8, desc: "Paredes refletivas" },
  { name: "Isolamento", req: { cable: 4, polymerFine: 2 }, time: 9, desc: "Selo térmico completo" },
];

export const GENERATOR_COST: Partial<Inventory> = { metal: 3, concrete: 2 };
export const WORKBENCH_COST: Partial<Inventory> = { metal: 4, concrete: 2 };

export function invHas(inv: Inventory, req: Partial<Inventory>): boolean {
  return Object.entries(req).every(([k, v]) => (inv[k as MaterialKey] ?? 0) >= (v ?? 0));
}

export function invDeduct(inv: Inventory, req: Partial<Inventory>): void {
  for (const [k, v] of Object.entries(req)) {
    inv[k as MaterialKey] = Math.max(0, (inv[k as MaterialKey] ?? 0) - (v ?? 0));
  }
}

export function costLabel(req: Partial<Inventory>): string {
  return Object.entries(req)
    .map(([k, v]) => `${v}${RES_META[k as MaterialKey].icon}`)
    .join("  ");
}

export type NeedKey = "hyd" | "nut" | "ene" | "tem" | "san" | "hp";

export const NEEDS_META: { key: NeedKey; icon: string; label: string }[] = [
  { key: "hyd", icon: "💧", label: "Refrig." },
  { key: "nut", icon: "🥫", label: "Nutri." },
  { key: "ene", icon: "⚡", label: "Energia" },
  { key: "tem", icon: "🌡", label: "Temp." },
  { key: "san", icon: "📡", label: "Sinal" },
  { key: "hp", icon: "🛡", label: "Integr." },
];

export type Weather = "clear" | "rain";

/* ------------------------------------------------------------ evolução */

export type EvoBranch = "A" | "B" | "camp";

export interface EvoUpgrade {
  id: string;
  branch: EvoBranch;
  name: string;
  icon: string;
  desc: string;
  max: number;
}

export const EVO_UPGRADES: EvoUpgrade[] = [
  {
    id: "a_res",
    branch: "A",
    name: "Blindagem dérmica",
    icon: "🛡",
    desc: "+1 Resistência efetiva por nível. Consome menos refrigeração e nutrição.",
    max: 3,
  },
  {
    id: "a_pra",
    branch: "A",
    name: "Protocolo de campo",
    icon: "⚙",
    desc: "+1 Prática efetiva por nível. Coleta e obra mais rápidas.",
    max: 3,
  },
  {
    id: "a_per",
    branch: "A",
    name: "Óptica de varredura",
    icon: "👁",
    desc: "+1 Percepção efetiva por nível. Interage com recursos mais longe.",
    max: 2,
  },
  {
    id: "b_res",
    branch: "B",
    name: "Casca reforçada",
    icon: "🛡",
    desc: "+1 Resistência efetiva da parceira por nível.",
    max: 3,
  },
  {
    id: "b_pra",
    branch: "B",
    name: "Mãos de precisão",
    icon: "🤝",
    desc: "+1 Prática da parceira. Aumenta o multiplicador de ajuda.",
    max: 3,
  },
  {
    id: "b_foc",
    branch: "B",
    name: "Vínculo neural",
    icon: "💠",
    desc: "+50% de ganho de confiança e menos perda por nível.",
    max: 2,
  },
  {
    id: "c_heat",
    branch: "camp",
    name: "Isolamento térmico",
    icon: "🔥",
    desc: "+4 de calor no abrigo por nível.",
    max: 2,
  },
  {
    id: "c_fuel",
    branch: "camp",
    name: "Gerador eficiente",
    icon: "🔋",
    desc: "Combustível do gerador dura +25% por nível.",
    max: 2,
  },
  {
    id: "c_craft",
    branch: "camp",
    name: "Oficina avançada",
    icon: "🛠",
    desc: "Fabricação e obra 20% mais rápidas por nível.",
    max: 2,
  },
];

export type EvoLevels = Record<string, number>;

export const EMPTY_EVO: EvoLevels = Object.fromEntries(EVO_UPGRADES.map((u) => [u.id, 0]));

export const evoCost = (level: number) => level + 1;

export const evoTotal = (evo: EvoLevels) =>
  EVO_UPGRADES.reduce((n, u) => n + (evo[u.id] ?? 0), 0);

export const evoMax = () => EVO_UPGRADES.reduce((n, u) => n + u.max, 0);

export const EPOCH_LABEL = "NÚCLEOS DE DADOS";

export interface CharHud {
  needs: Record<NeedKey, number>;
  moving: boolean;
  resting: boolean;
  debilitated: boolean;
}

export interface CampOption {
  id: string;
  section: string;
  label: string;
  sub?: string;
  cost?: string;
  state: "done" | "locked" | "available";
  icon: string;
}

export interface LogLine {
  id: number;
  text: string;
  tone: "info" | "good" | "warn";
  at: number;
}

export interface HudSnapshot {
  day: number;
  hour: number;
  weather: Weather;
  objective: string;
  trust: number;
  met: boolean;
  inv: Inventory;
  tools: Tools;
  a: CharHud;
  b: CharHud;
  prompt: string | null;
  promptKind: string | null;
  action: { label: string; progress: number } | null;
  logs: LogLine[];
  campOpen: boolean;
  camp: CampOption[];
  exitFound: boolean;
  cluesFound: number;
  cluesTotal: number;
  fireFuel: number | null;
  shelterStage: number;
  workbench: boolean;
  biomeName: string;
  biomeCode: string;
  accent: string;
  helpActive: boolean;
  playerName: string;
  partnerName: string;
  ep: number;
  evo: EvoLevels;
  evoTotal: number;
  evoMax: number;
  compass: { angle: number; label: string; dist: number } | null;
}

export interface GameConfig {
  attrsA: Attrs;
  attrsB: Attrs;
  biome: Biome;
  weather: Weather;
}

export interface EndResult {
  win: boolean;
  title: string;
  message: string;
  stats: {
    day: number;
    hour: number;
    clues: number;
    shelter: number;
    trust: number;
    ep: number;
    evoTotal: number;
    evoMax: number;
  };
}
