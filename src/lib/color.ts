import type { Hue } from "./types";
import { HUE_SWATCH } from "./library";

export function normalizeHexColor(input: string): string | null {
  const raw = input.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(raw)) return null;
  const expanded =
    raw.length === 3
      ? raw
          .split("")
          .map((char) => char + char)
          .join("")
      : raw;
  return `#${expanded.toUpperCase()}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) ?? "#000000";
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ];
}

export function rgbToHsl(r: number, g: number, b: number) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const delta = max - min;
  let hue = 0;
  let saturation = 0;

  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return {
    h: hue,
    s: Math.min(100, Math.max(0, saturation * 100)),
    l: Math.min(100, Math.max(0, lightness * 100)),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const saturation = Math.min(100, Math.max(0, s)) / 100;
  const lightness = Math.min(100, Math.max(0, l)) / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - chroma / 2;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (hue < 60) [red, green, blue] = [chroma, x, 0];
  else if (hue < 120) [red, green, blue] = [x, chroma, 0];
  else if (hue < 180) [red, green, blue] = [0, chroma, x];
  else if (hue < 240) [red, green, blue] = [0, x, chroma];
  else if (hue < 300) [red, green, blue] = [x, 0, chroma];
  else [red, green, blue] = [chroma, 0, x];

  const channel = (value: number) =>
    Math.round((value + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(red)}${channel(green)}${channel(blue)}`.toUpperCase();
}

export function hexToHsl(hex: string) {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHsl(r, g, b);
}

export function hexToHue(hex: string): Hue {
  const { h, s, l } = hexToHsl(hex);
  if (s < 12 || l < 6 || l > 95) return "黑白";
  if (h < 15 || h >= 330) return "红";
  if (h < 45) return "橙";
  if (h < 70) return "黄";
  if (h < 165) return "绿";
  if (h < 195) return "青";
  if (h < 255) return "蓝";
  return "紫";
}

export function paletteForHue(hue: Hue): string[] {
  if (hue === "黑白") {
    return ["#1F2937", "#4B5563", "#9CA3AF", "#D1D5DB", "#F3F4F6"];
  }
  if (hue === "彩色") {
    return ["#264653", "#2A9D8F", "#E9C46A", "#F4A261", "#E76F51"];
  }
  const base = hexToHsl(HUE_SWATCH[hue]);
  const palette = [
    { dh: -16, ds: 0.62, dl: -24 },
    { dh: -7, ds: 0.84, dl: -8 },
    { dh: 0, ds: 1, dl: 2 },
    { dh: 10, ds: 0.78, dl: 15 },
    { dh: 22, ds: 0.56, dl: 28 },
  ];
  return palette.map((item) =>
    hslToHex(
      base.h + item.dh,
      Math.min(96, Math.max(18, base.s * item.ds)),
      Math.min(92, Math.max(10, base.l + item.dl)),
    ),
  );
}
