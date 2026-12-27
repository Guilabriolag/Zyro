import type { EndResult } from "../game/data";

export default function EndScreen({ result, onReplay }: { result: EndResult; onReplay: () => void }) {
  const win = result.win;
  const accent = win ? "#7cffb2" : "#ff5470";
  const hh = Math.floor(result.stats.hour);
  const mm = Math.floor((result.stats.hour - hh) * 60);
  const stats = [
    { label: "DIAS NO SETOR", value: String(result.stats.day) },
    { label: "HORA FINAL", value: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}` },
    { label: "RASTROS LIDOS", value: `${result.stats.clues}/3` },
    { label: "ABRIGO", value: `${result.stats.shelter}/3` },
    { label: "CONFIANÇA", value: `${result.stats.trust}%` },
    { label: "EVOLUÇÃO", value: `${result.stats.evoTotal}/${result.stats.evoMax}` },
  ];

  return (
    <div className="relative grid h-dvh w-full place-items-center overflow-y-auto bg-void px-4 py-8 no-scrollbar">
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
        style={{ backgroundImage: "url('/images/city-hero.jpg')" }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 30%, ${accent}22, transparent 55%), linear-gradient(to bottom, rgba(5,7,12,0.6), #05070c 80%)`,
        }}
      />
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-25" />
      <div className="scanlines pointer-events-none absolute inset-0" />

      <div className="animate-rise relative w-full max-w-md">
        <div className="panel relative overflow-hidden rounded-2xl p-5 text-center">
          <div
            className="pointer-events-none absolute -top-24 left-1/2 h-52 w-64 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
            style={{ background: accent }}
          />
          <p className="font-hud text-[9.5px] tracking-[0.3em]" style={{ color: accent }}>
            {win ? "TRANSMISSÃO RECEBIDA" : "TRANSMISSÃO PERDIDA"}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-wide text-white">{result.title}</h1>
          <p className="mx-auto mt-2 max-w-xs text-[12.5px] leading-relaxed text-white/60">{result.message}</p>

          <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/[0.06]">
            {stats.map((s) => (
              <div key={s.label} className="bg-[#080e14] px-3 py-2.5 text-left">
                <p className="font-hud text-[8px] tracking-[0.16em] text-white/35">{s.label}</p>
                <p className="font-hud text-base font-bold" style={{ color: accent }}>
                  {s.value}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-2 font-hud text-[9.5px] tracking-wide text-magenta/80">
            ◈ {result.stats.ep} NÚCLEOS DE DADOS COLETADOS
          </p>

          <button
            type="button"
            onClick={onReplay}
            className="mt-4 w-full rounded-xl bg-gradient-to-r from-mint to-[#4fe3a0] px-5 py-3 text-[13px] font-bold tracking-wide text-[#04140c] shadow-[0_6px_0_#1d6b4a] transition active:translate-y-[3px] active:shadow-[0_3px_0_#1d6b4a]"
          >
            JOGAR DE NOVO
          </button>
          <p className="mt-2 font-hud text-[9px] tracking-[0.16em] text-white/30">
            NOVO SORTEIO DE TERRITÓRIO · NOVOS ATRIBUTOS
          </p>
        </div>
      </div>
    </div>
  );
}
