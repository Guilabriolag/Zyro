import { useState } from "react";
import {
  ATTR_MAX,
  ATTR_META,
  ATTR_MIN,
  POINTS_PER_SURVIVOR,
  PRESET_A,
  PRESET_B,
  RES_META,
  type Attrs,
  type MaterialKey,
} from "../game/data";

interface Props {
  onDraw: (a: Attrs, b: Attrs) => void;
}

const sum = (v: Attrs) => Object.values(v).reduce((acc, n) => acc + n, 0);

function SurvivorGlyph({ accent }: { accent: string }) {
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden>
      <path
        d="M24 5c8.5 0 14 5.6 14 13.4v6.2c0 8.6-5.8 14.4-14 18.4-8.2-4-14-9.8-14-18.4v-6.2C10 10.6 15.5 5 24 5Z"
        fill="rgba(5,10,14,.85)"
        stroke={accent}
        strokeWidth="1.6"
      />
      <path d="M15 21.5h18v5.2c0 1.3-1 2.3-2.3 2.3H17.3c-1.3 0-2.3-1-2.3-2.3v-5.2Z" fill={accent} opacity="0.9" />
      <path d="M20 34.5h8" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 8v6" stroke={accent} strokeWidth="1.2" opacity="0.6" />
    </svg>
  );
}

function AttrRow({
  attr,
  value,
  onChange,
  accent,
}: {
  attr: (typeof ATTR_META)[number];
  value: number;
  onChange: (next: number) => void;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-2 py-[5px]">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[13px] font-semibold tracking-wide text-white/90">{attr.name}</span>
          <span className="font-hud text-[9px] tracking-widest text-white/35">{attr.short}</span>
        </div>
        <p className="truncate text-[10.5px] text-white/40">{attr.desc}</p>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`Diminuir ${attr.name}`}
          onClick={() => onChange(Math.max(ATTR_MIN, value - 1))}
          disabled={value <= ATTR_MIN}
          className="grid h-7 w-7 place-items-center rounded-md border border-white/12 bg-white/[0.03] text-sm text-white/70 transition hover:border-white/30 hover:text-white disabled:opacity-25"
        >
          −
        </button>
        <div className="flex w-11 flex-col items-center">
          <span className="font-hud text-lg leading-none font-bold" style={{ color: accent }}>
            {value}
          </span>
          <div className="mt-1 flex gap-[3px]">
            {Array.from({ length: ATTR_MAX }).map((_, i) => (
              <span
                key={i}
                className="h-[3px] w-[3px] rounded-full"
                style={{ background: i < value ? accent : "rgba(255,255,255,.14)" }}
              />
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-label={`Aumentar ${attr.name}`}
          onClick={() => onChange(Math.min(ATTR_MAX, value + 1))}
          disabled={value >= ATTR_MAX}
          className="grid h-7 w-7 place-items-center rounded-md border border-white/12 bg-white/[0.03] text-sm text-white/70 transition hover:border-white/30 hover:text-white disabled:opacity-25"
        >
          +
        </button>
      </div>
    </div>
  );
}

function SurvivorCard({
  title,
  badge,
  accent,
  attrs,
  onChange,
}: {
  title: string;
  badge: string;
  accent: string;
  attrs: Attrs;
  onChange: (next: Attrs) => void;
}) {
  const used = sum(attrs);
  const left = POINTS_PER_SURVIVOR - used;
  const ready = left === 0;
  return (
    <div className="panel relative overflow-hidden rounded-2xl p-4 sm:p-5">
      <div
        className="pointer-events-none absolute -top-24 -right-16 h-52 w-52 rounded-full opacity-20 blur-3xl"
        style={{ background: accent }}
      />
      <div className="relative flex items-center gap-3">
        <div className="rounded-xl border border-white/10 bg-black/40 p-1">
          <SurvivorGlyph accent={accent} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold tracking-wide text-white">{title}</h3>
            <span
              className="rounded border px-1.5 py-[1px] font-hud text-[8.5px] tracking-[0.16em] uppercase"
              style={{ color: accent, borderColor: `${accent}55`, background: `${accent}14` }}
            >
              {badge}
            </span>
          </div>
          <p className="font-hud text-[10px] tracking-wider text-white/40">
            {ready ? "PERFIL SINCRONIZADO" : `${left} PONTO${left === 1 ? "" : "S"} LIVRE${left === 1 ? "" : "S"}`}
          </p>
        </div>
        <div
          className="grid h-9 w-9 place-items-center rounded-full border font-hud text-xs font-bold"
          style={{
            borderColor: ready ? accent : "rgba(255,255,255,.15)",
            color: ready ? accent : "rgba(255,255,255,.4)",
            background: ready ? `${accent}18` : "transparent",
          }}
        >
          {used}/{POINTS_PER_SURVIVOR}
        </div>
      </div>

      <div className="relative mt-3 divide-y divide-white/[0.06] border-t border-white/[0.06] pt-1">
        {ATTR_META.map((attr) => (
          <AttrRow
            key={attr.key}
            attr={attr}
            value={attrs[attr.key]}
            accent={accent}
            onChange={(next) => {
              const delta = next - attrs[attr.key];
              if (delta > 0 && (left <= 0 || attrs[attr.key] >= ATTR_MAX)) return;
              onChange({ ...attrs, [attr.key]: next });
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function StartScreen({ onDraw }: Props) {
  const [a, setA] = useState<Attrs>({ ...PRESET_A });
  const [b, setB] = useState<Attrs>({ ...PRESET_B });
  const ready = sum(a) === POINTS_PER_SURVIVOR && sum(b) === POINTS_PER_SURVIVOR;

  return (
    <div className="relative h-dvh w-full overflow-y-auto overflow-x-hidden bg-void no-scrollbar">
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-45"
        style={{ backgroundImage: "url('/images/city-hero.jpg')" }}
      />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(90,210,255,0.18),transparent_55%),linear-gradient(to_bottom,rgba(5,7,12,0.55),rgba(5,7,12,0.92)_55%,#05070c)]" />
      <div className="pointer-events-none fixed inset-0 grid-bg opacity-40" />
      <div className="scanlines pointer-events-none fixed inset-0" />

      <div className="relative mx-auto w-full max-w-6xl px-4 pt-5 pb-10 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="relative grid h-9 w-9 place-items-center rounded-lg border border-mint/40 bg-mint/10">
              <span className="absolute inset-0 animate-pulse-ring rounded-lg" />
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-mint" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" />
                <path d="M12 22V12M3 7l9 5 9-5" />
              </svg>
            </span>
            <div>
              <p className="font-hud text-[10px] tracking-[0.28em] text-mint/80">SETOR ZERO</p>
              <p className="font-hud text-[9px] tracking-[0.18em] text-white/35">PROTOCOLO DE SOBREVIVÊNCIA</p>
            </div>
          </div>
          <div className="flex items-center gap-2 font-hud text-[9px] tracking-[0.18em]">
            <span className="rounded border border-danger/40 bg-danger/10 px-2 py-1 text-danger">SINAL INSTÁVEL</span>
            <span className="rounded border border-white/12 bg-white/[0.03] px-2 py-1 text-white/50">v0.4</span>
          </div>
        </header>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-end">
          <div className="animate-rise">
            <p className="font-hud text-[10px] tracking-[0.34em] text-ice/80">OPERAÇÃO // EXTRAÇÃO NEGADA</p>
            <h1 className="mt-2 text-[clamp(2.1rem,6.4vw,4.2rem)] leading-[0.92] font-bold tracking-tight">
              <span className="block text-white">FORA DO</span>
              <span className="glow-mint block bg-gradient-to-r from-mint via-ice to-mint bg-clip-text text-transparent">
                MAPA
              </span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/60">
              A cidade foi evacuada há 41 anos. Você e <span className="text-amber">B</span> acordaram no setor
              errado, com sinal fraco e poucas horas de luz. Reúnam recursos, montem abrigo e leiam o terreno antes
              que a noite feche o mapa.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 font-hud text-[9.5px] tracking-[0.14em] text-white/55">
              {["2 SOBREVIVENTES", "1 RELÓGIO", "0 RESGATE GARANTIDO"].map((t) => (
                <span key={t} className="rounded-full border border-white/12 bg-black/40 px-2.5 py-1">
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="panel relative overflow-hidden rounded-2xl p-4">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-mint/60 to-transparent" />
            <p className="font-hud text-[9.5px] tracking-[0.24em] text-mint/80">BRIEFING DE CAMPO</p>
            <ol className="mt-3 space-y-2.5">
              {[
                ["01", "Colete sucata, cabos e painéis espalhados pelo setor."],
                ["02", "Monte o abrigo em 3 etapas e ative o gerador de campo."],
                ["03", "Investigue rastros de sinal ao norte e alcance a extração."],
              ].map(([n, text]) => (
                <li key={n} className="flex gap-3">
                  <span className="font-hud text-[10px] text-mint/60">{n}</span>
                  <span className="text-[12px] leading-snug text-white/65">{text}</span>
                </li>
              ))}
            </ol>
            <div className="mt-3 rounded-lg border border-amber/25 bg-amber/[0.06] px-3 py-2">
              <p className="font-hud text-[9px] tracking-[0.16em] text-amber/90">AVISO</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-white/55">
                A noite cai às 19h. Temperatura, energia e sinal neural caem rápido sem abrigo e sem calor.
              </p>
            </div>
            <div className="mt-2 rounded-lg border border-magenta/25 bg-magenta/[0.06] px-3 py-2">
              <p className="font-hud text-[9px] tracking-[0.16em] text-magenta/90">EVOLUÇÃO</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-white/55">
                ◈ Núcleos de dados desbloqueiam melhorias permanentes nos sobreviventes e no acampamento.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-7 flex items-center gap-3">
          <span className="font-hud text-[10px] tracking-[0.24em] text-white/45">DISTRIBUIR ATRIBUTOS</span>
          <span className="h-px flex-1 bg-gradient-to-r from-white/15 to-transparent" />
          <span className="font-hud text-[9px] tracking-[0.14em] text-white/30">12 PONTOS POR CORPO</span>
        </div>

        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <SurvivorCard
            title="Sobrevivente A"
            badge="você controla"
            accent="#7cffb2"
            attrs={a}
            onChange={setA}
          />
          <SurvivorCard
            title="Sobrevivente B"
            badge="parceira"
            accent="#ffb347"
            attrs={b}
            onChange={setB}
          />
        </div>

        <div className="panel mt-4 rounded-xl px-4 py-3">
          <p className="font-hud text-[9px] tracking-[0.22em] text-white/40">RECURSOS DO SETOR</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(Object.keys(RES_META) as MaterialKey[]).map((k) => (
              <span
                key={k}
                className="flex items-center gap-1 rounded-full border border-white/10 bg-black/30 px-2 py-1 font-hud text-[9.5px] text-white/60"
              >
                <span className="text-[11px]">{RES_META[k].icon}</span>
                {RES_META[k].name}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="order-2 flex flex-wrap gap-x-4 gap-y-1 font-hud text-[9.5px] tracking-[0.1em] text-white/40 sm:order-1">
            <span><b className="text-white/70">WASD</b> mover</span>
            <span><b className="text-white/70">ARRASTE</b> câmera</span>
            <span><b className="text-white/70">E</b> ação</span>
            <span><b className="text-white/70">F</b> ração</span>
            <span><b className="text-white/70">C</b> acampamento</span>
          </div>
          <button
            type="button"
            disabled={!ready}
            onClick={() => onDraw(a, b)}
            className="group order-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-mint to-[#4fe3a0] px-7 py-3.5 text-sm font-bold tracking-wide text-[#04140c] shadow-[0_8px_0_#1d6b4a,0_18px_40px_-16px_rgba(124,255,178,0.7)] transition active:translate-y-[3px] active:shadow-[0_5px_0_#1d6b4a] disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none sm:order-2"
          >
            SORTEAR TERRITÓRIO
            <span className="transition group-hover:translate-x-1">→</span>
          </button>
        </div>
        {!ready && (
          <p className="mt-2 text-right font-hud text-[10px] tracking-wide text-amber/80">
            Distribua todos os pontos dos dois sobreviventes para continuar.
          </p>
        )}
      </div>
    </div>
  );
}
