import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { hexToHsl, hslToHex } from "@/lib/color";

interface ColorWheelProps {
  value: string;
  onChange: (hex: string) => void;
}

export function ColorWheel({ value, onChange }: ColorWheelProps) {
  const wheelRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const { h, s } = hexToHsl(value);
  const angle = (h * Math.PI) / 180;
  const radius = (Math.min(100, Math.max(0, s)) / 100) * 42;
  const left = 50 + radius * Math.cos(angle - Math.PI / 2);
  const top = 50 + radius * Math.sin(angle - Math.PI / 2);

  const pick = (event: ReactPointerEvent<HTMLDivElement>) => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    const rect = wheel.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    const distance = Math.min(1, Math.hypot(dx, dy) / (rect.width / 2));
    let hue = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (hue < 0) hue += 360;
    const lightness = 50 + (1 - distance) * 50;
    onChange(hslToHex(hue, distance * 100, lightness));
  };

  return (
    <div
      ref={wheelRef}
      className="color-wheel"
      role="slider"
      tabIndex={0}
      aria-label="色轮选择颜色"
      aria-valuetext={value}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        draggingRef.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={(event) => {
        if (!draggingRef.current) return;
        pick(event);
      }}
      onPointerUp={(event) => {
        draggingRef.current = false;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      <span
        className="color-wheel-dot"
        style={{ left: `${left}%`, top: `${top}%`, background: value }}
      />
    </div>
  );
}
