"use client";

import { useRef, useState } from "react";

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
  size?: number;
}

export function VirtualJoystick({ onChange, size = 96 }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const maxDist = size * 0.34;

  const updateFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }

    const nx = dx / maxDist;
    const ny = dy / maxDist;
    const mag = Math.hypot(nx, ny);
    // Tiny dead-zone avoids accidental drift
    if (mag < 0.08) {
      onChange(0, 0);
    } else {
      onChange(nx, ny);
    }
    setKnob({ x: dx, y: dy, active: true });
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      className={`joystick-base ${knob.active ? "active" : ""}`}
      style={{ width: size, height: size }}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        updateFromEvent(e);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromEvent(e);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        reset();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
      aria-label="Movement joystick"
    >
      <div className="joystick-ring" aria-hidden="true" />
      <div
        className="joystick-knob"
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  );
}
