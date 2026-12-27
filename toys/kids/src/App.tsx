import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Lightbulb,
  HelpCircle,
  Volume2,
  VolumeX,
  Trophy,
  RefreshCw,
  Footprints,
  Music,
  Ear,
  Bone,
  ShieldAlert,
  Play,
  Sparkles,
  Menu,
  X,
  Compass,
  Crosshair,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { ACHIEVEMENTS, GameModifiers, NeighborhoodChallenge } from './data/gameIdeas';
import { sound } from './utils/soundEngine';
import {
  levelForXp,
  loadSaveData,
  persistSaveData,
  PlayerStats,
  resetPlayerStats,
  SAVE_VERSION,
} from './utils/storage';
import {
  EngineHudSnapshot,
  HideAndSeekEngine,
  SpeechBubble,
  ThermalInfo,
  TUTORIAL_EPISODE_TITLES,
} from './engine/HideAndSeekEngine';
import { IdeasLabModal } from './components/IdeasLabModal';
import { NeighborhoodModal } from './components/NeighborhoodModal';
import { MinimapRadar, MinimapSnapshot } from './components/MinimapRadar';
import { TouchJoystick } from './components/TouchJoystick';

const INITIAL_HUD: EngineHudSnapshot = {
  phaseText: '—',
  phaseRaw: 'idle',
  timeLeft: 30,
  seekerIdx: 0,
  seekerName: 'Você',
  jailCount: 0,
  runningToPiqueCount: 0,
  todIdx: 0,
  todLabel: '☀️ Manhã',
  muted: false,
  bigCountdown: '',
  canSkipCount: false,
  actButtonVisible: false,
  actButtonLabel: 'INSPECIONAR',
  actSpotIsPartial: false,
  canSalveTodos: false,
  nearDog: false,
  nearBall: false,
  stamina: 100,
  isVendorCover: false,
  isPlayerFound: false,
  isPlayerJailed: false,
  isPlayerHidden: false,
  piqueDistance: 0,
  piqueCompassAngle: 0,
  sonarCooldown: 0,
  whistleCooldown: 0,
  inTut: false,
  tutTitle: '',
  tutSceneLabel: '',
  tutSceneProgress: 0,
  tutText: '',
  tutPaused: false,
  inPrac: false,
  pracStepIdx: 0,
  pracTotalSteps: 9,
  pracStepLabel: 'Passo 1/9',
  pracText: '',
  activeChallenge: null,
  webglLost: false,
};

const INITIAL_MINIMAP: MinimapSnapshot = {
  meX: 0,
  meZ: -3.6,
  meYaw: 0,
  seekerX: 0,
  seekerZ: -3.6,
  seekerAngle: 0,
  isPlayerSeeker: true,
  phase: 'idle',
  spots: [],
  dogs: [],
  ball: { x: 5.2, z: -4.2 },
  pings: [],
  jailedCount: 0,
};

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HideAndSeekEngine | null>(null);

  // Hydrate unified versioned save once
  const initialSaveRef = useRef(loadSaveData());

  // Overlays & Modals
  const [showStartOverlay, setShowStartOverlay] = useState(true);
  const [showTutMenu, setShowTutMenu] = useState(false);
  const [showIdeasModal, setShowIdeasModal] = useState(false);
  const [showNeighborhoodModal, setShowNeighborhoodModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Persistent State (Stats, Modifiers, Audio Preference)
  const [modifiers, setModifiers] = useState<GameModifiers>(initialSaveRef.current.modifiers);
  const [stats, setStats] = useState<PlayerStats>(initialSaveRef.current.stats);
  const [mutedPref, setMutedPref] = useState<boolean>(initialSaveRef.current.muted);

  useEffect(() => {
    sound.mute = mutedPref;
  }, [mutedPref]);

  useEffect(() => {
    persistSaveData({
      version: SAVE_VERSION,
      stats,
      modifiers,
      muted: mutedPref,
    });
  }, [stats, modifiers, mutedPref]);

  useEffect(() => {
    engineRef.current?.setModifiers(modifiers);
  }, [modifiers]);

  // Live Engine Snapshots
  const [hud, setHud] = useState<EngineHudSnapshot>({
    ...INITIAL_HUD,
    muted: initialSaveRef.current.muted,
  });
  const [minimapSnap, setMinimapSnap] = useState<MinimapSnapshot>(INITIAL_MINIMAP);
  const [thermalStatus, setThermalStatus] = useState<ThermalInfo>({
    label: 'Congelando',
    color: '#6bb8ff',
    emoji: '❄️',
  });
  const [speechBubbles, setSpeechBubbles] = useState<SpeechBubble[]>([]);
  const [charStatuses, setCharStatuses] = useState<{ id: number; state: string }[]>([]);
  const [sprintVisual, setSprintVisual] = useState(false);

  // Toast & Celebration Banners
  const [toastMsg, setToastMsg] = useState<{ text: string; visible: boolean }>({
    text: '',
    visible: false,
  });
  const toastTimerRef = useRef<number | null>(null);

  const [celebration, setCelebration] = useState<{
    title: string;
    subtitle: string;
    accent: string;
    visible: boolean;
  }>({ title: '', subtitle: '', accent: '#8fd66f', visible: false });
  const celebTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, ms: number = 2500) => {
    setToastMsg({ text, visible: true });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg((prev) => ({ ...prev, visible: false }));
    }, ms);
  }, []);

  const showCelebration = useCallback((title: string, subtitle: string, accent: string) => {
    setCelebration({ title, subtitle, accent, visible: true });
    if (celebTimerRef.current) window.clearTimeout(celebTimerRef.current);
    celebTimerRef.current = window.setTimeout(() => {
      setCelebration((prev) => ({ ...prev, visible: false }));
    }, 3200);
  }, []);

  const unlockAchievement = useCallback(
    (achId: string, extraXp: number = 0, extraSats: number = 0) => {
      const ach = ACHIEVEMENTS.find((a) => a.id === achId);
      setStats((prev) => {
        const already = prev.unlockedAchievements.includes(achId);
        const addXp = (already ? 0 : ach?.xpReward || 0) + extraXp;
        const addSats = (already ? 0 : ach?.satsReward || 0) + extraSats;
        if (!already && ach) {
          showToast(
            `🏆 Troféu Desbloqueado: ${ach.title} (+${ach.xpReward} XP, +${ach.satsReward} Sats)`,
            3500
          );
        }
        return {
          ...prev,
          xp: prev.xp + addXp,
          sats: prev.sats + addSats,
          unlockedAchievements: already
            ? prev.unlockedAchievements
            : [...prev.unlockedAchievements, achId],
        };
      });
    },
    [showToast]
  );

  const handleChallengeComplete = useCallback(
    (challenge: NeighborhoodChallenge) => {
      setStats((prev) => ({
        ...prev,
        xp: prev.xp + challenge.xpReward,
        sats: prev.sats + challenge.satsReward,
        challengesCompleted: prev.challengesCompleted + 1,
      }));
      showToast(
        `✨ Desafio do Bairro concluído: ${challenge.icon} ${challenge.title} (+${challenge.xpReward} XP, +${challenge.satsReward} Sats)!`,
        3600
      );
    },
    [showToast]
  );

  const handleTutorialEpisodeComplete = useCallback(
    (episodeIdx: number) => {
      setStats((prev) => {
        if (prev.completedEpisodes.includes(episodeIdx)) return prev;
        return {
          ...prev,
          xp: prev.xp + 20,
          sats: prev.sats + 4,
          completedEpisodes: [...prev.completedEpisodes, episodeIdx],
        };
      });
      showToast(`✅ Episódio ${episodeIdx + 1} concluído! (+20 XP)`, 2400);
    },
    [showToast]
  );

  const handlePracticeComplete = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      xp: prev.xp + (prev.practiceCompleted ? 15 : 50),
      sats: prev.sats + (prev.practiceCompleted ? 3 : 10),
      practiceCompleted: true,
    }));
    showToast('🎓 Prática Guiada concluída! Bem-vindo à turma do bairro!', 3200);
  }, [showToast]);

  // Mount Three.js Engine safely once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new HideAndSeekEngine(canvas, initialSaveRef.current.modifiers, {
      onHudUpdate: (nextHud, nextMinimap, nextThermal, nextBubbles, nextStatuses) => {
        setHud(nextHud);
        setMinimapSnap(nextMinimap);
        setThermalStatus(nextThermal);
        setSpeechBubbles(nextBubbles);
        setCharStatuses(nextStatuses);
      },
      onToast: showToast,
      onCelebration: showCelebration,
      onAchievement: unlockAchievement,
      onChallengeComplete: handleChallengeComplete,
      onTutorialEpisodeComplete: handleTutorialEpisodeComplete,
      onPracticeComplete: handlePracticeComplete,
      onStatIncrement: (field) => {
        setStats((prev) => ({ ...prev, [field]: prev[field] + 1 }));
      },
      onRequestOverlay: (overlay) => {
        if (overlay === 'start') {
          setShowStartOverlay(true);
          setShowTutMenu(false);
        } else if (overlay === 'tutMenu') {
          setShowStartOverlay(false);
          setShowTutMenu(true);
        } else {
          setShowStartOverlay(false);
          setShowTutMenu(false);
        }
      },
      onWebGLError: (message) => {
        setWebglError(message);
      },
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (celebTimerRef.current) window.clearTimeout(celebTimerRef.current);
    };
  }, [
    showToast,
    showCelebration,
    unlockAchievement,
    handleChallengeComplete,
    handleTutorialEpisodeComplete,
    handlePracticeComplete,
  ]);

  const handleJoystickMove = useCallback((x: number, z: number) => {
    engineRef.current?.setJoystick(x, z);
  }, []);

  const handleToggleModifier = (key: keyof GameModifiers) => {
    setModifiers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleMute = () => {
    sound.init();
    setMutedPref((prev) => {
      const next = !prev;
      sound.mute = next;
      return next;
    });
  };

  const handleResetStats = () => {
    const fresh = resetPlayerStats();
    setStats(fresh);
    showToast('🔄 Estatísticas e troféus locais zerados.', 2000);
  };

  const handleDemoAction = (
    action: 'spawn_vendor' | 'night_mode' | 'test_salve_todos' | 'play_hider' | 'play_seeker'
  ) => {
    const eng = engineRef.current;
    if (!eng) return;
    setMobileMenuOpen(false);
    if (action === 'play_hider') {
      eng.startMatch(1);
    } else if (action === 'play_seeker') {
      eng.startMatch(0);
    } else if (action === 'test_salve_todos') {
      eng.setupSalveTodosDemo();
    } else if (action === 'night_mode') {
      if (hud.phaseRaw === 'idle') eng.startMatch(1);
      eng.cycleTod(2);
      showToast('🌙 Modo Noite ativado com postes acesos, estrelas, vagalumes e lanterna 3D!', 2800);
    } else if (action === 'spawn_vendor') {
      if (hud.phaseRaw === 'idle') eng.startMatch(1);
      eng.spawnStreetVendor();
    }
  };

  const lvl = levelForXp(stats.xp);

  const showPiqueCompass =
    hud.phaseRaw === 'search' &&
    !hud.inTut &&
    !hud.inPrac &&
    (hud.isPlayerFound ||
      (hud.seekerIdx !== 0 && hud.jailCount > 0 && modifiers.salveTodosRule && !hud.isPlayerJailed));

  return (
    <div className="fixed inset-0 w-full h-[100dvh] overflow-hidden select-none bg-[#0e170d]">
      {/* 3D WebGL Canvas */}
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full touch-none block" />

      {/* Graceful WebGL Error Fallback */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e170d]/95 p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#132215] border border-[#f0b958]/40 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#f0b958]/20 text-[#f0b958] flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-extrabold font-display text-white">
              WebGL indisponível neste navegador
            </h2>
            <p className="text-xs text-[#a9bda5] leading-relaxed">
              O motor 3D do Tic-Tac precisa de aceleração gráfica WebGL ativada. Verifique se o modo de economia extrema não bloqueou o WebGL ou tente abrir no Chrome / Safari.
            </p>
            <div className="p-2.5 rounded-xl bg-black/40 text-[11px] font-mono-num text-[#ff9a8b]">
              {webglError}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-xl bg-[#8fd66f] text-[#0a1a08] font-extrabold text-sm"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      )}

      {/* Projected 3D Speech Bubbles */}
      <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
        {speechBubbles.map((b) => (
          <div
            key={b.id}
            style={{
              left: `${b.x}px`,
              top: `${b.y}px`,
              transform: 'translate(-50%, -100%)',
            }}
            className="absolute px-2.5 py-1 rounded-xl bg-[#0c160e]/92 border border-white/25 shadow-lg text-[11px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-1.5"
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: b.color }}
            />
            <span className="text-[#a9bda5]">{b.name}:</span>
            <span className="text-white">{b.text}</span>
          </div>
        ))}
      </div>

      {/* Main HUD Overlay with Safe Area Insets */}
      <div
        className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between"
        style={{
          paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
          paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(0.65rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.65rem, env(safe-area-inset-right))',
        }}
      >
        {/* TOP BAR */}
        <div className="flex items-start justify-between gap-2">
          {/* Left Status Pills */}
          <div className="flex flex-col gap-1.5 max-w-[70%] sm:max-w-[76%] pointer-events-auto">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Mobile Quick Menu Button */}
              <button
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="sm:hidden flex items-center justify-center w-8 h-8 rounded-full bg-[#0c160e]/92 border border-[#c8f0be]/30 text-[#f0f7ea] shadow"
                aria-label="Abrir menu do jogo"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>

              <div className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#0c160e]/92 border border-[#c8f0be]/25 text-[11px] sm:text-xs font-extrabold text-[#f0b958] shadow whitespace-nowrap">
                {hud.phaseText}
              </div>

              <div className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#0c160e]/92 border border-[#c8f0be]/25 text-[11px] sm:text-xs font-bold font-mono-num text-[#f0f7ea] shadow whitespace-nowrap">
                ⏱ {hud.timeLeft}s
              </div>

              <div className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#0c160e]/92 border border-[#c8f0be]/25 text-[11px] sm:text-xs font-bold text-[#f0f7ea] shadow whitespace-nowrap">
                🔎 {hud.seekerName} · <span className="text-[#ffd54f]">{hud.jailCount}/3</span>
              </div>

              {/* Desktop Extended Controls */}
              <div className="hidden sm:flex items-center gap-1.5 flex-wrap">
                {hud.phaseRaw !== 'idle' && !hud.inTut && !hud.inPrac && (
                  <button
                    onClick={() => engineRef.current?.startMatch(hud.seekerIdx === 0 ? 1 : 0)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#162919]/95 hover:bg-[#8fd66f] text-[#8fd66f] hover:text-[#0a1a08] border border-[#8fd66f]/40 text-xs font-bold transition shadow"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {hud.seekerIdx === 0 ? 'Quero Me Esconder 🙈' : 'Quero Procurar 🔎'}
                  </button>
                )}

                <button
                  onClick={() => engineRef.current?.cycleTod()}
                  className="px-3 py-1.5 rounded-full bg-[#0c160e]/92 hover:bg-white/10 border border-[#c8f0be]/25 text-xs font-bold text-[#f0f7ea] transition shadow"
                >
                  {hud.todLabel}
                </button>

                <button
                  onClick={handleToggleMute}
                  className="p-1.5 px-2.5 rounded-full bg-[#0c160e]/92 hover:bg-white/10 border border-[#c8f0be]/25 text-xs font-bold text-[#f0f7ea] transition shadow"
                  title="Alternar Som"
                >
                  {mutedPref ? (
                    <VolumeX className="w-4 h-4 text-[#ff7a6b]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#8fd66f]" />
                  )}
                </button>

                <button
                  onClick={() => {
                    sound.init();
                    setShowTutMenu(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0c160e]/92 hover:bg-white/10 border border-[#c8f0be]/25 text-xs font-bold text-[#f0f7ea] transition shadow"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#f0b958]" />
                  Tutorial
                </button>

                <button
                  onClick={() => setShowNeighborhoodModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0c160e]/92 hover:bg-white/10 border border-[#c8f0be]/25 text-xs font-bold text-[#f0f7ea] transition shadow"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#f0b958]" />
                  <span>Nv.{lvl.level}</span>
                  <span className="px-1.5 rounded-full bg-[#8fd66f]/20 text-[#8fd66f] font-mono-num text-[11px]">
                    ⬡ {stats.xp}
                  </span>
                </button>

                <button
                  onClick={() => setShowIdeasModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#8fd66f] to-[#6ec250] text-[#0a1a08] font-extrabold text-xs shadow-lg hover:scale-105 transition"
                >
                  <Lightbulb className="w-3.5 h-3.5 fill-current" />
                  Lab 2.1
                </button>
              </div>
            </div>

            {/* Optional Spontaneous Neighborhood Challenge Pill */}
            {hud.activeChallenge && hud.phaseRaw !== 'idle' && !hud.inTut && !hud.inPrac && (
              <div
                className={`inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full border text-[10px] sm:text-[11px] font-bold shadow transition ${
                  hud.activeChallenge.completed
                    ? 'bg-[#17301a]/92 border-[#8fd66f]/50 text-[#8fd66f]'
                    : 'bg-[#0c160e]/85 border-[#c8f0be]/20 text-[#d6e8d2]'
                }`}
              >
                <span>{hud.activeChallenge.completed ? '✅' : hud.activeChallenge.challenge.icon}</span>
                <span className="truncate max-w-[210px] sm:max-w-none">
                  {hud.activeChallenge.challenge.title}
                </span>
                {!hud.activeChallenge.completed && (
                  <span className="text-[#f0b958] font-mono-num">
                    +{hud.activeChallenge.challenge.xpReward}XP
                  </span>
                )}
              </div>
            )}

            {/* Active Chase Badge */}
            {hud.runningToPiqueCount > 0 && hud.phaseRaw === 'search' && (
              <div className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-[#ff7a6b]/90 text-[#0a1a08] text-[11px] font-extrabold shadow-lg animate-pulse">
                <span>🏃</span>
                <span>
                  {hud.runningToPiqueCount === 1
                    ? '1 amigo correndo pro Pique!'
                    : `${hud.runningToPiqueCount} amigos correndo pro Pique!`}
                </span>
              </div>
            )}

            {/* Mobile Dropdown Menu */}
            {mobileMenuOpen && (
              <div className="sm:hidden mt-1 p-2.5 rounded-2xl bg-[#0c160e]/96 border border-[#c8f0be]/30 shadow-2xl grid grid-cols-2 gap-2 max-w-[290px] backdrop-blur-md">
                {hud.phaseRaw !== 'idle' && !hud.inTut && !hud.inPrac && (
                  <button
                    onClick={() => {
                      engineRef.current?.startMatch(hud.seekerIdx === 0 ? 1 : 0);
                      setMobileMenuOpen(false);
                    }}
                    className="col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#162919] text-[#8fd66f] border border-[#8fd66f]/40 text-xs font-bold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {hud.seekerIdx === 0 ? 'Trocar: Quero Me Esconder 🙈' : 'Trocar: Quero Procurar 🔎'}
                  </button>
                )}

                <button
                  onClick={() => engineRef.current?.cycleTod()}
                  className="px-2.5 py-2 rounded-xl bg-white/8 border border-white/10 text-xs font-bold text-white"
                >
                  {hud.todLabel}
                </button>

                <button
                  onClick={handleToggleMute}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/8 border border-white/10 text-xs font-bold text-white"
                >
                  {mutedPref ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-[#ff7a6b]" /> Sem Som
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#8fd66f]" /> Com Som
                    </>
                  )}
                </button>

                <button
                  onClick={() => {
                    sound.init();
                    setMobileMenuOpen(false);
                    setShowTutMenu(true);
                  }}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/8 border border-white/10 text-xs font-bold text-white"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#f0b958]" />
                  Tutorial
                </button>

                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowNeighborhoodModal(true);
                  }}
                  className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-white/8 border border-white/10 text-xs font-bold text-white"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#f0b958]" />
                  Nv.{lvl.level} · {stats.xp}
                </button>

                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowIdeasModal(true);
                  }}
                  className="col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#8fd66f] text-[#0a1a08] text-xs font-extrabold"
                >
                  <Lightbulb className="w-3.5 h-3.5 fill-current" />
                  Lab 2.1 · Regras & Testes
                </button>
              </div>
            )}
          </div>

          {/* Top Right: Skip Count + Minimap Radar */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            {hud.canSkipCount && (
              <button
                onClick={() => engineRef.current?.skipCount()}
                className="pointer-events-auto px-3 py-1.5 rounded-xl bg-[#f0b958] text-[#0a1a08] font-extrabold text-[11px] sm:text-xs shadow-lg hover:bg-[#ffd54f] active:scale-95 transition"
              >
                ⏩ Pular Contagem
              </button>
            )}
            {modifiers.minimapEnabled && hud.phaseRaw !== 'idle' && !hud.inTut && (
              <MinimapRadar
                snapshot={minimapSnap}
                thermalStatus={thermalStatus}
                showThermal={modifiers.hotColdRadar}
              />
            )}
          </div>
        </div>

        {/* CENTER HUD: Pique Compass, Big Countdown, Celebration Banner, Toasts */}
        <div className="flex flex-col items-center justify-center pointer-events-none my-auto gap-2 px-2">
          {showPiqueCompass && (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0c160e]/92 border-2 border-[#ffd54f] shadow-xl">
              <div
                style={{
                  transform: `rotate(${(hud.piqueCompassAngle * 180) / Math.PI}deg)`,
                }}
                className="w-6 h-6 rounded-full bg-[#ffd54f] text-[#0a1a08] flex items-center justify-center font-black text-sm transition-transform duration-75"
              >
                ↑
              </div>
              <span className="text-xs font-extrabold text-[#ffd54f] flex items-center gap-1">
                <Compass className="w-3.5 h-3.5" />
                {hud.isPlayerFound
                  ? `CORRA PRO PIQUE! (${hud.piqueDistance}m)`
                  : `PIQUE: SALVE TODOS (${hud.piqueDistance}m)`}
              </span>
            </div>
          )}

          {hud.bigCountdown && !hud.inTut && !hud.inPrac && (
            <div className="text-7xl sm:text-8xl font-extrabold font-display text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.9)] animate-bounce">
              {hud.bigCountdown}
            </div>
          )}

          {celebration.visible && (
            <div
              className="px-5 py-3.5 rounded-3xl bg-[#0c160e]/95 border-2 shadow-2xl text-center max-w-md animate-pulse-soft"
              style={{ borderColor: celebration.accent }}
            >
              <div
                className="text-lg sm:text-xl font-extrabold font-display"
                style={{ color: celebration.accent }}
              >
                {celebration.title}
              </div>
              <div className="text-xs sm:text-sm text-[#e3f0df] mt-0.5 font-medium">
                {celebration.subtitle}
              </div>
            </div>
          )}

          {hud.isVendorCover && (
            <div className="px-3.5 py-1 rounded-full bg-[#8fd66f]/92 text-[#0a1a08] text-xs font-extrabold shadow-lg flex items-center gap-1.5">
              <span>🍦</span> Cobertura Móvel Ativa: Invisível ao Procurador!
            </div>
          )}

          <div
            className={`px-4 py-2 rounded-2xl bg-[#0c160e]/92 border border-[#c8f0be]/30 text-xs sm:text-sm font-semibold text-center max-w-[88vw] sm:max-w-md shadow-2xl transition-opacity duration-200 ${
              toastMsg.visible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {toastMsg.text}
          </div>
        </div>

        {/* BOTTOM CONTROLS */}
        {!hud.inTut && (
          <div className="flex items-end justify-between w-full gap-2">
            {/* Left: Touch Joystick + Stamina */}
            <div className="flex flex-col items-start gap-2 pointer-events-auto">
              {hud.phaseRaw !== 'idle' && (
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#0c160e]/90 border border-[#c8f0be]/20">
                  <Footprints className="w-3.5 h-3.5 text-[#8fd66f]" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#a9bda5]">
                    Fôlego
                  </span>
                  <div className="w-16 sm:w-20 h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-100"
                      style={{
                        width: `${hud.stamina}%`,
                        backgroundColor: hud.stamina > 30 ? '#8fd66f' : '#ff7a6b',
                      }}
                    />
                  </div>
                </div>
              )}

              <TouchJoystick
                onMove={handleJoystickMove}
                disabled={hud.phaseRaw === 'idle' || hud.isPlayerJailed || hud.isPlayerHidden}
              />

              <div className="hidden md:block text-[11px] text-[#a9bda5] bg-[#0c160e]/82 px-2.5 py-1 rounded-lg border border-white/10">
                <strong className="text-white">WASD</strong> mover ·{' '}
                <strong className="text-white">Shift</strong> correr ·{' '}
                <strong className="text-white">E</strong> ação ·{' '}
                <strong className="text-white">Q</strong> pista/assobio ·{' '}
                <strong className="text-white">C</strong> câmera ·{' '}
                <strong className="text-white">Scroll</strong> zoom
              </div>
            </div>

            {/* Right: Context Action Buttons + Sprint + Inspect/Hide */}
            {hud.phaseRaw !== 'idle' && (
              <div className="flex flex-col items-end gap-2 pointer-events-auto max-w-[58%] sm:max-w-none">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
                  {hud.nearDog && (
                    <button
                      onClick={() => engineRef.current?.triggerFeedDog()}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#f0b958] text-[#0a1a08] font-extrabold text-[11px] sm:text-xs shadow-lg active:scale-95 transition animate-bounce"
                    >
                      <Bone className="w-4 h-4" />
                      Biscoito pro Cão
                    </button>
                  )}

                  {hud.nearBall && (
                    <button
                      onClick={() => engineRef.current?.triggerKickBall()}
                      className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-white text-[#0a1a08] font-extrabold text-[11px] sm:text-xs shadow-lg active:scale-95 transition"
                    >
                      <span>⚽</span> Chutar
                    </button>
                  )}

                  {modifiers.hotColdRadar && hud.phaseRaw === 'search' && (
                    <>
                      {hud.seekerIdx !== 0 ? (
                        <button
                          onClick={() => engineRef.current?.triggerWhistle()}
                          disabled={hud.whistleCooldown > 0}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl border font-bold text-[11px] sm:text-xs shadow-lg transition active:scale-95 ${
                            hud.whistleCooldown > 0
                              ? 'bg-[#0c160e]/70 border-white/10 text-[#a9bda5]'
                              : 'bg-[#172b19]/95 hover:bg-[#8fd66f] text-[#8fd66f] hover:text-[#0a1a08] border-[#8fd66f]/40'
                          }`}
                        >
                          <Music className="w-3.5 h-3.5" />
                          {hud.whistleCooldown > 0 ? `${hud.whistleCooldown}s` : 'Assobiar'}
                        </button>
                      ) : (
                        <button
                          onClick={() => engineRef.current?.triggerSonar()}
                          disabled={hud.sonarCooldown > 0}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl border font-bold text-[11px] sm:text-xs shadow-lg transition active:scale-95 ${
                            hud.sonarCooldown > 0
                              ? 'bg-[#0c160e]/70 border-white/10 text-[#a9bda5]'
                              : 'bg-[#172b19]/95 hover:bg-[#6bb8ff] text-[#6bb8ff] hover:text-[#0a1a08] border-[#6bb8ff]/40'
                          }`}
                        >
                          <Ear className="w-3.5 h-3.5" />
                          {hud.sonarCooldown > 0 ? `${hud.sonarCooldown}s` : 'Escutar'}
                        </button>
                      )}
                    </>
                  )}

                  <button
                    onClick={() => engineRef.current?.recenterCamera()}
                    className="p-2.5 rounded-2xl bg-[#0c160e]/90 border border-[#c8f0be]/25 text-[#a9bda5] hover:text-white active:scale-95 shadow-lg transition"
                    title="Centralizar câmera atrás do personagem (C)"
                    aria-label="Centralizar câmera"
                  >
                    <Crosshair className="w-4 h-4" />
                  </button>

                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSprintVisual(true);
                      engineRef.current?.setSprintHeld(true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      setSprintVisual(false);
                      engineRef.current?.setSprintHeld(false);
                    }}
                    onPointerLeave={() => {
                      setSprintVisual(false);
                      engineRef.current?.setSprintHeld(false);
                    }}
                    onPointerCancel={() => {
                      setSprintVisual(false);
                      engineRef.current?.setSprintHeld(false);
                    }}
                    className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-3 rounded-2xl border text-xs font-extrabold shadow-lg transition touch-none select-none ${
                      sprintVisual
                        ? 'bg-[#8fd66f] text-[#0a1a08] border-white scale-95'
                        : 'bg-[#0c160e]/92 text-[#f0f7ea] border-[#c8f0be]/30'
                    }`}
                  >
                    <Footprints
                      className={`w-4 h-4 ${sprintVisual ? 'text-[#0a1a08]' : 'text-[#8fd66f]'}`}
                    />
                    CORRER
                  </button>
                </div>

                {hud.canSalveTodos && (
                  <button
                    onClick={() => engineRef.current?.triggerSalveTodos()}
                    className="flex items-center gap-2 px-4 sm:px-5 py-3 rounded-2xl bg-gradient-to-r from-[#ffd54f] to-[#ff9a3c] text-[#0a1a08] font-extrabold text-xs sm:text-sm shadow-2xl border-2 border-white animate-pulse active:scale-95 transition"
                  >
                    <ShieldAlert className="w-5 h-5 shrink-0" />
                    🦸 1, 2, 3 SALVO TODOS! ({hud.jailCount})
                  </button>
                )}

                {hud.actButtonVisible && (
                  <button
                    onClick={() => engineRef.current?.triggerAct()}
                    className={`min-w-[146px] sm:min-w-[164px] h-[58px] sm:h-[66px] px-4 sm:px-5 rounded-2xl border font-extrabold text-xs sm:text-sm shadow-2xl active:scale-95 transition ${
                      hud.actSpotIsPartial
                        ? 'border-[#ffe599] bg-gradient-to-br from-[#f0b958] to-[#d98a2b] text-[#0a1a08]'
                        : 'border-[#d3f5c0] bg-gradient-to-br from-[#8fd66f] to-[#5aa84a] text-[#0a1a08]'
                    }`}
                  >
                    {hud.actButtonLabel}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Animated Tutorial Panel */}
      {hud.inTut && (
        <div
          className="fixed left-3 right-3 z-30 max-w-xl mx-auto rounded-2xl bg-[#0c160e]/95 border border-[#c8f0be]/30 p-4 shadow-2xl pointer-events-auto"
          style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          <div className="flex items-center justify-between text-[11px] font-extrabold tracking-widest uppercase text-[#8fd66f]">
            <span>{hud.tutTitle}</span>
            <span>{hud.tutSceneLabel}</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mt-2">
            <div
              className="h-full bg-[#8fd66f] rounded-full transition-all duration-100"
              style={{ width: `${Math.round(hud.tutSceneProgress * 100)}%` }}
            />
          </div>
          <p className="my-2.5 text-sm sm:text-base text-[#f0f7ea] leading-relaxed">
            {hud.tutText}
          </p>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => engineRef.current?.toggleTutPause()}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold"
            >
              {hud.tutPaused ? '▶ Continuar' : '⏸ Pausar'}
            </button>
            <button
              onClick={() => engineRef.current?.repeatTutEpisode()}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold"
            >
              ↺ Repetir
            </button>
            <button
              onClick={() => engineRef.current?.nextTutScene()}
              className="px-3 py-1.5 rounded-xl bg-[#8fd66f] text-[#0a1a08] text-xs font-extrabold"
            >
              Próxima cena ›
            </button>
            <button
              onClick={() => engineRef.current?.exitTutToMenu()}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold ml-auto"
            >
              ☰ Episódios
            </button>
          </div>
        </div>
      )}

      {/* Guided Practice Panel */}
      {hud.inPrac && (
        <div
          className="fixed left-3 right-3 z-30 max-w-xl mx-auto rounded-2xl bg-[#0c160e]/95 border border-[#f0b958]/45 p-3.5 sm:p-4 shadow-2xl pointer-events-auto"
          style={{ top: 'max(4.4rem, calc(env(safe-area-inset-top) + 3.8rem))' }}
        >
          <div className="flex items-center justify-between text-[11px] font-extrabold tracking-widest uppercase text-[#f0b958]">
            <span>🎮 PRÁTICA GUIADA</span>
            <span>{hud.pracStepLabel}</span>
          </div>
          <div className="flex gap-1 mt-2">
            {Array.from({ length: hud.pracTotalSteps }).map((_, idx) => (
              <div
                key={idx}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  idx < hud.pracStepIdx
                    ? 'bg-[#8fd66f]'
                    : idx === hud.pracStepIdx
                    ? 'bg-[#f0b958]'
                    : 'bg-white/15'
                }`}
              />
            ))}
          </div>
          <p className="my-2 text-xs sm:text-sm text-[#f0f7ea] leading-relaxed font-medium">
            {hud.pracText}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => engineRef.current?.skipPracticeStep()}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold"
            >
              Pular passo ›
            </button>
            <button
              onClick={() => engineRef.current?.exitPractice(false)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold"
            >
              ✕ Sair
            </button>
          </div>
        </div>
      )}

      {/* Start Overlay Card — TIC-TAC 2.1 Microcosmo Social Interativo */}
      {showStartOverlay && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#080e08]/78 backdrop-blur-sm p-3.5 sm:p-5 pointer-events-auto overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-[#0c160e]/95 border border-[#c8f0be]/30 p-5 sm:p-7 text-center shadow-2xl my-auto">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8fd66f]/15 border border-[#8fd66f]/30 text-[#8fd66f] text-[11px] font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              TIC-TAC 2.1 · Microcosmo Social do Bairro
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold font-display tracking-tight text-white">
              TIC-TAC
            </h1>
            <h2 className="text-base sm:text-xl font-bold text-[#f0b958] mt-0.5">
              Esconde-esconde na Praça do Coreto
            </h2>

            {/* Short neighborhood story prologue */}
            <p className="text-xs sm:text-sm text-[#c7d9c3] leading-relaxed mt-2.5 mb-3">
              A tarde caiu na praça: a feirinha está aberta, o <strong>Caramelo</strong> e a <strong>Paçoca</strong> farejam a grama e dez amigos esperam o grito de <em>"Lá vou eu!"</em>. Quem for achado corre até o <strong>pique amarelo</strong> para se salvar — prenda 3 em sequência ou salve toda a turma!
            </p>

            {/* Player Rank & Level Pill */}
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-2xl bg-black/35 border border-white/10 mb-3.5 text-left">
              <div>
                <div className="text-[11px] font-extrabold text-[#8fd66f]">
                  Nv. {lvl.level} · {lvl.title}
                </div>
                <div className="text-[10px] text-[#a9bda5] font-mono-num">
                  ⬡ {stats.xp} XP · ₿ {stats.sats} Sats · 🏆 {stats.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                </div>
              </div>
              <div className="w-24">
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#8fd66f] to-[#f0b958] rounded-full"
                    style={{ width: `${lvl.progressPct}%` }}
                  />
                </div>
                <div className="text-[9px] text-right text-[#a9bda5] mt-0.5">{lvl.progressPct}% próx. nível</div>
              </div>
            </div>

            <div className="text-left p-3 sm:p-3.5 rounded-2xl bg-[#142617]/90 border border-[#8fd66f]/25 mb-4 space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#8fd66f] flex items-center justify-between">
                <span>🧠 Novidades Consolidadas v2.1:</span>
                <span className="text-[10px] text-[#f0b958]">IA + Estabilidade</span>
              </div>
              <ul className="text-[11px] sm:text-xs text-[#d6e8d2] space-y-1 grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                <li>🧭 <strong>NPCs com colisão</strong> e desvio real</li>
                <li>🧠 <strong>Memória + 7 perfis</strong> de IA</li>
                <li>🦸 <strong>"Salve Todos!"</strong> coordenado</li>
                <li>🌳 <strong>Câmera esperta</strong> + árvores suaves</li>
                <li>🎯 <strong>Desafios do Bairro</strong> por rodada</li>
                <li>🦴 <strong>Caramelo, Bola ⚽</strong> & Cobertura 🍦</li>
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => engineRef.current?.startMatch(0)}
                className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#8fd66f] hover:bg-[#9fe380] active:scale-[0.98] text-[#0a1a08] font-extrabold text-sm shadow-lg transition"
              >
                <Play className="w-4 h-4 fill-current" />
                COMEÇAR PROCURANDO
              </button>
              <button
                onClick={() => engineRef.current?.startMatch(1)}
                className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#f0b958] hover:bg-[#ffd54f] active:scale-[0.98] text-[#0a1a08] font-extrabold text-sm shadow-lg transition"
              >
                🙈 COMEÇAR ESCONDENDO
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-2.5">
              <button
                onClick={() => {
                  sound.init();
                  setShowStartOverlay(false);
                  setShowTutMenu(true);
                }}
                className="py-2.5 px-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs transition"
              >
                🎬 TUTORIAL 3D
              </button>
              <button
                onClick={() => setShowIdeasModal(true)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-[#182e1b] hover:bg-[#224026] border border-[#8fd66f]/40 text-[#8fd66f] font-bold text-xs transition"
              >
                <Lightbulb className="w-4 h-4" />
                LAB 2.1 & REGRAS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tutorial Episodes Menu Overlay */}
      {showTutMenu && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#080e08]/85 backdrop-blur-sm p-4 pointer-events-auto">
          <div className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-3xl bg-[#0c160e]/95 border border-[#c8f0be]/30 p-5 sm:p-6 shadow-2xl">
            <h2 className="text-lg sm:text-xl font-extrabold font-display text-white text-center">
              Tutorial Animado na Praça 3D
            </h2>
            <p className="text-xs text-[#a9bda5] text-center mt-1 mb-4">
              Episódios concluídos: <strong className="text-[#8fd66f]">{stats.completedEpisodes.length}/{TUTORIAL_EPISODE_TITLES.length}</strong> · Cada cena roda ao vivo no motor 3D real.
            </p>
            <div className="flex-1 overflow-y-auto custom-scroll space-y-2 pr-1">
              <button
                onClick={() => engineRef.current?.startGuidedPractice()}
                className="w-full text-left p-3.5 rounded-2xl bg-[#f0b958] hover:bg-[#ffd54f] text-[#0a1a08] font-extrabold text-sm shadow transition flex items-center justify-between gap-2"
              >
                <span>🎮 Prática guiada: jogue e aprenda</span>
                {stats.practiceCompleted && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#0a1a08]/15 font-extrabold">
                    ✓ Feita
                  </span>
                )}
              </button>
              {TUTORIAL_EPISODE_TITLES.map((title, idx) => {
                const done = stats.completedEpisodes.includes(idx);
                return (
                  <button
                    key={idx}
                    onClick={() => engineRef.current?.startTutorialEpisode(idx)}
                    className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm font-semibold transition flex items-center justify-between gap-2 ${
                      done
                        ? 'bg-[#152818] border-[#8fd66f]/40 text-[#f0f7ea]'
                        : 'bg-white/5 hover:bg-white/15 border-[#c8f0be]/20 text-[#f0f7ea]'
                    }`}
                  >
                    <span>{title}</span>
                    {done && <CheckCircle2 className="w-4 h-4 text-[#8fd66f] shrink-0" />}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => engineRef.current?.closeTutCompletely()}
              className="mt-4 w-full py-3 rounded-xl bg-[#8fd66f] text-[#0a1a08] font-extrabold text-sm"
            >
              FECHAR
            </button>
          </div>
        </div>
      )}

      {/* Ideas & Evolution Lab Modal */}
      <IdeasLabModal
        isOpen={showIdeasModal}
        onClose={() => setShowIdeasModal(false)}
        modifiers={modifiers}
        onToggleModifier={handleToggleModifier}
        onTriggerDemoAction={handleDemoAction}
      />

      {/* Neighborhood & Trophies Modal */}
      <NeighborhoodModal
        isOpen={showNeighborhoodModal}
        onClose={() => setShowNeighborhoodModal(false)}
        stats={stats}
        currentSeekerIdx={hud.seekerIdx}
        characterStatuses={charStatuses}
        onSelectSeekerAndStart={(idx) => engineRef.current?.startMatch(idx)}
        onResetStats={handleResetStats}
      />
    </div>
  );
}

export default App;
