import React, { useState } from 'react';
import { Map, Minimize2 } from 'lucide-react';

export interface MinimapSnapshot {
  meX: number;
  meZ: number;
  meYaw: number;
  seekerX: number;
  seekerZ: number;
  seekerAngle: number;
  isPlayerSeeker: boolean;
  phase: string;
  spots: {
    x: number;
    z: number;
    done: boolean;
    hot: boolean;
    wob: boolean;
    isMySpot: boolean;
  }[];
  dogs: { x: number; z: number }[];
  ball: { x: number; z: number };
  pings: { x: number; z: number; color: string; radius: number }[];
  jailedCount: number;
}

interface MinimapRadarProps {
  snapshot: MinimapSnapshot;
  thermalStatus: { label: string; color: string; emoji: string };
  showThermal: boolean;
}

export const MinimapRadar: React.FC<MinimapRadarProps> = ({
  snapshot,
  thermalStatus,
  showThermal,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  // World spans roughly -58 to +58 -> map to 0..124 svg viewBox
  const toMap = (val: number) => 62 + val * 0.95;

  // Build SVG arc path for Seeker's vision cone (11m radius)
  const coneR = 11 * 0.95;
  const coneSpread = 0.85;
  const skX = toMap(snapshot.seekerX);
  const skY = toMap(snapshot.seekerZ);
  const a1 = snapshot.seekerAngle - coneSpread;
  const a2 = snapshot.seekerAngle + coneSpread;
  const conePath = `M ${skX} ${skY} L ${skX + Math.sin(a1) * coneR} ${
    skY + Math.cos(a1) * coneR
  } A ${coneR} ${coneR} 0 0 0 ${skX + Math.sin(a2) * coneR} ${
    skY + Math.cos(a2) * coneR
  } Z`;

  return (
    <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
      {collapsed ? (
        <button
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0b150c]/90 border border-[#c8f0be]/30 text-xs font-bold text-[#f0f7ea] shadow-lg active:scale-95 transition"
          title="Abrir minimapa"
        >
          <Map className="w-3.5 h-3.5 text-[#8fd66f]" />
          <span>Mapa</span>
        </button>
      ) : (
        <div
          onClick={() => setCollapsed(true)}
          className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-2xl bg-[#0b150c]/90 border border-[#c8f0be]/30 shadow-xl overflow-hidden backdrop-blur-md cursor-pointer group"
          title="Toque para recolher o minimapa"
        >
          <svg viewBox="0 0 124 124" className="w-full h-full">
            {/* Background grass */}
            <rect width="124" height="124" fill="#132415" />

            {/* Cross streets */}
            <rect x="57" y="0" width="10" height="124" fill="#2c3338" />
            <rect x="0" y="57" width="124" height="10" fill="#2c3338" />

            {/* Central Square Plaza */}
            <circle cx="62" cy="62" r="12" fill="#5e5847" opacity="0.6" />
            {/* Yellow Pique Ring */}
            <circle
              cx="62"
              cy="62"
              r="5"
              fill="none"
              stroke="#ffd54f"
              strokeWidth="1.8"
            />

            {/* Seeker Vision Cone on Radar */}
            {snapshot.phase === 'search' && (
              <path d={conePath} fill="#ffe08a" opacity="0.22" />
            )}

            {/* Sound Pings */}
            {snapshot.pings.map((p, idx) => (
              <circle
                key={idx}
                cx={toMap(p.x)}
                cy={toMap(p.z)}
                r={Math.max(2, p.radius * 0.85)}
                fill="none"
                stroke={p.color}
                strokeWidth="1.5"
                opacity="0.85"
              />
            ))}

            {/* Hiding Spots */}
            {snapshot.spots.map((s, idx) => {
              const cx = toMap(s.x);
              const cy = toMap(s.z);
              let fill = '#5f7d58';
              let r = 1.6;
              if (s.isMySpot) {
                fill = '#8fd66f';
                r = 2.8;
              } else if (s.wob || s.hot) {
                fill = '#f0b958';
                r = 2.8;
              } else if (s.done) {
                fill = '#555c63';
                r = 1.25;
              }
              return <circle key={idx} cx={cx} cy={cy} r={r} fill={fill} />;
            })}

            {/* Dogs */}
            {snapshot.dogs.map((d, idx) => (
              <circle
                key={`dog-${idx}`}
                cx={toMap(d.x)}
                cy={toMap(d.z)}
                r="2.1"
                fill="#d28b4c"
              />
            ))}

            {/* Soccer ball */}
            <circle
              cx={toMap(snapshot.ball.x)}
              cy={toMap(snapshot.ball.z)}
              r="1.9"
              fill="#ffffff"
            />

            {/* Seeker Marker */}
            {!snapshot.isPlayerSeeker && snapshot.phase !== 'idle' && (
              <g transform={`translate(${skX}, ${skY})`}>
                <circle r="3.2" fill="#ff7a6b" stroke="#0a1a08" strokeWidth="1" />
              </g>
            )}

            {/* Player Marker + Facing Indicator */}
            <g
              transform={`translate(${toMap(snapshot.meX)}, ${toMap(
                snapshot.meZ
              )})`}
            >
              <line
                x1="0"
                y1="0"
                x2={Math.sin(snapshot.meYaw) * 6.5}
                y2={Math.cos(snapshot.meYaw) * 6.5}
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle
                r="3.2"
                fill={snapshot.isPlayerSeeker ? '#f0b958' : '#8fd66f'}
                stroke="#ffffff"
                strokeWidth="1.1"
              />
            </g>
          </svg>

          {/* Collapse icon */}
          <div className="absolute top-1 right-1 p-0.5 rounded bg-black/50 text-[#a9bda5] opacity-70 group-hover:opacity-100">
            <Minimize2 className="w-2.5 h-2.5" />
          </div>

          {/* Corner badge */}
          <div className="absolute bottom-0.5 left-1.5 right-1.5 flex items-center justify-between text-[8px] sm:text-[9px] font-bold text-[#a9bda5] pointer-events-none">
            <span>PRAÇA</span>
            <span className="text-[#ffd54f]">PIQUE {snapshot.jailedCount}/3</span>
          </div>
        </div>
      )}

      {/* Hot/Cold Thermal Indicator */}
      {showThermal && snapshot.phase === 'search' && (
        <div
          className="px-2.5 py-1 rounded-full bg-[#0c160e]/92 border border-[#c8f0be]/25 text-[10px] sm:text-[11px] font-bold flex items-center gap-1 shadow-md whitespace-nowrap"
          style={{ color: thermalStatus.color }}
        >
          <span>{thermalStatus.emoji}</span>
          <span>{thermalStatus.label}</span>
        </div>
      )}
    </div>
  );
};
