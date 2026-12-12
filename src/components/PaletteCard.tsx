// From Uiverse.io by arshshaikh06 - https://uiverse.io/arshshaikh06/hard-cobra-69
// MIT License, Copyright (c) https://codepen.io/arsh-shaikh/pen/ZELZwW?editors=1100, arshshaikh06 (Arsh Shaikh)
import { useState } from "react";
import type { Asset } from "@/lib/types";
import { paletteForHue } from "@/lib/color";
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
} from "./ContextMenu";

interface PaletteCardProps {
  asset: Asset;
  onFilterColor: (hex: string) => void;
  onInfo: (text: string) => void;
}

export function PaletteCard({ asset, onFilterColor, onInfo }: PaletteCardProps) {
  const colors = paletteForHue(asset.hue);
  const primary = colors[2] ?? colors[0];
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);

  const copy = async (text: string, message: string) => {
    try {
      if (!navigator.clipboard) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(text);
      onInfo(message);
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.focus();
        area.select();
        const copied = document.execCommand("copy");
        area.remove();
        onInfo(copied ? message : "复制失败，请检查浏览器权限");
      } catch {
        onInfo("复制失败，请检查浏览器权限");
      }
    }
  };

  return (
    <>
      <div className="asset-palette" aria-label={`${asset.hue}色系色板`}>
        <div className="asset-palette-colors">
          {colors.map((hex) => (
            <button
              key={hex}
              type="button"
              className="asset-palette-color"
              style={{ background: hex }}
              title={`点击按 ${hex} 筛选 · 右键复制 HEX`}
              aria-label={`按颜色 ${hex} 筛选，右键复制 HEX`}
              onClick={() => onFilterColor(hex)}
              onContextMenu={(event) => {
                event.preventDefault();
                void copy(hex, `已复制 ${hex}`);
              }}
            >
              <span>{hex.replace("#", "")}</span>
            </button>
          ))}
        </div>
        <div className="asset-palette-stats">
          <span>{asset.hue}色系 · 5 个色值</span>
          <button
            type="button"
            className="asset-palette-menu"
            aria-label="色板操作"
            aria-haspopup="menu"
            aria-expanded={Boolean(menu)}
            title="色板操作"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              setMenu({ x: rect.left, y: rect.bottom + 4 });
            }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M4 7.5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5S5.5 9.83 5.5 9 4.83 7.5 4 7.5zm10 0c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5 1.5-.67 1.5-1.5-.67-1.5-1.5-1.5zm-5 0c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5 1.5-.67 1.5-1.5S9.83 7.5 9 7.5z" />
            </svg>
          </button>
        </div>
      </div>

      {menu && (
        <ContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <ContextMenuLabel>色板操作</ContextMenuLabel>
          <ContextMenuItem
            label="复制全部色值"
            icon="file"
            onClick={() => {
              setMenu(null);
              void copy(colors.join(", "), `已复制 ${colors.length} 个色值`);
            }}
          />
          <ContextMenuItem
            label={`复制主色 ${primary}`}
            icon="copy"
            onClick={() => {
              setMenu(null);
              void copy(primary, `已复制 ${primary}`);
            }}
          />
          <ContextMenuSeparator />
          <ContextMenuItem
            label={`按主色 ${primary} 筛选`}
            icon="palette"
            onClick={() => {
              setMenu(null);
              onFilterColor(primary);
            }}
          />
        </ContextMenu>
      )}
    </>
  );
}
