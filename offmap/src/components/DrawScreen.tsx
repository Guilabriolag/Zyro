import { RES_META, type Biome, type GatherKey, type Weather } from "../game/data";

interface Props {
  biome: Biome;
  weather: Weather;
  onReroll: () => void;
  onArrive: () => void;
}

const topResources = (biome: Biome): GatherKey[] =>
  (Object.entries(biome.spawns) as [GatherKey, number][])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k);

export default function DrawScreen({ biome, weather, onReroll, onArrive }: Props) {
  const resources = topResources(biome);
  return (
    <div className="relative grid h-dvh w-full place-items-center overflow-y-auto bg-void px-4 py-8 no-scrollbar">
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-30"
        style={{ backgroundImage: "url('/images/city-hero.jpg')" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(5,7,12,0.35),#05070c_75%)]" />
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-30" />
      <div className="scanlines pointer-events-none absolute inset-0" />

      <div className="animate-rise relative w-full max-w-lg">
        <p className="text-center font-hud text-[10px] tracking-[0.34em] text-ice/70">VARREDURA CONCLUÍDA</p>
        <h1 className="mt-2 text-center text-2xl font-bold tracking-[0.14em] text-white sm:text-3xl">
          TERRITÓRIO SORTEADO
        </h1>

        <div className="panel relative mt-5 overflow-hidden rounded-2xl">
          <div
            className="pointer-events-none absolute -top-20 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full opacity-30 blur-3xl"
            style={{ background: biome.accent }}
          />
          <div className="relative border-b border-white/10 px-5 py-4">
            <div className="flex items-center justify-between">
              <span
                className="rounded border px-2 py-0.5 font-hud text-[9px] tracking-[0.2em]"
                style={{ color: biome.accent, borderColor: `${biome.accent}55`, background: `${biome.accent}12` }}
              >
                {biome.code}
              </span>
              <span className="font-hud text-[9px] tracking-[0.16em] text-white/40">
                {weather === "rain" ? "🌧 CHUVA ÁCIDA" : "☀️ CÉU LIMPO"}
              </span>
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-wide" style={{ color: biome.accent }}>
              {biome.name}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/60">{biome.desc}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {biome.tags.map((t) => (
                <span key={t} className="rounded-full border border-white/12 bg-white/[0.03] px-2 py-0.5 font-hud text-[9px] tracking-wide text-white/55">
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px bg-white/[0.06]">
            <div className="bg-[#080e14] px-4 py-3">
              <p className="font-hud text-[9px] tracking-[0.18em] text-white/35">RECURSOS EM ABUNDÂNCIA</p>
              <ul className="mt-1.5 space-y-1">
                {resources.map((r) => (
                  <li key={r} className="flex items-center gap-2 text-[11.5px] text-white/70">
                    <span>{RES_META[r].icon}</span>
                    <span>{RES_META[r].name}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-[#080e14] px-4 py-3">
              <p className="font-hud text-[9px] tracking-[0.18em] text-white/35">CONDIÇÕES</p>
              <ul className="mt-1.5 space-y-1 text-[11.5px] text-white/70">
                <li className="flex justify-between gap-2">
                  <span>Chuva</span>
                  <span className="font-hud text-white/50">{Math.round(biome.rain * 100)}%</span>
                </li>
                <li className="flex justify-between gap-2">
                  <span>Percepção</span>
                  <span className="font-hud text-white/50">{biome.perPenalty ? "−1" : "normal"}</span>
                </li>
                <li className="flex justify-between gap-2">
                  <span>Extração</span>
                  <span className="font-hud text-danger/80">ao norte</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 bg-black/30 px-5 py-3">
            <p className="font-hud text-[10px] leading-relaxed tracking-wide text-white/45">
              CHEGADA ÀS 16H · A NOITE COMEÇA ÀS 19H · B ESTÁ A CERCA DE 23M
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onReroll}
            className="flex-1 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 text-[12px] font-semibold tracking-wide text-white/65 transition hover:border-white/30 hover:text-white"
          >
            Sortear outro
          </button>
          <button
            type="button"
            onClick={onArrive}
            className="flex-[1.4] rounded-xl bg-gradient-to-r from-mint to-[#4fe3a0] px-4 py-3 text-[12px] font-bold tracking-wide text-[#04140c] shadow-[0_6px_0_#1d6b4a] transition active:translate-y-[3px] active:shadow-[0_3px_0_#1d6b4a]"
          >
            INFILTRAR NO SETOR →
          </button>
        </div>
      </div>
    </div>
  );
}
