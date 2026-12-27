import React, { useState } from 'react';
import { Trophy, Users, X, Sparkles, Play } from 'lucide-react';
import { ACHIEVEMENTS, FRIENDS_DATA } from '../data/gameIdeas';
import { levelFor, type PlayerStats } from '../state/progress';


interface NeighborhoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: PlayerStats;
  storageOk: boolean;
  onReset: () => void;
  currentSeekerIdx: number;
  characterStatuses: { id: number; state: string }[];
  onSelectSeekerAndStart: (seekerIdx: number) => void;
}

export const NeighborhoodModal: React.FC<NeighborhoodModalProps> = ({
  isOpen,
  onClose,
  stats,
  storageOk,
  onReset,
  currentSeekerIdx,
  characterStatuses,
  onSelectSeekerAndStart,
}) => {
  const [tab, setTab] = useState<'friends' | 'trophies'>('friends');
  const [confirmReset, setConfirmReset] = useState(false);
  const lvl = levelFor(stats.xp);

  if (!isOpen) return null;

  const translateState = (id: number, st: string) => {
    if (id === currentSeekerIdx) return { label: '🔎 Procurador Atual', color: 'text-[#f0b958] bg-[#f0b958]/15 border-[#f0b958]/30' };
    if (st === 'jail') return { label: '🔒 Preso no Pique', color: 'text-[#ff7a6b] bg-[#ff7a6b]/15 border-[#ff7a6b]/30' };
    if (st === 'found') return { label: '🏃 Correndo pro Pique!', color: 'text-[#ffd54f] bg-[#ffd54f]/20 border-[#ffd54f]/40' };
    if (st === 'hide') return { label: '🌿 Escondido', color: 'text-[#8fd66f] bg-[#8fd66f]/15 border-[#8fd66f]/30' };
    if (st === 'rescue') return { label: '🦸 Indo salvar a turma!', color: 'text-[#ffd54f] bg-[#ffd54f]/20 border-[#ffd54f]/40' };
    return { label: '👟 Na Praça', color: 'text-[#a9bda5] bg-white/10 border-white/15' };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b06]/85 backdrop-blur-md p-3 sm:p-6 pointer-events-auto">
      <div className="relative w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-3xl bg-[#0d180f]/95 border border-[#c8f0be]/25 shadow-2xl overflow-hidden text-[#f0f7ea]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#c8f0be]/15 bg-[#122114]/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#f0b958]/20 border border-[#f0b958]/40 flex items-center justify-center text-[#f0b958]">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-widest text-[#8fd66f]">
                  Zyro Toys · Progresso
                </span>
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold rounded-full bg-[#8fd66f]/20 text-[#8fd66f]">
                  ⬡ {stats.xp} XP
                </span>
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold rounded-full bg-[#f0b958]/20 text-[#f0b958]">
                  ₿ {stats.sats} Sats
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold font-display">
                Turma da Praça & Troféus do Bairro
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[#a9bda5] hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 px-5 pt-3 pb-2 border-b border-[#c8f0be]/10 bg-[#0d180f]">
          <button
            onClick={() => setTab('friends')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              tab === 'friends'
                ? 'bg-[#8fd66f] text-[#0a1a08]'
                : 'bg-white/5 text-[#a9bda5] hover:bg-white/10'
            }`}
          >
            <Users className="w-4 h-4" />
            A Turma do Bairro (11 Personagens)
          </button>
          <button
            onClick={() => setTab('trophies')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              tab === 'trophies'
                ? 'bg-[#f0b958] text-[#0a1a08]'
                : 'bg-white/5 text-[#a9bda5] hover:bg-white/10'
            }`}
          >
            <Trophy className="w-4 h-4" />
            Troféus & Estatísticas ({stats.unlockedAchievements.length}/{ACHIEVEMENTS.length})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scroll p-5">
          {tab === 'friends' ? (
            <div className="space-y-4">
              <p className="text-xs sm:text-sm text-[#a9bda5]">
                Cada criança tem velocidade, coragem e um jeito próprio de escolher esconderijo — e todas evitam, por duas rodadas, o lugar onde foram achadas. Você também pode clicar em <strong>"Colocar no Pique"</strong> para escolher quem vai procurar na próxima rodada!
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FRIENDS_DATA.map((friend) => {
                  const stObj = characterStatuses.find((c) => c.id === friend.id);
                  const badge = translateState(friend.id, stObj?.state || 'free');
                  return (
                    <div
                      key={friend.id}
                      className="p-3.5 rounded-2xl bg-[#132215]/90 border border-[#c8f0be]/15 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-2xl flex items-center justify-center font-extrabold text-[#0a1a08] text-sm shadow-inner border border-white/30"
                            style={{ backgroundColor: friend.hex }}
                          >
                            {friend.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-white flex items-center gap-1.5">
                              {friend.name}
                              {friend.id === 0 && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#8fd66f]/20 text-[#8fd66f]">
                                  Jogador
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#a9bda5]">{friend.roleTitle}</div>
                            <div className="text-[11px] text-[#8fd66f]/90 mt-0.5">{friend.style}</div>
                          </div>
                        </div>
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${badge.color}`}>
                          {badge.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-[#a9bda5] bg-black/25 p-2 rounded-xl">
                        <div>
                          🏃 Velocidade:{' '}
                          <strong className="text-white">{Math.round(friend.speedMult * 100)}%</strong>
                        </div>
                        <div>
                          🦸 Ousadia:{' '}
                          <strong className="text-white">{Math.round(friend.boldness * 100)}%</strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] italic text-[#8fd66f]/90 truncate max-w-[60%]">
                          "{friend.catchphrases.saved[0]}"
                        </span>
                        <button
                          onClick={() => {
                            onSelectSeekerAndStart(friend.id);
                            onClose();
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-[#8fd66f] hover:text-[#0a1a08] text-xs font-bold transition"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          {friend.id === 0 ? 'Procurar com Você' : `Fazer ${friend.name} Procurar`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Nível + estado do salvamento */}
              <div className="p-4 rounded-2xl bg-[#142617] border border-[#8fd66f]/30">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-widest text-[#8fd66f]">Nível {lvl.level}</div>
                    <div className="text-lg font-bold text-white font-display">{lvl.title}</div>
                  </div>
                  <div className="text-right text-xs font-mono-num text-[#a9bda5]">
                    {stats.xp} / {lvl.next} XP
                  </div>
                </div>
                <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full bg-[#8fd66f]" style={{ width: `${lvl.pct}%` }} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className={storageOk ? 'text-[#a9bda5]' : 'text-[#f0b958]'}>
                    {storageOk ? '💾 Progresso salvo automaticamente neste navegador.' : '⚠️ O navegador bloqueou o armazenamento (aba anônima?). O progresso vale só até fechar a página.'}
                  </span>
                  {confirmReset ? (
                    <span className="flex items-center gap-2">
                      <button onClick={() => { onReset(); setConfirmReset(false); }} className="h-9 px-3 rounded-lg bg-[#ff7a6b] text-[#0a1a08] font-bold">Zerar tudo</button>
                      <button onClick={() => setConfirmReset(false)} className="h-9 px-3 rounded-lg bg-white/10 font-bold">Cancelar</button>
                    </span>
                  ) : (
                    <button onClick={() => setConfirmReset(true)} className="h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-[#a9bda5] font-bold">Zerar progresso</button>
                  )}
                </div>
              </div>

              {/* Stats Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-2xl font-extrabold font-mono-num text-[#8fd66f]">{stats.totalFound}</div>
                  <div className="text-xs text-[#a9bda5] mt-0.5">Amigos Achados</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-2xl font-extrabold font-mono-num text-[#f0b958]">{stats.totalSelfSaves}</div>
                  <div className="text-xs text-[#a9bda5] mt-0.5">Salvos no Pique</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-2xl font-extrabold font-mono-num text-[#6bb8ff]">{stats.totalSalveTodos}</div>
                  <div className="text-xs text-[#a9bda5] mt-0.5">Salve Todos Heroicos</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 text-center">
                  <div className="text-2xl font-extrabold font-mono-num text-white">{stats.roundsPlayed}</div>
                  <div className="text-xs text-[#a9bda5] mt-0.5">Rodadas na Praça</div>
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
                          : 'bg-black/25 border-white/10 opacity-60'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-center text-2xl shrink-0">
                        {ach.icon}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-white">{ach.title}</h4>
                          {unlocked && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#8fd66f] text-[#0a1a08] flex items-center gap-1">
                              <Sparkles className="w-2.5 h-2.5" /> Conquistado
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#a9bda5] mt-0.5">{ach.desc}</p>
                        <div className="flex items-center gap-2 mt-2 text-[11px] font-mono-num font-bold">
                          <span className="text-[#8fd66f]">+{ach.xpReward} XP</span>
                          <span className="text-[#f0b958]">+{ach.satsReward} Sats</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
