import React, { useRef, useState, useCallback } from 'react';

interface TouchJoystickProps {
  onMove: (x: number, z: number) => void;
  disabled?: boolean;
}

export const TouchJoystick: React.FC<TouchJoystickProps> = ({ onMove, disabled = false }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [isActive, setIsActive] = useState(false);

  const MAX_RADIUS = 42;
  const DEADZONE = 0.12;

  const updateFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const base = baseRef.current;
      if (!base) return;
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(MAX_RADIUS, dist);
      const angle = Math.atan2(dy, dx);

      const norm = clampedDist / MAX_RADIUS;
      const visualX = Math.cos(angle) * clampedDist;
      const visualY = Math.sin(angle) * clampedDist;
      setKnobPos({ x: visualX, y: visualY });

      if (norm < DEADZONE) {
        onMove(0, 0);
      } else {
        const rescaled = (norm - DEADZONE) / (1 - DEADZONE);
        onMove(Math.cos(angle) * rescaled, Math.sin(angle) * rescaled);
      }
    },
    [onMove]
  );

  const resetStick = useCallback(() => {
    activePointerId.current = null;
    setIsActive(false);
    setKnobPos({ x: 0, y: 0 });
    onMove(0, 0);
  }, [onMove]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture fails
    }
    setIsActive(true);
    updateFromEvent(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromEvent(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    resetStick();
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={resetStick}
      className={`relative w-[116px] h-[116px] sm:w-[126px] sm:h-[126px] rounded-full touch-none select-none transition-all duration-150 ${
        disabled ? 'opacity-40 pointer-events-none' : 'opacity-100'
      } ${
        isActive
          ? 'bg-[#0e1d10]/90 border-2 border-[#8fd66f]/70 shadow-[0_0_24px_rgba(143,214,111,0.28)]'
          : 'bg-[#0c160e]/80 border border-[#c8f0be]/25 shadow-xl'
      }`}
      aria-label="Joystick de movimento"
    >
      {/* Subtle directional crosshairs */}
      <div className="absolute inset-3 rounded-full border border-dashed border-[#c8f0be]/12 pointer-events-none" />
      <div className="absolute top-2 left-1/2 -translate-x-1/2 text-[9px] text-[#a9bda5]/50 font-bold pointer-events-none">
        ▲
      </div>
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[9px] text-[#a9bda5]/50 font-bold pointer-events-none">
        ▼
      </div>
      <div className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-[#a9bda5]/50 font-bold pointer-events-none">
        ◀
      </div>
      <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-[#a9bda5]/50 font-bold pointer-events-none">
        ▶
      </div>

      {/* Movable Knob */}
      <div
        style={{
          transform: `translate(calc(-50% + ${knobPos.x}px), calc(-50% + ${knobPos.y}px)) scale(${
            isActive ? 1.08 : 1
          })`,
        }}
        className={`absolute left-1/2 top-1/2 w-[46px] h-[46px] rounded-full pointer-events-none transition-shadow ${
          isActive
            ? 'bg-gradient-to-br from-[#a3e683] to-[#68b552] border-2 border-white/80 shadow-[0_0_16px_rgba(143,214,111,0.65)]'
            : 'bg-[#8fd66f]/55 border border-[#8fd66f] shadow-inner'
        }`}
      />
    </div>
  );
};
