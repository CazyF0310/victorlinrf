// From Uiverse.io by gharsh11032000 - https://uiverse.io/gharsh11032000/selfish-owl-57
// MIT License, Copyright (c) gharsh11032000 (Harsh Gupta)
import type { DragEvent, MouseEvent } from "react";
import type { Asset, Folder } from "@/lib/types";
import { Icon } from "./icons";

interface FolderCardProps {
  folder: Folder;
  cover?: Asset;
  onOpen: (id: string) => void;
  onContextMenu: (folder: Folder, event: MouseEvent) => void;
  onDragStart: (event: DragEvent<HTMLButtonElement>) => void;
  onDragEnd: (event: DragEvent<HTMLButtonElement>) => void;
  onDragOver: (event: DragEvent<HTMLButtonElement>) => void;
  onDragLeave: (event: DragEvent<HTMLButtonElement>) => void;
  onDrop: (event: DragEvent<HTMLButtonElement>) => void;
  isDropTarget: boolean;
}

const PINYIN_BOUNDS: [string, string][] = [
  ["A", "阿"],
  ["B", "八"],
  ["C", "擦"],
  ["D", "搭"],
  ["E", "蛾"],
  ["F", "发"],
  ["G", "噶"],
  ["H", "哈"],
  ["J", "击"],
  ["K", "喀"],
  ["L", "垃"],
  ["M", "妈"],
  ["N", "拿"],
  ["O", "哦"],
  ["P", "啪"],
  ["Q", "期"],
  ["R", "然"],
  ["S", "撒"],
  ["T", "塌"],
  ["W", "挖"],
  ["X", "昔"],
  ["Y", "压"],
  ["Z", "匝"],
];

const pinyinCollator = new Intl.Collator("zh-CN-u-co-pinyin");

function pinyinInitial(char: string): string {
  let result = "";
  for (const [letter, boundary] of PINYIN_BOUNDS) {
    if (pinyinCollator.compare(char, boundary) >= 0) result = letter;
    else break;
  }
  return result;
}

export function folderInitial(name: string): string {
  const first = Array.from(name.trim())[0];
  if (!first) return "?";
  if (/^[A-Za-z]$/.test(first)) return first.toUpperCase();
  if (first === "_") return "_";
  if (/[\u3400-\u9fff]/.test(first)) return pinyinInitial(first) || first;
  return first.toUpperCase();
}

export function FolderCard({
  folder,
  cover,
  onOpen,
  onContextMenu,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  isDropTarget,
}: FolderCardProps) {
  return (
    <button
      type="button"
      className={`folder-card${isDropTarget ? " is-drop-target" : ""}`}
      onClick={() => onOpen(folder.id)}
      onContextMenu={(event) => {
        event.preventDefault();
        onContextMenu(folder, event);
      }}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      title={`打开 ${folder.name}`}
      aria-label={`打开文件夹 ${folder.name}`}
      data-folder-id={folder.id}
    >
      <span className="folder-card-media">
        {cover ? (
          <img
            className="folder-card-cover-img"
            src={cover.file}
            alt=""
            loading="lazy"
            draggable={false}
          />
        ) : (
          <span className="folder-card-empty">
            <Icon
              name="folder"
              size={30}
              style={folder.color ? { color: folder.color } : undefined}
            />
          </span>
        )}
        <span className="folder-card-initial" aria-hidden="true">
          {folderInitial(folder.name)}
        </span>
        <span className="folder-card-shade" />
      </span>

      <span className="folder-card-content">
        <span className="folder-card-title">{folder.name}</span>
        <span className="folder-card-description">
          {folder.description || "暂无描述"}
        </span>
      </span>
    </button>
  );
}
