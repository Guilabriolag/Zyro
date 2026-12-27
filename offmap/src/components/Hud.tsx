import { useEffect, useRef, useState } from "react";
import {
  HUD_INV_KEYS,
  NEEDS_META,
  RES_META,
  type CampOption,
  type CharHud,
  type HudSnapshot,
  type NeedKey,
} from "../game/data";

interface Props {
  hud: HudSnapshot;
  isTouch: boolean;
  onStick: (x: number, y: number) => void;
  onSprint: (active: boolean) => void;
  onAttack: () => void;
  onAction: () => void;
  onEat: () => void;
  onCamp: () => void;
  onCampAction: (id: string) => void;
  onCloseCamp: () => void;
}

const NEED_COLOR: Record<NeedKey, string> = {
  hyd: "#5ad2ff",
  nut: "#b6ff6b",
  ene: "#ffb347",
  tem: "#ff7ad9",
  san: "#7cffb2",
  hp: "#ff5470",
};

const norm = (key: NeedKey, v: number) => (key === "tem" ? Math.max(0, Math.min(100, ((v - 5) / 30) * 100)) : v);

function Vitals({ char, title, accent, help }: { char: CharHud; title: string; accent: string; help: boolean }) {
  const status = char.debilitated ? "CRÍTICO" : char.resting ? "DESCANSANDO" : char.moving ? "EM MOVIMENTO" : "ESTÁVEL";
  return (
    <div className="panel w-[142px] rounded-xl p-2 sm:w-[168px]">
      <div className="flex items-center gap-1.5">
        <span
          className="grid h-5 w-5 place-items-center rounded font-hud text-[10px] font-bold"
          style={{ background: `${accent}22`, color: accent, border: `1px solid ${accent}55` }}
        >
          {title}
        </span>
        <span className="flex-1 font-hud text-[8.5px] tracking-[0.12em] text-white/40">{status}</span>
        {help && (
          <span className="rounded bg-mint/15 px-1 py-[1px] font-hud text-[7.5px] tracking-wide text-mint">AJUDA</span>
        )}
      </div>
      <div className="mt-1.5 space-y-[3px]">
        {NEEDS_META.map((n) => {
          const raw = char.needs[n.key];
          const v = norm(n.key, raw);
          const low = v < 22;
          return (
            <div key={n.key} className="flex items-center gap-1.5">
              <span className="w-3 text-center text-[9px] leading-none">{n.icon}</span>
              <span className="hidden w-9 font-hud text-[8px] tracking-wide text-white/35 sm:block">{n.label}</span>
              <div className="relative h-[5px] flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${low ? "animate-pulse" : ""}`}
                  style={{
                    width: `${Math.max(2, v)}%`,
                    background: NEED_COLOR[n.key],
                    boxShadow: `0 0 8px ${NEED_COLOR[n.key]}80`,
                  }}
                />
              </div>
              <span className="w-5 text-right font-hud text-[8px] text-white/40">{Math.round(v)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useRef(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const handle = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = r.width / 2 - 14;
    const d = Math.hypot(dx, dy);
    if (d > max) {
      dx = (dx / d) * max;
      dy = (dy / d) * max;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / max, dy / max);
  };

  const reset = () => {
    active.current = false;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      ref={ref}
      onPointerDown={(e) => {
        active.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        handle(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (active.current) handle(e.clientX, e.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      className="pointer-events-auto relative grid h-[112px] w-[112px] touch-none place-items-center rounded-full border border-mint/35 bg-mint/[0.06] backdrop-blur-sm"
      style={{ boxShadow: "inset 0 0 24px rgba(124,255,178,0.12)" }}
    >
      <div className="absolute inset-3 rounded-full border border-dashed border-white/10" />
      <div className="absolute top-1/2 left-1/2 h-px w-8 -translate-x-1/2 -translate-y-1/2 bg-white/10" />
      <div className="absolute top-1/2 left-1/2 h-8 w-px -translate-x-1/2 -translate-y-1/2 bg-white/10" />
      <div
        className="h-12 w-12 rounded-full border border-mint/60 bg-gradient-to-br from-mint/90 to-[#2fae76] shadow-[0_0_18px_rgba(124,255,178,0.45)] transition-transform duration-75"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}

function CampModal({
  hud,
  onAction,
  onClose,
}: {
  hud: HudSnapshot;
  onAction: (id: string) => void;
  onClose: () => void;
}) {
  const sections = new Map<string, CampOption[]>();
  hud.camp.forEach((o) => {
    const arr = sections.get(o.section) ?? [];
    arr.push(o);
    sections.set(o.section, arr);
  });

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="panel animate-rise relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-mint/70 to-transparent" />
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <p className="font-hud text-[9px] tracking-[0.24em] text-mint/70">ACAMPAMENTO // {hud.biomeCode}</p>
            <h3 className="text-lg font-bold tracking-wide text-white">🏕️ Estação de campo</h3>
            <p className="mt-0.5 font-hud text-[9.5px] tracking-wide text-white/40">
              ABRIGO {hud.shelterStage}/3 · GERADOR {hud.fireFuel !== null ? `${hud.fireFuel.toFixed(1)}h` : "OFFLINE"} ·
              CONFIANÇA {hud.trust}%
            </p>
            <p className="mt-1 font-hud text-[9.5px] tracking-wide text-magenta/80">
              ◈ {hud.ep} NÚCLEOS DE DADOS · EVOLUÇÃO {hud.evoTotal}/{hud.evoMax}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar acampamento"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/12 text-white/50 transition hover:border-white/30 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="no-scrollbar flex-1 overflow-y-auto px-3 py-2">
          {[...sections.entries()].map(([section, opts]) => (
            <div key={section} className="mb-2">
              <p className="px-1 pt-2 pb-1 font-hud text-[9px] tracking-[0.22em] text-ice/60 uppercase">{section}</p>
              <div className="space-y-1.5">
                {opts.map((o) => {
                  const available = o.state === "available";
                  const done = o.state === "done";
                  return (
                    <button
                      key={o.id}
                      type="button"
                      disabled={!available}
                      onClick={() => onAction(o.id)}
                      className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition ${
                        done
                          ? "border-mint/25 bg-mint/[0.06]"
                          : available
                            ? "border-white/12 bg-white/[0.04] hover:border-mint/50 hover:bg-mint/[0.08] active:scale-[0.99]"
                            : "border-white/[0.06] bg-black/20 opacity-45"
                      }`}
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-white/10 bg-black/30 text-sm">
                        {o.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-[12.5px] font-semibold ${done ? "text-mint" : "text-white/85"}`}>
                          {o.label}
                        </span>
                        {o.sub && <span className="block truncate font-hud text-[9.5px] text-white/40">{o.sub}</span>}
                      </span>
                      {o.cost && (
                        <span className="shrink-0 font-hud text-[10px] tracking-wide text-amber/80">{o.cost}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-lg border border-white/12 bg-white/[0.03] py-2.5 text-[12px] font-semibold tracking-wide text-white/70 transition hover:border-white/30 hover:text-white"
          >
            Fechar (C / ESC)
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Hud({
  hud,
  isTouch,
  onStick,
  onSprint,
  onAttack,
  onAction,
  onEat,
  onCamp,
  onCampAction,
  onCloseCamp,
}: Props) {
  const hh = Math.floor(hud.hour);
  const mm = Math.floor((hud.hour - hh) * 60);
  const critical = hud.a.needs.hp < 30 || hud.a.needs.tem < 14 || hud.a.needs.san < 18;
  const canEat = hud.inv.food > 0 && !hud.action && !hud.campOpen;
  const nearCamp = hud.promptKind === "camp";
  const [intro, setIntro] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setIntro(false), 9000);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {!hudHidden && critical && (
        <div className="absolute inset-0 border-[3px] border-danger/30 [box-shadow:inset_0_0_120px_rgba(255,84,112,0.22)]" />
      )}

      {!hudHidden && intro && !hud.met && (
        <div className="absolute inset-x-0 top-[32%] flex justify-center px-4">
          <div className="panel animate-rise max-w-xs rounded-xl px-4 py-3 text-center">
            <p className="font-hud text-[9px] tracking-[0.24em] text-amber/80">SINAL DE B ATIVO</p>
            <p className="mt-1 text-[12px] leading-snug text-white/70">
              Siga a coluna âmbar no horizonte. Aproxime-se para formar dupla.
            </p>
            <p className="mt-1.5 font-hud text-[9px] tracking-wide text-white/35">
              {hud.objective}
            </p>
          </div>
        </div>
      )}

      {!hudHidden && <>
      {/* top */}
      <div className="absolute inset-x-0 top-0 flex flex-col gap-1.5 p-2 sm:p-3">
        <div className="flex items-start gap-2">
          <div className="panel min-w-0 flex-1 rounded-xl px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-hud text-[9px] tracking-[0.14em]">
              <span className="text-mint/80">{hud.biomeCode}</span>
              <span className="text-white/25">/</span>
              <span className="text-white/55">DIA {hud.day}</span>
              <span className="text-white/25">/</span>
              <span className="text-white/55">
                {String(hh).padStart(2, "0")}:{String(mm).padStart(2, "0")}
              </span>
              <span className="text-white/25">/</span>
              <span className={hud.weather === "rain" ? "text-ice" : "text-amber/80"}>
                {hud.weather === "rain" ? "🌧 CHUVA ÁCIDA" : "☀️ LIMPO"}
              </span>
              {hud.fireFuel !== null && (
                <span className="rounded border border-amber/30 bg-amber/10 px-1.5 py-[1px] text-amber/90">
                  🔋 {hud.fireFuel.toFixed(1)}h
                </span>
              )}
              <span className="rounded border border-magenta/40 bg-magenta/10 px-1.5 py-[1px] text-magenta">
                ◈ {hud.ep}
              </span>
              <span className="ml-auto flex items-center gap-1 text-white/40">
                <span className="hidden sm:inline">CONFIANÇA</span>
                <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-white/10">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber to-mint"
                    style={{ width: `${hud.trust}%` }}
                  />
                </span>
                <span className="font-hud text-[8.5px] text-white/55">{hud.trust}%</span>
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-[12.5px] font-semibold tracking-wide text-white/90">
                <span className="mr-1.5 text-mint">▸</span>
                {hud.objective}
              </p>
              {hud.compass && (
                <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-ice/25 bg-ice/10 px-2 py-[2px]">
                  <span className="grid h-4 w-4 place-items-center">
                    <span
                      className="text-[10px] leading-none text-ice transition-transform duration-200"
                      style={{ transform: `rotate(${hud.compass.angle}deg)` }}
                    >
                      ▲
                    </span>
                  </span>
                  <span className="font-hud text-[8.5px] tracking-wide text-ice/90">
                    {hud.compass.label} {hud.compass.dist}m
                  </span>
                </div>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {HUD_INV_KEYS.map((k) => (
                <span
                  key={k}
                  className="flex items-center gap-1 rounded border border-white/10 bg-black/30 px-1.5 py-[1px] font-hud text-[9.5px] text-white/70"
                  title={RES_META[k].name}
                >
                  <span className="text-[10px]">{RES_META[k].icon}</span>
                  {hud.inv[k]}
                </span>
              ))}
              <span className="ml-auto flex items-center gap-1 font-hud text-[9px] text-ice/70">
                🔎 {hud.cluesFound}/{hud.cluesTotal}
              </span>
            </div>
          </div>
          <div className="panel hidden shrink-0 rounded-xl px-2.5 py-2 sm:block">
            <p className="font-hud text-[8px] tracking-[0.16em] text-white/35">FERRAMENTAS</p>
            <div className="mt-1 flex gap-1 text-sm">
              {[
                ["🪚", hud.tools.saw],
                ["⚡", hud.tools.shock],
                ["🔋", hud.tools.generator],
                ["🔦", hud.tools.neon],
              ].map(([icon, owned], i) => (
                <span
                  key={i}
                  className={`grid h-6 w-6 place-items-center rounded border ${
                    owned ? "border-mint/40 bg-mint/10" : "border-white/8 bg-black/30 opacity-25 grayscale"
                  }`}
                >
                  {icon as string}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-start justify-between gap-2">
          <Vitals char={hud.a} title="A" accent="#7cffb2" help={false} />
          <Vitals char={hud.b} title="B" accent="#ffb347" help={hud.helpActive} />
        </div>
      </div>

      {/* logs */}
      <div className="absolute inset-x-0 bottom-[172px] flex flex-col items-center gap-1 px-3 sm:bottom-[168px]">
        {hud.logs.slice(0, 3).map((l, i) => (
          <div
            key={l.id}
            className={`max-w-[92vw] rounded-md border-l-2 bg-black/70 px-2.5 py-1 text-center text-[11px] leading-snug backdrop-blur-sm transition ${
              l.tone === "good"
                ? "border-mint text-mint/90"
                : l.tone === "warn"
                  ? "border-amber text-amber/90"
                  : "border-ice text-white/70"
            }`}
            style={{ opacity: 1 - i * 0.28 }}
          >
            {l.text}
          </div>
        ))}
      </div>

      {/* prompt / action */}
      <div className="absolute inset-x-0 bottom-[118px] flex flex-col items-center gap-1.5 px-3">
        {hud.action ? (
          <div className="panel w-[220px] rounded-lg px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-hud text-[9.5px] tracking-wide text-amber/90">{hud.action.label}</span>
              <span className="font-hud text-[9px] text-white/40">{Math.round(hud.action.progress * 100)}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber to-mint transition-[width] duration-100"
                style={{ width: `${hud.action.progress * 100}%` }}
              />
            </div>
          </div>
        ) : hud.prompt ? (
          <div className="flex items-center gap-2 rounded-full border border-mint/30 bg-black/75 py-1 pr-3 pl-1 backdrop-blur-sm">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-mint font-hud text-[11px] font-bold text-[#04140c]">
              A
            </span>
            <span className="text-[11.5px] font-semibold tracking-wide text-white/85">{hud.prompt}</span>
          </div>
        ) : null}
      </div>

      </>}

      {/* HUD visibility control */}
      <button type="button" onClick={() => setHudHidden((v) => !v)} className="pointer-events-auto absolute right-3 top-3 z-30 rounded-full border border-white/25 bg-black/65 px-3 py-2 font-hud text-[10px] tracking-wide text-white/85 backdrop-blur-md" aria-label={hudHidden ? "Mostrar HUD" : "Ocultar HUD"}>
        {hudHidden ? "◉ MOSTRAR HUD" : "◎ OCULTAR HUD"}
      </button>

      {/* controls */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {isTouch ? (
          <Joystick onMove={onStick} />
        ) : (
          <div className="panel rounded-lg px-2.5 py-1.5 font-hud text-[9px] leading-relaxed tracking-wide text-white/40">
            <div>
              <b className="text-white/70">WASD</b> mover · <b className="text-white/70">ARRASTE</b> girar
            </div>
            <div>
              <b className="text-white/70">E</b> ação · <b className="text-white/70">Q</b> bater · <b className="text-white/70">SHIFT</b> correr · <b className="text-white/70">F</b> ração · <b className="text-white/70">C</b> campo
            </div>
          </div>
        )}

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            {isTouch && <button type="button" onPointerDown={(e) => { e.preventDefault(); onSprint(true); }} onPointerUp={() => onSprint(false)} onPointerCancel={() => onSprint(false)} onPointerLeave={() => onSprint(false)} className="pointer-events-auto grid h-12 w-12 touch-none place-items-center rounded-full border border-amber/55 bg-black/70 text-amber backdrop-blur-sm active:bg-amber/20" aria-label="Correr"><span className="text-lg">»</span><span className="font-hud text-[7px]">CORRER</span></button>}
            {isTouch && <button type="button" onPointerDown={(e) => { e.preventDefault(); onAttack(); }} className="pointer-events-auto grid h-12 w-12 touch-none place-items-center rounded-full border border-danger/55 bg-black/70 text-danger backdrop-blur-sm active:bg-danger/20" aria-label="Bater e quebrar"><span className="text-lg">✊</span><span className="font-hud text-[7px]">BATER</span></button>}
            <button
              type="button"
              onClick={onEat}
              disabled={!canEat}
              className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-mint/35 bg-black/70 px-3 py-1.5 font-hud text-[10px] tracking-wide text-mint/90 backdrop-blur-sm transition disabled:opacity-30"
            >
              🥫 RAÇÃO <span className="rounded bg-mint/20 px-1 text-[9px]">{hud.inv.food}</span>
            </button>
            <button
              type="button"
              onClick={onCamp}
              disabled={!nearCamp}
              className={`pointer-events-auto grid h-9 w-9 place-items-center rounded-full border backdrop-blur-sm transition ${
                nearCamp
                  ? "border-amber/60 bg-amber/15 text-amber"
                  : "border-white/12 bg-black/60 text-white/30"
              }`}
              aria-label="Acampamento"
            >
              🏕
            </button>
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onAction();
            }}
            disabled={!!hud.action || hud.campOpen}
            className="pointer-events-auto grid h-[74px] w-[74px] touch-none place-items-center rounded-full border-2 border-mint/70 bg-gradient-to-br from-mint to-[#2fae76] text-[#04140c] shadow-[0_6px_0_#1d6b4a,0_0_30px_rgba(124,255,178,0.35)] transition active:translate-y-[3px] active:shadow-[0_3px_0_#1d6b4a] disabled:opacity-40"
          >
            <span className="text-2xl leading-none font-bold">A</span>
            <span className="font-hud text-[8px] tracking-[0.16em]">AÇÃO</span>
          </button>
        </div>
      </div>

      {hud.campOpen && <CampModal hud={hud} onAction={onCampAction} onClose={onCloseCamp} />}
    </div>
  );
}
