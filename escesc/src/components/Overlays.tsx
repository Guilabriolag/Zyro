import { Lightbulb, Play, Sparkles, X } from 'lucide-react';
import type { EngineApi, HudState } from '../game/types';

const SHELL =
  'fixed inset-0 z-40 flex bg-[#080e08]/80 backdrop-blur-sm pointer-events-auto overflow-y-auto custom-scroll ' +
  'pt-[calc(env(safe-area-inset-top,0px)+14px)] pb-[calc(env(safe-area-inset-bottom,0px)+14px)] px-[calc(env(safe-area-inset-left,0px)+14px)]';
const CARD = 'tt-sheet m-auto w-full rounded-3xl bg-[#0c160e]/95 border border-[#c8f0be]/30 shadow-2xl';

/* ------------------------------------------------------------ tela inicial */
interface StartProps {
  api: EngineApi | null;
  xp: number;
  level: number;
  levelTitle: string;
  trophies: number;
  trophiesTotal: number;
  firstTime: boolean;
  onTutorial: () => void;
  onLab: () => void;
  onTurma: () => void;
}

export function StartScreen(p: StartProps) {
  return (
    <div className={SHELL}>
      <div className={`${CARD} max-w-lg p-5 sm:p-7 text-center`}>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8fd66f]/15 border border-[#8fd66f]/30 text-[#8fd66f] text-[11px] font-bold">
          <Sparkles className="w-3.5 h-3.5" />
          Zyro Toys · Edição 2.1
        </div>
        <h1 className="mt-1 text-5xl sm:text-6xl font-bold font-display tracking-tight text-white leading-none">TIC-TAC</h1>
        <h2 className="text-lg sm:text-xl font-bold text-[#f0b958] mt-1">Esconde-esconde do bairro</h2>

        <p className="[@media(max-height:480px)]:hidden text-[13px] sm:text-sm text-[#a9bda5] leading-relaxed mt-3">
          O procurador conta até 30 no <b className="text-[#ffd54f]">pique</b> (círculo amarelo). Quem for achado corre até o pique para se salvar. Ache{' '}
          <b className="text-white">3 em sequência</b> e o primeiro achado vira o próximo procurador.
        </p>

        <button
          onClick={p.onTurma}
          className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-[#a9bda5] active:scale-95 transition"
        >
          <span className="text-[#8fd66f] font-mono-num">⬡ {p.xp} XP</span>
          <span>
            Nível {p.level} · {p.levelTitle}
          </span>
          <span className="text-[#f0b958]">
            🏆 {p.trophies}/{p.trophiesTotal}
          </span>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
          <button onClick={() => p.api?.startMatch(0)} className="flex items-center justify-center gap-2 h-14 rounded-2xl bg-[#8fd66f] text-[#0a1a08] font-extrabold text-sm shadow-lg active:scale-95 transition">
            <Play className="w-4 h-4 fill-current" />
            COMEÇAR PROCURANDO
          </button>
          <button onClick={() => p.api?.startMatch(1)} className="flex items-center justify-center gap-2 h-14 rounded-2xl bg-[#f0b958] text-[#0a1a08] font-extrabold text-sm shadow-lg active:scale-95 transition">
            🙈 COMEÇAR ESCONDENDO
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-2.5">
          <button
            onClick={() => p.api?.startPractice()}
            className={`h-12 rounded-2xl text-xs font-bold active:scale-95 transition ${p.firstTime ? 'bg-white text-[#0a1a08]' : 'bg-white/10 border border-white/15 text-white'}`}
          >
            🎮 Prática{p.firstTime ? ' (comece aqui)' : ''}
          </button>
          <button onClick={p.onTutorial} className="h-12 rounded-2xl bg-white/10 border border-white/15 text-white text-xs font-bold active:scale-95 transition">
            🎬 Como jogar
          </button>
          <button onClick={p.onLab} className="flex items-center justify-center gap-1 h-12 rounded-2xl bg-[#182e1b] border border-[#8fd66f]/40 text-[#8fd66f] text-xs font-bold active:scale-95 transition">
            <Lightbulb className="w-3.5 h-3.5" />
            Lab 2.0
          </button>
        </div>

        <ul className="[@media(max-height:680px)]:hidden mt-4 text-left grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#c7d8c3] p-3 rounded-2xl bg-[#142617]/80 border border-[#8fd66f]/20">
          <li>🦸 Salve Todos no pique</li>
          <li>🌡️ Frio / Quente + assobio</li>
          <li>🦴 Biscoito pro Caramelo · ⚽ bola</li>
          <li>🔦 Noite com lanterna e vagalumes</li>
          <li>🍦 Carona no sorveteiro</li>
          <li>🏃 Fôlego, troféus e níveis</li>
        </ul>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- menu do tutorial */
interface TutMenuProps {
  api: EngineApi | null;
  seen: number[];
}

export function TutorialMenu({ api, seen }: TutMenuProps) {
  const eps = api?.episodes ?? [];
  return (
    <div className={SHELL}>
      <div className={`${CARD} max-w-md p-5 flex flex-col max-h-full`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold font-display text-white">Tutorial animado</h2>
            <p className="text-xs text-[#a9bda5] mt-0.5">
              Cada episódio roda no jogo real. Vistos: {seen.length}/{eps.length}
            </p>
          </div>
          <button onClick={() => api?.tutClose()} className="tt-iconbtn shrink-0" aria-label="Fechar">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-3 space-y-2 overflow-y-auto custom-scroll pr-1">
          <button onClick={() => api?.startPractice()} className="w-full text-left px-4 h-14 rounded-2xl bg-[#f0b958] text-[#0a1a08] font-extrabold text-sm active:scale-[.98] transition">
            🎮 Prática guiada: jogue e aprenda
          </button>
          {eps.map((e, i) => (
            <button
              key={i}
              onClick={() => api?.startEpisode(i)}
              className="w-full flex items-center gap-3 text-left px-3.5 h-[52px] rounded-xl bg-white/5 border border-[#c8f0be]/15 text-sm font-semibold text-[#f0f7ea] active:scale-[.98] active:bg-white/10 transition"
            >
              <span className="text-xl w-7 text-center">{e.icon}</span>
              <span className="flex-1 min-w-0 truncate">{e.n}</span>
              <span className="text-[11px] font-mono-num text-[#a9bda5]">{e.secs}s</span>
              <span className={`text-xs font-bold ${seen.includes(i) ? 'text-[#8fd66f]' : 'text-white/20'}`}>✓</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------- painel do episódio atual */
export function TutorialPanel({ hud, api }: { hud: HudState; api: EngineApi | null }) {
  return (
    <div className="fixed left-0 right-0 bottom-0 z-30 pointer-events-none px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
      <div className="tt-sheet pointer-events-auto mx-auto max-w-xl rounded-2xl bg-[#0c160e]/95 border border-[#c8f0be]/30 p-3.5 sm:p-4 shadow-2xl">
        <div className="flex items-center justify-between text-[11px] font-extrabold tracking-widest uppercase text-[#8fd66f]">
          <span className="truncate">{hud.tutTitle}</span>
          <span className="shrink-0 pl-2 text-[#a9bda5]">
            Cena {hud.tutScene + 1}/{hud.tutScenes}
          </span>
        </div>
        <div className="flex gap-1 mt-2">
          {Array.from({ length: hud.tutScenes }, (_, i) => (
            <span key={i} className="tt-bar flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: i < hud.tutScene ? 'var(--acc)' : 'rgba(255,255,255,.14)' }}>
              {i === hud.tutScene && <i key={`${hud.tutIdx}-${i}`} style={{ animationDuration: `${hud.tutDur}s`, animationPlayState: hud.tutPaused || hud.paused ? 'paused' : 'running' }} />}
            </span>
          ))}
        </div>
        <p key={`${hud.tutIdx}-${hud.tutScene}`} className="mt-2.5 mb-3 text-[15px] sm:text-base text-[#f0f7ea] leading-snug min-h-[3.2em]" aria-live="polite" style={{ animation: 'tt-pop .25s ease-out' }}>
          {hud.tutText}
        </p>
        <div className="flex gap-2 whitespace-nowrap">
          <button onClick={() => api?.tutPause()} className="h-11 px-3.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold active:scale-95 transition">
            {hud.tutPaused ? '▶ Continuar' : '⏸ Pausar'}
          </button>
          <button onClick={() => api?.tutRepeat()} className="h-11 w-11 rounded-xl bg-white/10 border border-white/15 text-base font-bold active:scale-95 transition" aria-label="Repetir episódio">
            ↺
          </button>
          <button onClick={() => api?.tutNext()} className="h-11 flex-1 max-w-[150px] rounded-xl bg-[#8fd66f] text-[#0a1a08] text-xs font-extrabold active:scale-95 transition">
            Próxima ›
          </button>
          <button onClick={() => api?.tutToMenu()} className="h-11 px-3.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold ml-auto active:scale-95 transition" aria-label="Lista de episódios">
            ☰<span className="hidden sm:inline"> Episódios</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------- painel da prática guiada */
export function PracticePanel({ hud, api }: { hud: HudState; api: EngineApi | null }) {
  return (
    <div className="fixed left-0 right-0 z-30 pointer-events-none px-3 top-[calc(env(safe-area-inset-top,0px)+58px)]">
      <div className="pointer-events-auto mx-auto max-w-md rounded-2xl bg-[#0c160e]/95 border border-[#f0b958]/45 p-3 shadow-2xl">
        <div className="flex items-center justify-between text-[11px] font-extrabold tracking-widest uppercase text-[#f0b958]">
          <span>🎮 Prática guiada</span>
          <span>
            Passo {hud.pracStep + 1}/{hud.pracSteps}
          </span>
        </div>
        <div className="flex gap-1 mt-2">
          {Array.from({ length: hud.pracSteps }, (_, i) => (
            <span key={i} className="flex-1 h-1.5 rounded-full transition-colors" style={{ background: i < hud.pracStep ? 'var(--acc)' : i === hud.pracStep ? 'var(--warn)' : 'rgba(255,255,255,.14)' }} />
          ))}
        </div>
        <p key={hud.pracStep} className="mt-2 text-sm sm:text-[15px] text-[#f0f7ea] leading-snug" aria-live="polite" style={{ animation: 'tt-pop .25s ease-out' }}>
          {hud.pracText}
        </p>
        <div className="flex gap-2 mt-2.5">
          <button onClick={() => api?.pracSkip()} className="h-10 px-3.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold active:scale-95 transition">
            Pular passo ›
          </button>
          <button onClick={() => api?.pracExit(false)} className="h-10 px-3.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold active:scale-95 transition">
            ✕ Sair
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ menu de pausa */
interface MenuProps {
  hud: HudState;
  api: EngineApi | null;
  muted: boolean;
  onClose: () => void;
  onToggleMute: () => void;
  onTutorial: () => void;
  onTurma: () => void;
  onLab: () => void;
}

export function GameMenu(p: MenuProps) {
  const inMatch = p.hud.phase === 'count' || p.hud.phase === 'search' || p.hud.phase === 'over';
  const item = 'flex items-center gap-2.5 h-[52px] px-4 rounded-2xl bg-white/7 border border-white/12 text-sm font-bold text-white text-left active:scale-[.97] active:bg-white/15 transition';
  const run = (fn: () => void) => () => {
    p.onClose();
    fn();
  };
  return (
    <div className={`${SHELL} z-50`} onClick={p.onClose}>
      <div className={`${CARD} max-w-sm p-5`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold font-display text-white">{p.hud.phase === 'idle' ? 'Menu' : 'Jogo pausado'}</h2>
          <button onClick={p.onClose} className="tt-iconbtn" aria-label="Fechar menu">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2 mt-4">
          {p.hud.phase !== 'idle' && (
            <button onClick={p.onClose} className="flex items-center justify-center gap-2 h-14 rounded-2xl bg-[#8fd66f] text-[#0a1a08] font-extrabold text-sm active:scale-[.97] transition">
              <Play className="w-4 h-4 fill-current" />
              CONTINUAR
            </button>
          )}
          {inMatch && (
            <button className={item} onClick={run(() => p.api?.startMatch(p.hud.seekerIdx === 0 ? 1 + Math.floor(Math.random() * 10) : 0))}>
              🔄 {p.hud.seekerIdx === 0 ? 'Nova rodada: quero me esconder' : 'Nova rodada: quero procurar'}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button className={item} onClick={() => p.api?.cycleTod()}>
              {p.hud.todLabel}
            </button>
            <button className={item} onClick={p.onToggleMute}>
              {p.muted ? '🔇 Som desligado' : '🔊 Som ligado'}
            </button>
          </div>
          <button className={item} onClick={run(p.onTutorial)}>
            🎬 Tutorial e prática guiada
          </button>
          <button className={item} onClick={run(p.onTurma)}>
            🏆 Turma & troféus
          </button>
          <button className={item} onClick={run(p.onLab)}>
            💡 Lab 2.0 — regras e novidades
          </button>
          {p.hud.phase !== 'idle' && (
            <button className={`${item} !text-[#ffb3a8]`} onClick={run(() => p.api?.goHome())}>
              🏠 Voltar para a tela inicial
            </button>
          )}
        </div>
        <p className="mt-4 text-[11px] text-[#a9bda5] leading-relaxed">
          <b className="text-white">Toque:</b> polegar esquerdo move (o joystick aparece onde você tocar), arraste no lado direito para girar a câmera, pinça para zoom.
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- erros fatais */
export function FatalScreen({ message }: { message: string }) {
  const webgl = message === 'WEBGL_UNAVAILABLE';
  return (
    <div className={`${SHELL} z-[60] !bg-[#10180f]`}>
      <div className={`${CARD} max-w-md p-6 text-center`}>
        <div className="text-4xl">{webgl ? '🧩' : '⚠️'}</div>
        <h2 className="mt-2 text-xl font-bold font-display text-white">{webgl ? 'Seu navegador não liberou o 3D (WebGL)' : 'O jogo encontrou um erro'}</h2>
        <p className="mt-2 text-sm text-[#a9bda5] leading-relaxed">
          {webgl
            ? 'O Tic-Tac precisa de WebGL para desenhar a praça. Tente: atualizar o navegador, fechar outras abas pesadas, desativar o modo de economia de energia ou abrir no Chrome/Safari.'
            : 'Recarregue a página. Se o erro continuar, envie esta mensagem para quem publicou o jogo:'}
        </p>
        {!webgl && <pre className="mt-3 p-3 rounded-xl bg-black/40 text-left text-[11px] text-[#ffb3a8] whitespace-pre-wrap break-words select-text">{message}</pre>}
        <button onClick={() => window.location.reload()} className="mt-4 h-12 px-6 rounded-2xl bg-[#8fd66f] text-[#0a1a08] font-extrabold text-sm active:scale-95 transition">
          Recarregar
        </button>
      </div>
    </div>
  );
}

export function ContextLostBanner() {
  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-[#10180f]/90 pointer-events-auto p-6 text-center">
      <div>
        <div className="text-3xl">🔄</div>
        <p className="mt-2 text-sm font-bold text-white">Recuperando os gráficos…</p>
        <p className="mt-1 text-xs text-[#a9bda5]">O sistema pausou o 3D (acontece ao trocar de app). Se não voltar sozinho:</p>
        <button onClick={() => window.location.reload()} className="mt-3 h-11 px-5 rounded-xl bg-[#8fd66f] text-[#0a1a08] font-extrabold text-sm">
          Recarregar
        </button>
      </div>
    </div>
  );
}
