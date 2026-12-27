import { useCallback, useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS, type GameModifiers } from './data/gameIdeas';
import { createGame } from './game/engine';
import { INITIAL_HUD, type EngineApi, type EngineHooks, type HudState, type OverlayKind, type ToastKind } from './game/types';
import { levelFor, useProgress } from './state/progress';
import { sound } from './utils/soundEngine';
import { Hud, type ToastState, type TrophyState } from './components/Hud';
import { ContextLostBanner, FatalScreen, GameMenu, PracticePanel, StartScreen, TutorialMenu, TutorialPanel } from './components/Overlays';
import { IdeasLabModal } from './components/IdeasLabModal';
import { NeighborhoodModal } from './components/NeighborhoodModal';

type ModalKind = null | 'menu' | 'lab' | 'turma';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const bubblesRef = useRef<HTMLDivElement>(null);
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);

  const [api, setApi] = useState<EngineApi | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [overlay, setOverlay] = useState<OverlayKind>('start');
  const [modal, setModal] = useState<ModalKind>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [ctxLost, setCtxLost] = useState(false);
  const [charStates, setCharStates] = useState<string[]>([]);
  const [flash, setFlash] = useState({ kind: '', id: 0 });

  /* toast + troféu (canais separados para um não apagar o outro) */
  const [toast, setToast] = useState<ToastState>({ text: '', kind: 'info', on: false });
  const toastTimer = useRef(0);
  const showToast = useCallback((text: string, ms = 2400, kind: ToastKind = 'info') => {
    setToast({ text, kind, on: true });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast((t) => ({ ...t, on: false })), ms);
  }, []);
  const [trophy, setTrophy] = useState<TrophyState | null>(null);
  const trophyTimer = useRef(0);
  const showTrophy = useCallback((title: string, icon: string, xp: number, sats: number) => {
    setTrophy((t) => ({ id: (t?.id ?? 0) + 1, title, icon, xp, sats }));
    window.clearTimeout(trophyTimer.current);
    trophyTimer.current = window.setTimeout(() => setTrophy(null), 3600);
  }, []);

  const progress = useProgress(showTrophy);
  const { save } = progress;
  const lvl = levelFor(save.stats.xp);

  /* o motor fala com o React por este objeto (sempre com os callbacks mais recentes) */
  const hooksRef = useRef<EngineHooks | null>(null);
  hooksRef.current = {
    onHud: setHud,
    onToast: showToast,
    onAward: progress.award,
    onStat: progress.bump,
    onOverlay: setOverlay,
    onFlash: (kind) => setFlash((f) => ({ kind, id: f.id + 1 })),
    onEpisodeDone: progress.markTutSeen,
    onContext: setCtxLost,
    getModifiers: () => progress.saveRef.current.modifiers,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const h = () => hooksRef.current!;
    const proxy: EngineHooks = {
      onHud: (x) => h().onHud(x),
      onToast: (t, ms, k) => h().onToast(t, ms, k),
      onAward: (a, xp, s) => h().onAward(a, xp, s),
      onStat: (k) => h().onStat(k),
      onOverlay: (o) => h().onOverlay(o),
      onFlash: (k) => h().onFlash(k),
      onEpisodeDone: (i) => h().onEpisodeDone(i),
      onContext: (l) => h().onContext(l),
      getModifiers: () => h().getModifiers(),
    };
    try {
      const game = createGame(canvas, { minimap: minimapRef, bubbles: bubblesRef, joyBase: joyBaseRef, joyKnob: joyKnobRef }, proxy);
      setApi(game.api);
      return () => {
        game.dispose();
        setApi(null);
      };
    } catch (e) {
      console.error('[Tic-Tac] falha ao iniciar o motor 3D:', e);
      setFatal(e instanceof Error ? e.message : String(e));
    }
  }, []);

  /* pausa o mundo enquanto houver menu/modal aberto (antes o jogo seguia rodando por trás) */
  useEffect(() => {
    api?.setPaused(modal !== null || overlay === 'tutmenu');
  }, [api, modal, overlay]);

  useEffect(() => {
    sound.mute = save.muted;
  }, [save.muted]);

  /* Esc: fecha o que estiver aberto; durante o jogo, abre o menu de pausa */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      setModal((m) => (m ? null : hud.phase !== 'idle' && overlay === 'none' ? 'menu' : null));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase, overlay]);

  useEffect(() => {
    api?.refreshModifiers();
  }, [api, save.modifiers]);

  const toggleMute = () => {
    sound.init();
    progress.setMuted(!save.muted);
  };
  const openTurma = () => {
    setCharStates(api?.getCharStates() ?? []);
    setModal('turma');
  };
  const openTutorial = () => {
    sound.init();
    setOverlay('tutmenu');
  };

  const handleDemo = (action: 'spawn_vendor' | 'night_mode' | 'test_salve_todos' | 'play_hider' | 'play_seeker') => {
    if (!api) return;
    if (action === 'play_hider') api.startMatch(1);
    else if (action === 'play_seeker') api.startMatch(0);
    else if (action === 'test_salve_todos') api.demoSalveTodos();
    else {
      if (hud.phase === 'idle' || hud.tut || hud.prac) api.startMatch(1);
      if (action === 'night_mode') {
        api.cycleTod(2);
        showToast('🌙 Noite: postes e janelas acesos, vagalumes e a lanterna do procurador.', 2800);
      } else api.spawnVendor();
    }
  };

  return (
    <div className="fixed inset-0 overflow-hidden">
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full block touch-none outline-none" />
      <div ref={bubblesRef} className="fixed inset-0 z-10 pointer-events-none overflow-hidden" />
      {flash.kind && <div key={flash.id} className={`tt-flash ${flash.kind}`} />}

      {!fatal && (
        <Hud
          hud={hud}
          api={api}
          xp={save.stats.xp}
          level={lvl.level}
          muted={save.muted}
          showMinimap={save.modifiers.minimapEnabled}
          showThermal={save.modifiers.hotColdRadar}
          coach={save.stats.roundsPlayed === 0}
          toast={toast}
          trophy={trophy}
          onToggleMute={toggleMute}
          onMenu={() => setModal('menu')}
          onTurma={openTurma}
          onLab={() => setModal('lab')}
          joyBaseRef={joyBaseRef}
          joyKnobRef={joyKnobRef}
          minimapRef={minimapRef}
        />
      )}

      {hud.tut && overlay === 'none' && <TutorialPanel hud={hud} api={api} />}
      {hud.prac && overlay === 'none' && <PracticePanel hud={hud} api={api} />}

      {overlay === 'start' && !fatal && (
        <StartScreen
          api={api}
          xp={save.stats.xp}
          level={lvl.level}
          levelTitle={lvl.title}
          trophies={save.stats.unlockedAchievements.length}
          trophiesTotal={ACHIEVEMENTS.length}
          firstTime={save.stats.roundsPlayed === 0 && save.tutSeen.length === 0}
          onTutorial={openTutorial}
          onLab={() => setModal('lab')}
          onTurma={openTurma}
        />
      )}
      {overlay === 'tutmenu' && <TutorialMenu api={api} seen={save.tutSeen} />}

      {modal === 'menu' && (
        <GameMenu
          hud={hud}
          api={api}
          muted={save.muted}
          onClose={() => setModal(null)}
          onToggleMute={toggleMute}
          onTutorial={openTutorial}
          onTurma={openTurma}
          onLab={() => setModal('lab')}
        />
      )}

      <IdeasLabModal
        isOpen={modal === 'lab'}
        onClose={() => setModal(null)}
        modifiers={save.modifiers}
        onToggleModifier={(k: keyof GameModifiers) => progress.toggleModifier(k)}
        onTriggerDemoAction={handleDemo}
      />
      <NeighborhoodModal
        isOpen={modal === 'turma'}
        onClose={() => setModal(null)}
        stats={save.stats}
        storageOk={progress.storageOk}
        onReset={progress.resetProgress}
        currentSeekerIdx={hud.phase === 'idle' ? -1 : hud.seekerIdx}
        characterStatuses={charStates.map((state, id) => ({ id, state }))}
        onSelectSeekerAndStart={(idx) => api?.startMatch(idx)}
      />

      {ctxLost && <ContextLostBanner />}
      {fatal && <FatalScreen message={fatal} />}
    </div>
  );
}
