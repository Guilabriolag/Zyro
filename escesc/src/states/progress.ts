import { useCallback, useRef, useState } from 'react';
import { ACHIEVEMENTS, DEFAULT_MODIFIERS, type GameModifiers } from '../data/gameIdeas';
import type { StatKey } from '../game/types';

export interface PlayerStats {
  xp: number;
  sats: number;
  unlockedAchievements: string[];
  totalFound: number;
  totalSelfSaves: number;
  totalSalveTodos: number;
  roundsPlayed: number;
}

export interface SaveData {
  v: number;
  stats: PlayerStats;
  modifiers: GameModifiers;
  muted: boolean;
  tutSeen: number[];
}

/** Chave única do save (JSON versionado). Mesma origem do ZyroLog no GitHub Pages. */
export const SAVE_KEY = 'zyro_tictac2_save';
const LEGACY_KEY = 'zyro_escesc_v2_stats';

const EMPTY_STATS: PlayerStats = { xp: 0, sats: 0, unlockedAchievements: [], totalFound: 0, totalSelfSaves: 0, totalSalveTodos: 0, roundsPlayed: 0 };

/** Teto de qualquer número do save: um valor absurdo (editado à mão ou corrompido) não pode travar nada. */
export const MAX_STAT = 9_999_999;

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(MAX_STAT, Math.floor(n)) : 0;
};

/** Nunca confia no que está no localStorage: um save corrompido não pode derrubar o jogo. */
function cleanStats(raw: unknown): PlayerStats {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
  const list = Array.isArray(r.unlockedAchievements) ? r.unlockedAchievements : [];
  return {
    xp: num(r.xp),
    sats: num(r.sats),
    unlockedAchievements: [...new Set(list.filter((x): x is string => typeof x === 'string' && ids.has(x)))],
    totalFound: num(r.totalFound),
    totalSelfSaves: num(r.totalSelfSaves),
    totalSalveTodos: num(r.totalSalveTodos),
    roundsPlayed: num(r.roundsPlayed),
  };
}

function cleanModifiers(raw: unknown): GameModifiers {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_MODIFIERS };
  (Object.keys(out) as (keyof GameModifiers)[]).forEach((k) => {
    if (typeof r[k] === 'boolean') out[k] = r[k] as boolean;
  });
  return out;
}

/** Versão do formato do save. Saves de versões mais novas são lidos pelo que este código reconhece (o resto é ignorado). */
export const SAVE_VERSION = 3;

const fresh = (): SaveData => ({ v: SAVE_VERSION, stats: { ...EMPTY_STATS }, modifiers: { ...DEFAULT_MODIFIERS }, muted: false, tutSeen: [] });

export function loadSave(): { data: SaveData; storageOk: boolean } {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const j = JSON.parse(raw) as Record<string, unknown>;
      return {
        storageOk: true,
        data: {
          v: SAVE_VERSION,
          stats: cleanStats(j.stats),
          modifiers: cleanModifiers(j.modifiers),
          muted: j.muted === true,
          tutSeen: Array.isArray(j.tutSeen) ? j.tutSeen.filter((x): x is number => Number.isInteger(x)) : [],
        },
      };
    }
    const legacy = localStorage.getItem(LEGACY_KEY); // save da versão anterior (só estatísticas)
    if (legacy) {
      // migra uma única vez e apaga a chave antiga (senão ela "ressuscitava" depois de uma limpeza)
      const data = { ...fresh(), stats: cleanStats(JSON.parse(legacy)) };
      persist(data);
      localStorage.removeItem(LEGACY_KEY);
      return { storageOk: true, data };
    }
    return { storageOk: true, data: fresh() };
  } catch {
    let ok = true;
    try {
      localStorage.setItem('__tt_probe', '1');
      localStorage.removeItem('__tt_probe');
    } catch {
      ok = false; // navegação privada / armazenamento bloqueado
    }
    return { storageOk: ok, data: fresh() };
  }
}

/** Apaga TODO o progresso salvo — a chave atual e a legada. */
export function clearAllSaves() {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* armazenamento indisponível */
  }
}

function persist(data: SaveData): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

const TITLES = ['Novato da Rua', 'Esperto do Quarteirão', 'Craque do Pique', 'Fantasma da Praça', 'Lenda do Bairro', 'Mestre do Esconde-Esconde'];
const threshold = (lvl: number) => 50 * (lvl - 1) * lvl; // 0, 100, 300, 600, 1000…

/** Nível por fórmula fechada (sem laço): maior n tal que 50·(n−1)·n ≤ xp. */
export function levelFor(rawXp: number) {
  const xp = Number.isFinite(rawXp) ? Math.max(0, Math.min(MAX_STAT, rawXp)) : 0;
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * xp) / 50)) / 2));
  if (threshold(level) > xp) level--; // corrige arredondamento de ponto flutuante
  else if (threshold(level + 1) <= xp) level++;
  level = Math.max(1, level);
  const cur = threshold(level);
  const next = threshold(level + 1);
  return { level, title: TITLES[Math.min(level - 1, TITLES.length - 1)], next, pct: Math.round(((xp - cur) / (next - cur)) * 100) };
}

export function useProgress(onTrophy: (title: string, icon: string, xp: number, sats: number) => void) {
  const initial = useRef<ReturnType<typeof loadSave> | null>(null);
  if (!initial.current) initial.current = loadSave();
  const [save, setSave] = useState<SaveData>(initial.current.data);
  const [storageOk, setStorageOk] = useState(initial.current.storageOk);
  const ref = useRef(save);

  const update = useCallback((fn: (s: SaveData) => SaveData) => {
    const next = fn(ref.current);
    ref.current = next;
    setSave(next);
    setStorageOk(persist(next));
  }, []);

  const award = useCallback(
    (achId: string | null, xp: number, sats: number) => {
      const ach = achId ? ACHIEVEMENTS.find((a) => a.id === achId) : undefined;
      const isNew = !!ach && !ref.current.stats.unlockedAchievements.includes(ach.id);
      update((s) => ({
        ...s,
        stats: {
          ...s.stats,
          xp: Math.min(MAX_STAT, s.stats.xp + xp + (isNew && ach ? ach.xpReward : 0)),
          sats: Math.min(MAX_STAT, s.stats.sats + sats + (isNew && ach ? ach.satsReward : 0)),
          unlockedAchievements: isNew && ach ? [...s.stats.unlockedAchievements, ach.id] : s.stats.unlockedAchievements,
        },
      }));
      if (isNew && ach) onTrophy(ach.title, ach.icon, ach.xpReward, ach.satsReward);
    },
    [update, onTrophy]
  );

  const bump = useCallback((key: StatKey) => update((s) => ({ ...s, stats: { ...s.stats, [key]: Math.min(MAX_STAT, s.stats[key] + 1) } })), [update]);
  const toggleModifier = useCallback((key: keyof GameModifiers) => update((s) => ({ ...s, modifiers: { ...s.modifiers, [key]: !s.modifiers[key] } })), [update]);
  const setMuted = useCallback((muted: boolean) => update((s) => ({ ...s, muted })), [update]);
  const markTutSeen = useCallback((i: number) => update((s) => (s.tutSeen.includes(i) ? s : { ...s, tutSeen: [...s.tutSeen, i] })), [update]);
  const resetProgress = useCallback(() => update((s) => ({ ...s, stats: { ...EMPTY_STATS }, tutSeen: [] })), [update]);

  return { save, saveRef: ref, storageOk, award, bump, toggleModifier, setMuted, markTutSeen, resetProgress };
}
