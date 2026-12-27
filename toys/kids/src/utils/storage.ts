import { DEFAULT_MODIFIERS, GameModifiers, LEVEL_TITLES } from '../data/gameIdeas';

export const SAVE_VERSION = 2;
export const PRIMARY_SAVE_KEY = 'zyro_tictac2_save';
export const LEGACY_STATS_KEY = 'zyro_escesc_v2_stats';
export const LEGACY_MODIFIERS_KEY = 'zyro_escesc_v2_modifiers';

export const MAX_XP = 9_999_999;
export const MAX_SATS = 999_999;
export const MAX_STAT = 999_999;
export const MAX_LEVEL = 99;

export interface PlayerStats {
  xp: number;
  sats: number;
  unlockedAchievements: string[];
  completedEpisodes: number[];
  practiceCompleted: boolean;
  totalFound: number;
  totalSelfSaves: number;
  totalSalveTodos: number;
  roundsPlayed: number;
  challengesCompleted: number;
}

export interface TicTacSaveData {
  version: number;
  stats: PlayerStats;
  modifiers: GameModifiers;
  muted: boolean;
}

export interface LevelInfo {
  level: number;
  title: string;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  progressPct: number;
}

export const DEFAULT_STATS: PlayerStats = {
  xp: 120,
  sats: 25,
  unlockedAchievements: [],
  completedEpisodes: [],
  practiceCompleted: false,
  totalFound: 0,
  totalSelfSaves: 0,
  totalSalveTodos: 0,
  roundsPlayed: 0,
  challengesCompleted: 0,
};

function clampSafeInt(value: unknown, fallback: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  if (value < 0) return 0;
  if (value > max) return max;
  return Math.floor(value);
}

/**
 * O(1) closed-form level formula (never hangs regardless of XP value).
 * Level L starts at XP = 120 * (L - 1)^2.
 * L1: 0, L2: 120, L3: 480, L4: 1080, L5: 1920, L6: 3000...
 */
export function levelForXp(rawXp: number): LevelInfo {
  const xp = clampSafeInt(rawXp, 0, MAX_XP);
  const rawLevel = Math.floor(Math.sqrt(xp / 120)) + 1;
  const level = Math.max(1, Math.min(MAX_LEVEL, rawLevel));
  const currentLevelFloorXp = 120 * (level - 1) * (level - 1);
  const nextLevelXp = level >= MAX_LEVEL ? currentLevelFloorXp : 120 * level * level;
  const span = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const progressPct =
    level >= MAX_LEVEL ? 100 : Math.max(0, Math.min(100, Math.round(((xp - currentLevelFloorXp) / span) * 100)));

  const titleIndex = Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 2));
  return {
    level,
    title: LEVEL_TITLES[titleIndex],
    currentLevelFloorXp,
    nextLevelXp,
    progressPct,
  };
}

export function normalizeStats(raw: unknown): PlayerStats {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STATS };
  const obj = raw as Record<string, unknown>;

  const unlocked = Array.isArray(obj.unlockedAchievements)
    ? Array.from(new Set(obj.unlockedAchievements.filter((item): item is string => typeof item === 'string'))).slice(
        0,
        64
      )
    : [];

  const completedEpisodes = Array.isArray(obj.completedEpisodes)
    ? Array.from(
        new Set(
          obj.completedEpisodes.filter(
            (item): item is number => typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < 20
          )
        )
      )
    : [];

  return {
    xp: clampSafeInt(obj.xp, DEFAULT_STATS.xp, MAX_XP),
    sats: clampSafeInt(obj.sats, DEFAULT_STATS.sats, MAX_SATS),
    unlockedAchievements: unlocked,
    completedEpisodes,
    practiceCompleted: typeof obj.practiceCompleted === 'boolean' ? obj.practiceCompleted : false,
    totalFound: clampSafeInt(obj.totalFound, 0, MAX_STAT),
    totalSelfSaves: clampSafeInt(obj.totalSelfSaves, 0, MAX_STAT),
    totalSalveTodos: clampSafeInt(obj.totalSalveTodos, 0, MAX_STAT),
    roundsPlayed: clampSafeInt(obj.roundsPlayed, 0, MAX_STAT),
    challengesCompleted: clampSafeInt(obj.challengesCompleted, 0, MAX_STAT),
  };
}

export function normalizeModifiers(raw: unknown): GameModifiers {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_MODIFIERS };
  const p = raw as Partial<GameModifiers>;
  return {
    salveTodosRule: typeof p.salveTodosRule === 'boolean' ? p.salveTodosRule : DEFAULT_MODIFIERS.salveTodosRule,
    seekerVisionCone:
      typeof p.seekerVisionCone === 'boolean' ? p.seekerVisionCone : DEFAULT_MODIFIERS.seekerVisionCone,
    hotColdRadar: typeof p.hotColdRadar === 'boolean' ? p.hotColdRadar : DEFAULT_MODIFIERS.hotColdRadar,
    dogTreatsAndBall:
      typeof p.dogTreatsAndBall === 'boolean' ? p.dogTreatsAndBall : DEFAULT_MODIFIERS.dogTreatsAndBall,
    mobileVendorCover:
      typeof p.mobileVendorCover === 'boolean' ? p.mobileVendorCover : DEFAULT_MODIFIERS.mobileVendorCover,
    minimapEnabled: typeof p.minimapEnabled === 'boolean' ? p.minimapEnabled : DEFAULT_MODIFIERS.minimapEnabled,
    speechBubbles: typeof p.speechBubbles === 'boolean' ? p.speechBubbles : DEFAULT_MODIFIERS.speechBubbles,
    nightFlashlight:
      typeof p.nightFlashlight === 'boolean' ? p.nightFlashlight : DEFAULT_MODIFIERS.nightFlashlight,
  };
}

export function loadSaveData(): TicTacSaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { version: SAVE_VERSION, stats: { ...DEFAULT_STATS }, modifiers: { ...DEFAULT_MODIFIERS }, muted: false };
    }

    const rawPrimary = window.localStorage.getItem(PRIMARY_SAVE_KEY);
    if (rawPrimary) {
      const parsed = JSON.parse(rawPrimary) as Partial<TicTacSaveData>;
      if (parsed && typeof parsed === 'object') {
        return {
          version: SAVE_VERSION,
          stats: normalizeStats(parsed.stats),
          modifiers: normalizeModifiers(parsed.modifiers),
          muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
        };
      }
    }

    // Automatic migration from legacy v2.0 keys
    const rawLegacyStats = window.localStorage.getItem(LEGACY_STATS_KEY);
    const rawLegacyMods = window.localStorage.getItem(LEGACY_MODIFIERS_KEY);
    if (rawLegacyStats || rawLegacyMods) {
      const migrated: TicTacSaveData = {
        version: SAVE_VERSION,
        stats: rawLegacyStats ? normalizeStats(JSON.parse(rawLegacyStats)) : { ...DEFAULT_STATS },
        modifiers: rawLegacyMods ? normalizeModifiers(JSON.parse(rawLegacyMods)) : { ...DEFAULT_MODIFIERS },
        muted: false,
      };
      persistSaveData(migrated);
      return migrated;
    }
  } catch {
    // Ignore corrupted JSON or private storage blocks
  }

  return { version: SAVE_VERSION, stats: { ...DEFAULT_STATS }, modifiers: { ...DEFAULT_MODIFIERS }, muted: false };
}

export function persistSaveData(data: TicTacSaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const clean: TicTacSaveData = {
      version: SAVE_VERSION,
      stats: normalizeStats(data.stats),
      modifiers: normalizeModifiers(data.modifiers),
      muted: Boolean(data.muted),
    };
    window.localStorage.setItem(PRIMARY_SAVE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota or private-mode errors
  }
}

export function clearAllSaveKeys(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(PRIMARY_SAVE_KEY);
    window.localStorage.removeItem(LEGACY_STATS_KEY);
    window.localStorage.removeItem(LEGACY_MODIFIERS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function resetPlayerStats(): PlayerStats {
  const current = loadSaveData();
  const fresh: PlayerStats = { ...DEFAULT_STATS };
  clearAllSaveKeys();
  persistSaveData({
    version: SAVE_VERSION,
    stats: fresh,
    modifiers: current.modifiers,
    muted: current.muted,
  });
  return fresh;
}
