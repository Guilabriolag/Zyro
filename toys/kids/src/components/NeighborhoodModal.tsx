import React, { useState } from 'react';
import { Trophy, Users, X, Sparkles, Play, RotateCcw, Brain } from 'lucide-react';
import { ACHIEVEMENTS, FRIENDS_DATA } from '../data/gameIdeas';
import { levelForXp, PlayerStats } from '../utils/storage';

export type { PlayerStats };

interface NeighborhoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: PlayerStats;
  currentSeekerIdx: number;
  characterStatuses: { id: number; state: string }[];
  onSelectSeekerAndStart: (seekerIdx: number) => void;
  onResetStats: () => void;
}

const ARCHETYPE_BADGE: Record<string, string> = {
  velocista: '⚡ Velocista',
  sombra: '🥷 Sombra',
  heroi: '🦸 Herói',
  estrategista: '🧠 Estrategista',
  parceiro: '🐕 Parceiro',
  provocador: '🎵 Provocador',
  camuflado: '🌿 Camuflado',
};

export const NeighborhoodModal: React.FC<NeighborhoodModalProps> = ({
  isOpen,
  onClose,
  stats,
  currentSeekerIdx,
  characterStatuses,
  onSelectSeekerAndStart,
  onResetStats,
}) => {
  const [tab, setTab] = useState<'friends' | 'trophies'>('friends');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const lvl = levelForXp(stats.xp);

  const translateState = (id: number, st: string) => {
    if (id === currentSeekerIdx)
      return {
        label: '🔎 Procurador',
        color: 'text-[#f0b958] bg-[#f0b958]/15 border-[#f0b958]/30',
      };
    if (st === 'jail')
      return {
        label: '🔒 Preso no Pique',
        color: 'text-[#ff7a6b] bg-[#ff7a6b]/15 border-[#ff7a6b]/30',
      };
    if (st === 'found')
      return {
        label: '🏃 Correndo pro Pique!',
        color: 'text-[#ffd54f] bg-[#ffd54f]/20 border-[#ffd54f]/40',
      };
    if (st === 'rescue')
      return {
        label: '🦸 Indo Salvar Todos!',
        color: 'text-[#8fd66f] bg-[#8fd66f]/20 border-[#8fd66f]/40',
      };
    if (st === 'hide')
      return {
        label: '🌿 Escondido',
        color: 'text-[#8fd66f] bg-[#8fd66f]/15 border-[#8fd66f]/30',
      };
    return {
      label: '👟 Na Praça',
      color: 'text-[#a9bda5] bg-white/10 border-white/15',
    };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b06]/85 backdrop-blur-md p-3 sm:p-6 pointer-events-auto">
      <div className="relative w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-3xl bg-[#0d180f]/95 border border-[#c8f0be]/25 shadow-2xl overflow-hidden text-[#f0f7ea]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#c8f0be]/15 bg-[#122114]/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#f0b958]/20 border border-[#f0b958]/40 flex items-center justify-center text-[#f0b958] shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#8fd66f]">
                  Nv. {lvl.level} · {lvl.title}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold rounded-full bg-[#8fd66f]/20 text-[#8fd66f]">
                  ⬡ {stats.xp} XP
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold rounded-full bg-[#f0b958]/20 text-[#f0b958]">
                  ₿ {stats.sats} Sats
                </span>
              </div>
              <h2 className="text-base sm:text-xl font-bold font-display truncate">
                Turma da Praça & Troféus
              </h2>
            </div>
          </div>
          <button
            onClick={() => {
              setConfirmReset(false);
              onClose();
            }}
            className="p-2 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[#a9bda5] hover:text-white transition shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Level Progress Strip */}
        <div className="px-4 sm:px-5 py-2 bg-[#101e12] border-b border-[#c8f0be]/10 flex items-center gap-3">
          <span className="text-[11px] font-bold text-[#a9bda5] whitespace-nowrap">
            Progresso Nv. {lvl.level}
          </span>
          <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#8fd66f] to-[#f0b958] rounded-full transition-all duration-300"
              style={{ width: `${lvl.progressPct}%` }}
            />
          </div>
          <span className="text-[11px] font-mono-num font-bold text-[#8fd66f] whitespace-nowrap">
            {lvl.progressPct}%
          </span>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 px-4 sm:px-5 pt-3 pb-2 border-b border-[#c8f0be]/10 bg-[#0d180f] overflow-x-auto">
          <button
            onClick={() => setTab('friends')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              tab === 'friends'
                ? 'bg-[#8fd66f] text-[#0a1a08]'
                : 'bg-white/5 text-[#a9bda5] hover:bg-white/10'
            }`}
          >
            <Users className="w-4 h-4" />
            Turma do Bairro (11)
          </button>
          <button
            onClick={() => setTab('trophies')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              tab === 'trophies'
                ? 'bg-[#f0b958] text-[#0a1a08]'
                : 'bg-white/5 text-[#a9bda5] hover:bg-white/10'
            }`}
          >
            <Trophy className="w-4 h-4" />
            Troféus ({stats.unlockedAchievements.length}/{ACHIEVEMENTS.length})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-5">
          {tab === 'friends' ? (
            <div className="space-y-4">
              <p className="text-xs sm:text-sm text-[#a9bda5]">
                Na versão <strong className="text-[#8fd66f]">2.1</strong>, cada criança possui arquétipo tático, memória dos esconderijos já descobertos e navegação real contornando casas. Toque em{' '}
                <strong className="text-white">Procurar</strong> em qualquer amigo para colocá-lo batendo cara no pique!
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FRIENDS_DATA.map((friend) => {
                  const stObj = characterStatuses.find((c) => c.id === friend.id);
                  const badge = translateState(friend.id, stObj?.state || 'free');
                  return (
                    <div
                      key={friend.id}
                      className="p-3.5 rounded-2xl bg-[#132215]/90 border border-[#c8f0be]/15 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-[#0a1a08] text-xs shadow-inner border border-white/30 shrink-0"
                            style={{ backgroundColor: friend.hex }}
                          >
                            {friend.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white flex items-center gap-1.5">
                              <span className="truncate">{friend.name}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10 text-[#d3e8cf]">
                                {ARCHETYPE_BADGE[friend.archetype] || friend.archetype}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#a9bda5] truncate">{friend.roleTitle}</div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="text-[11px] text-[#c7dac3] bg-black/25 px-2.5 py-2 rounded-xl flex items-start gap-1.5 leading-snug">
                        <Brain className="w-3.5 h-3.5 text-[#8fd66f] shrink-0 mt-0.5" />
                        <span>{friend.strategyNote}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-[#a9bda5] px-1">
                        <div>
                          🏃 Velocidade:{' '}
                          <strong className="text-white">{Math.round(friend.speedMult * 100)}%</strong>
                        </div>
                        <div>
                          🦸 Ousadia:{' '}
                          <strong className="text-white">{Math.round(friend.boldness * 100)}%</strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-white/10">
                        <span className="text-[11px] italic text-[#8fd66f]/90 truncate">
                          "{friend.catchphrases.saved[0]}"
                        </span>
                        <button
                          onClick={() => {
                            onSelectSeekerAndStart(friend.id);
                            onClose();
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-[#8fd66f] hover:text-[#0a1a08] text-[11px] font-bold transition shrink-0"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          {friend.id === 0 ? 'Procurar' : `${friend.name} Procura`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Stats Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="p-3 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-xl sm:text-2xl font-extrabold font-mono-num text-[#8fd66f]">
                    {stats.totalFound}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#a9bda5] mt-0.5">Achados</div>
                </div>
                <div className="p-3 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-xl sm:text-2xl font-extrabold font-mono-num text-[#f0b958]">
                    {stats.totalSelfSaves}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#a9bda5] mt-0.5">Salvos</div>
                </div>
                <div className="p-3 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-xl sm:text-2xl font-extrabold font-mono-num text-[#6bb8ff]">
                    {stats.totalSalveTodos}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#a9bda5] mt-0.5">Salve Todos</div>
                </div>
                <div className="p-3 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-xl sm:text-2xl font-extrabold font-mono-num text-[#ff9ad0]">
                    {stats.challengesCompleted}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#a9bda5] mt-0.5">Desafios</div>
                </div>
                <div className="col-span-2 sm:col-span-1 p-3 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-xl sm:text-2xl font-extrabold font-mono-num text-white">
                    {stats.roundsPlayed}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#a9bda5] mt-0.5">Rodadas</div>
                </div>
              </div>

              {/* Achievements List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = stats.unlockedAchievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`p-3.5 rounded-2xl border flex items-start gap-3 transition ${
                        unlocked
                          ? 'bg-[#172c1a] border-[#8fd66f]/50'
                          : 'bg-black/25 border-white/10 opacity-65'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-center text-xl shrink-0">
                        {ach.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-white truncate">{ach.title}</h4>
                          {unlocked && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#8fd66f] text-[#0a1a08] flex items-center gap-1 shrink-0">
                              <Sparkles className="w-2.5 h-2.5" /> OK
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#a9bda5] mt-0.5">{ach.desc}</p>
                        <div className="flex items-center gap-2 mt-1.5 text-[11px] font-mono-num font-bold">
                          <span className="text-[#8fd66f]">+{ach.xpReward} XP</span>
                          <span className="text-[#f0b958]">+{ach.satsReward} Sats</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Safe Reset Stats Button */}
              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3 flex-wrap">
                <span className="text-[11px] text-[#a9bda5]">
                  Save versionado (<code className="text-[#8fd66f]">zyro_tictac2_save</code>) com proteção contra corrupção.
                </span>
                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        onResetStats();
                        setConfirmReset(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#ff6b6b] text-[#0a1a08] font-extrabold text-xs"
                    >
                      Confirmar Reset
                    </button>
                    <button
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 rounded-xl bg-white/10 text-white text-xs font-bold"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-[#a9bda5] hover:text-white transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Zerar Progresso
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
