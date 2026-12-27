import { useEffect, useRef, useState } from "react";
import StartScreen from "./components/StartScreen";
import DrawScreen from "./components/DrawScreen";
import Hud from "./components/Hud";
import EndScreen from "./components/EndScreen";
import { CityGame } from "./game/engine";
import {
  BIOMES,
  type Attrs,
  type Biome,
  type EndResult,
  type HudSnapshot,
  type Weather,
} from "./game/data";

type Phase = "start" | "draw" | "game" | "end";

function rollBiome() {
  return BIOMES[Math.floor(Math.random() * BIOMES.length)];
}

function rollWeather(biome: Biome): Weather {
  return Math.random() < biome.rain ? "rain" : "clear";
}

export default function App() {
  const [phase, setPhase] = useState<Phase>("start");
  const [attrs, setAttrs] = useState<{ a: Attrs; b: Attrs } | null>(null);
  const [biome, setBiome] = useState<Biome>(BIOMES[0]);
  const [weather, setWeather] = useState<Weather>("clear");
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [end, setEnd] = useState<EndResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<CityGame | null>(null);
  const isTouch = useRef(
    typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
  );

  useEffect(() => {
    if (phase !== "game" || !attrs) return;
    const el = mountRef.current;
    if (!el) return;
    let game: CityGame | null = null;
    try {
      game = new CityGame(
        el,
        { attrsA: attrs.a, attrsB: attrs.b, biome, weather },
        (snapshot) => setHud(snapshot),
        (result) => {
          setEnd(result);
          setPhase("end");
        }
      );
      gameRef.current = game;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao iniciar o renderizador 3D.");
    }
    return () => {
      game?.dispose();
      gameRef.current = null;
    };
  }, [phase, attrs, biome, weather]);

  const handleDraw = (a: Attrs, b: Attrs) => {
    const nextBiome = rollBiome();
    setAttrs({ a, b });
    setBiome(nextBiome);
    setWeather(rollWeather(nextBiome));
    setPhase("draw");
  };

  const reroll = () => {
    const nextBiome = rollBiome();
    setBiome(nextBiome);
    setWeather(rollWeather(nextBiome));
  };

  const replay = () => {
    setHud(null);
    setEnd(null);
    setAttrs(null);
    setError(null);
    setPhase("start");
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-void text-white">
      {phase === "start" && <StartScreen onDraw={handleDraw} />}

      {phase === "draw" && (
        <DrawScreen biome={biome} weather={weather} onReroll={reroll} onArrive={() => setPhase("game")} />
      )}

      {phase === "game" && (
        <div className="absolute inset-0">
          <div ref={mountRef} className="absolute inset-0 touch-none" />
          {!hud && (
            <div className="absolute inset-0 z-20 grid place-items-center bg-void">
              <div className="text-center">
                <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-mint/20 border-t-mint" />
                <p className="mt-3 font-hud text-[10px] tracking-[0.24em] text-mint/70">SINCRONIZANDO SETOR…</p>
              </div>
            </div>
          )}
          {hud && (
            <Hud
              hud={hud}
              isTouch={isTouch.current}
              onStick={(x, y) => gameRef.current?.setStick(x, y)}
              onSprint={(active) => gameRef.current?.setSprint(active)}
              onAttack={() => gameRef.current?.attack()}
              onAction={() => gameRef.current?.act()}
              onEat={() => gameRef.current?.eat()}
              onCamp={() => gameRef.current?.openCamp()}
              onCampAction={(id) => gameRef.current?.campAction(id)}
              onCloseCamp={() => gameRef.current?.closeCamp()}
            />
          )}
        </div>
      )}

      {phase === "end" && end && <EndScreen result={end} onReplay={replay} />}

      {error && (
        <div className="absolute inset-0 z-50 grid place-items-center bg-void/95 px-6">
          <div className="panel max-w-sm rounded-2xl p-5 text-center">
            <p className="font-hud text-[10px] tracking-[0.24em] text-danger">FALHA DE RENDERIZAÇÃO</p>
            <p className="mt-2 text-sm text-white/70">
              Não foi possível iniciar o setor 3D. Verifique se o WebGL está habilitado no navegador.
            </p>
            <p className="mt-2 font-hud text-[10px] break-words text-white/35">{error}</p>
            <button
              type="button"
              onClick={replay}
              className="mt-4 w-full rounded-lg border border-mint/40 bg-mint/10 py-2.5 text-[12px] font-semibold text-mint"
            >
              Voltar ao início
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
