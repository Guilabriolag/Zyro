import type { RefObject } from 'react';
import { Bone, Ear, Footprints, Lightbulb, Menu, Music, ShieldAlert, Volume2, VolumeX } from 'lucide-react';
import type { EngineApi, HudState, ToastKind } from '../game/types';

export interface ToastState {
  text: string;
  kind: ToastKind;
  on: boolean;
}

export interface TrophyState {
  id: number;
  title: string;
  icon: string;
  xp: number;
  sats: number;
}

interface HudProps {
  hud: HudState;
  api: EngineApi | null;
  xp: number;
  level: number;
  muted: boolean;
  showMinimap: boolean;
  showThermal: boolean;
  /** primeira partida: mostra a dica de toque */
  coach: boolean;
  toast: ToastState;
  trophy: TrophyState | null;
  onToggleMute: () => void;
  onMenu: () => void;
  onTurma: () => void;
  onLab: () => void;
  joyBaseRef: RefObject<HTMLDivElement | null>;
  joyKnobRef: RefObject<HTMLDivElement | null>;
  minimapRef: RefObject<HTMLCanvasElement | null>;
}

const THERMAL_SEEK: [string, string, string][] = [
  ['❄️', 'Frio', '#6bb8ff'],
  ['🌤️', 'Morno', '#ffd54f'],
  ['🔥', 'Quente!', '#f0b958'],
  ['🔥', 'Pelando!', '#ff6b6b'],
];
const THERMAL_HIDE: [string, string, string][] = [
  ['😌', 'Procurador longe', '#8fd66f'],
  ['👀', 'Procurador na área', '#ffd54f'],
  ['⚠️', 'Procurador perto', '#f0b958'],
  ['🚨', 'Procurador colado!', '#ff6b6b'],
];
const DANGER = ['À VISTA!', 'CORRA PRO PIQUE!', 'PRESO NO PIQUE'];

export function Hud(p: HudProps) {
  const { hud, api } = p;
  const inGame = hud.phase !== 'idle';
  const playing = hud.phase === 'count' || hud.phase === 'search';
  const iSeek = hud.seekerIdx === 0;
  const search = hud.phase === 'search';
  const th = (iSeek ? THERMAL_SEEK : THERMAL_HIDE)[hud.thermal] || THERMAL_SEEK[0];
  const phaseColor = DANGER.includes(hud.phaseText) ? 'var(--bad)' : hud.phaseText === 'ESCONDIDO' ? 'var(--acc)' : 'var(--warn)';
  const sprintOff = () => api?.setSprint(false);

  return (
    <div className="tt-hud flex flex-col justify-between">
      {/* ---------- topo ---------- */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {inGame && (
            <div className="tt-chip font-extrabold" style={{ color: phaseColor }}>
              {hud.phaseText}
            </div>
          )}
          {playing && !hud.tut && !hud.prac && <div className="tt-chip font-mono-num">⏱ {hud.timeLeft}</div>}
          {playing && !hud.tut && !hud.prac && (
            <div className="tt-chip" title="Achados em sequência (3 = troca de procurador)">
              <span>🔎 {hud.seekerName}</span>
              <span className="flex gap-1" aria-label={`${hud.seq} de 3 em sequência`}>
                {[0, 1, 2].map((i) => (
                  <i key={i} className="block w-2 h-2 rounded-full" style={{ background: i < hud.seq ? 'var(--warn)' : 'rgba(255,255,255,.18)' }} />
                ))}
              </span>
            </div>
          )}
          {playing && hud.prisoners > 0 && (
            <div className="tt-chip" style={{ color: 'var(--bad)' }} title="Presos no pique">
              🔒 {hud.prisoners}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            {!hud.tut && (
              <button className="tt-iconbtn font-mono-num" onClick={p.onTurma} title="Turma & Troféus">
                <span className="text-[#8fd66f]">⬡ {p.xp}</span>
                <span className="hidden sm:inline text-[#a9bda5]">Nv {p.level}</span>
              </button>
            )}
            {!hud.tut && (
              <button className="tt-iconbtn !hidden md:!inline-flex" onClick={p.onLab} title="Lab 2.0">
                <Lightbulb className="w-4 h-4 text-[#8fd66f]" />
                Lab 2.0
              </button>
            )}
            <button className="tt-iconbtn" onClick={p.onToggleMute} aria-label={p.muted ? 'Ligar som' : 'Desligar som'}>
              {p.muted ? <VolumeX className="w-4 h-4 text-[#ff7a6b]" /> : <Volume2 className="w-4 h-4 text-[#8fd66f]" />}
            </button>
            <button className="tt-iconbtn" onClick={p.onMenu} aria-label="Menu e pausa">
              <Menu className="w-4 h-4" />
            </button>
          </div>

          {hud.canSkip && (
            <button
              onClick={() => api?.skipCount()}
              className="pointer-events-auto h-10 px-4 rounded-xl bg-[#f0b958] text-[#0a1a08] font-extrabold text-xs shadow-lg active:scale-95 transition"
            >
              ⏩ Pular contagem
            </button>
          )}

          {p.showMinimap && inGame && !hud.tut && !hud.prac && (
            <div className="tt-minimap" aria-hidden>
              <canvas ref={p.minimapRef} />
            </div>
          )}
          {p.showThermal && search && !hud.tut && !hud.prac && hud.meState !== 'jail' && (
            <div className="tt-chip" style={{ color: th[2], height: 28, fontSize: 11 }}>
              <span>{th[0]}</span>
              {th[1]}
            </div>
          )}
        </div>
      </div>

      {/* ---------- centro: contagem, avisos, toast ---------- */}
      <div className="tt-center">
        {p.trophy && (
          <div key={p.trophy.id} className="tt-sheet flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#1b2a14]/95 border border-[#f0b958]/60 shadow-2xl">
            <span className="text-2xl">{p.trophy.icon}</span>
            <div>
              <div className="text-[10px] font-extrabold tracking-widest text-[#f0b958]">TROFÉU DESBLOQUEADO</div>
              <div className="text-sm font-bold text-white leading-tight">{p.trophy.title}</div>
              <div className="text-[11px] font-mono-num text-[#a9bda5]">
                +{p.trophy.xp} XP · +{p.trophy.sats} Sats
              </div>
            </div>
          </div>
        )}
        {hud.big && (
          <div key={hud.big} className="font-display font-bold text-white text-8xl leading-none drop-shadow-[0_6px_28px_rgba(0,0,0,.9)]" style={{ animation: 'tt-big 1s ease-out' }}>
            {hud.big}
          </div>
        )}
        {hud.cover && <div className="px-3.5 py-1.5 rounded-full bg-[#8fd66f] text-[#0a1a08] text-xs font-extrabold shadow-lg">🍦 Na carona do carrinho: o procurador não te vê!</div>}
        {search && hud.meState === 'jail' && !hud.tut && (
          <div className="px-3.5 py-1.5 rounded-full bg-[#2a1512]/95 border border-[#ff7a6b]/50 text-[#ffb3a8] text-xs font-bold shadow-lg text-center">
            🔒 Você está preso. Um amigo pode bater SALVE TODOS no pique!
          </div>
        )}
        <div className={`tt-toast ${p.toast.kind} ${p.toast.on ? '' : 'off'}`} role="status" aria-live="polite">
          {p.toast.text}
        </div>
      </div>

      {/* ---------- base: joystick + ações ---------- */}
      {inGame && !hud.tut && (
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col items-start gap-2">
            <div className="tt-chip" style={{ height: 26, padding: '0 10px' }}>
              <Footprints className="w-3.5 h-3.5 text-[#8fd66f]" />
              <div className="w-20 h-1.5 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-label="Fôlego" aria-valuenow={hud.stamina} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full" style={{ width: `${hud.stamina}%`, background: hud.stamina > 30 ? 'var(--acc)' : 'var(--bad)', transition: 'width .12s linear' }} />
              </div>
            </div>
            {p.coach && playing && (
              <div className="tt-coach">
                👆 Toque e arraste <b>deste lado</b> para andar.
                <br />
                Arraste <b>do outro lado</b> para olhar em volta.
              </div>
            )}
            <div ref={p.joyBaseRef} className="tt-joy">
              <div ref={p.joyKnobRef} className="tt-knob" />
            </div>
            <div className="tt-kbd text-[11px] text-[#a9bda5] bg-[#0c160e]/80 px-2.5 py-1 rounded-lg border border-white/10">
              <b className="text-white">WASD</b> mover · <b className="text-white">Shift</b> correr · <b className="text-white">E</b> ação · <b className="text-white">Q</b> {iSeek ? 'escutar' : 'assobiar'} ·{' '}
              <b className="text-white">F</b> salve todos · <b className="text-white">G</b> biscoito · <b className="text-white">B</b> bola · roda do mouse: zoom
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap items-center justify-end gap-2 max-w-[62vw]">
              {hud.nearDog && (
                <button className="tt-ctx bg-[#f0b958] text-[#0a1a08]" onClick={() => api?.feedDog()}>
                  <Bone className="w-4 h-4" />
                  Dar biscoito
                </button>
              )}
              {hud.nearBall && (
                <button className="tt-ctx bg-white text-[#0a1a08]" onClick={() => api?.kickBall()}>
                  ⚽ Chutar
                </button>
              )}
              {p.showThermal && search && !hud.prac && !iSeek && hud.meState !== 'jail' && (
                <button
                  className="tt-ctx border"
                  style={hud.whistleCd > 0 ? { background: 'rgba(12,22,14,.75)', color: 'var(--mut)', borderColor: 'var(--line)' } : { background: '#172b19', color: 'var(--acc)', borderColor: 'rgba(143,214,111,.5)' }}
                  disabled={hud.whistleCd > 0}
                  onClick={() => api?.whistle()}
                >
                  <Music className="w-4 h-4" />
                  {hud.whistleCd > 0 ? `${hud.whistleCd}s` : 'Assobiar'}
                </button>
              )}
              {p.showThermal && search && !hud.prac && iSeek && (
                <button
                  className="tt-ctx border"
                  style={hud.sonarCd > 0 ? { background: 'rgba(12,22,14,.75)', color: 'var(--mut)', borderColor: 'var(--line)' } : { background: '#13243a', color: '#8cc8ff', borderColor: 'rgba(107,184,255,.5)' }}
                  disabled={hud.sonarCd > 0}
                  onClick={() => api?.sonar()}
                >
                  <Ear className="w-4 h-4" />
                  {hud.sonarCd > 0 ? `${hud.sonarCd}s` : 'Escutar'}
                </button>
              )}
            </div>

            {hud.canSalve && (
              <button
                onClick={() => api?.salveTodos()}
                className="pointer-events-auto flex items-center gap-2 h-14 px-5 rounded-2xl bg-gradient-to-r from-[#ffd54f] to-[#ff9a3c] text-[#0a1a08] font-extrabold text-sm border-2 border-white active:scale-95 transition"
                style={{ animation: 'tt-glow 1.1s infinite' }}
              >
                <ShieldAlert className="w-5 h-5" />
                SALVE TODOS! ({hud.prisoners})
              </button>
            )}

            <div className="flex items-end gap-2.5">
              <button
                className={`tt-sprint ${hud.sprinting ? 'on' : ''}`}
                aria-label="Segure para correr"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  api?.setSprint(true);
                }}
                onPointerUp={sprintOff}
                onPointerCancel={sprintOff}
                onLostPointerCapture={sprintOff}
                onContextMenu={(e) => e.preventDefault()}
              >
                <Footprints className="w-5 h-5" />
                CORRER
              </button>
              {hud.actVisible && (
                <button key={hud.actLabel} className={`tt-act ${hud.actDim ? 'dim' : ''}`} onClick={() => api?.act()}>
                  {hud.actLabel}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
