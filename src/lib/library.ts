import raw from "@/data/library.json";
import type { Asset, Folder, Hue, LibraryData, Ratio } from "./types";

export const library = raw as LibraryData;
export const ROOT_FOLDER_ID = "root";
export const baseFolders: Folder[] = library.folders.map((folder) => {
  if (folder.id === ROOT_FOLDER_ID) {
    return {
      ...folder,
      parentId: null,
      description: "原画素材文件夹。",
    };
  }
  return folder.parentId === ROOT_FOLDER_ID
    ? { ...folder, parentId: null }
    : folder;
});
export const baseAssets: Asset[] = library.assets;

export const FOLDER_COLORS = [
  "#8b95a5",
  "#ef5350",
  "#ff9f43",
  "#f5c542",
  "#4caf50",
  "#22c7d6",
  "#4f8cff",
  "#b07cff",
];

export const HUE_SWATCH: Record<Hue, string> = {
  红: "#ff5c72",
  橙: "#ff9138",
  黄: "#ffd24a",
  绿: "#3fd68b",
  青: "#34d3dd",
  蓝: "#4f8cff",
  紫: "#a855f7",
  黑白: "linear-gradient(135deg,#f2f4f8,#3a3f47)",
  彩色: "conic-gradient(from 210deg,#ff5c72,#ffd24a,#3fd68b,#34d3dd,#4f8cff,#a855f7,#ff5c72)",
};

export const ALL_HUES: Hue[] = ["红", "橙", "黄", "绿", "青", "蓝", "紫", "黑白", "彩色"];

export const RATIO_LABEL: Record<Ratio, string> = {
  landscape: "横版",
  portrait: "竖版",
  square: "方形",
  wide: "宽幅",
};

export const RATIO_GLYPH: Record<Ratio, string> = {
  landscape: "▭",
  portrait: "▯",
  square: "◻",
  wide: "▬",
};

export const TAG_COLORS = [
  "#7aa2ff",
  "#f59e6b",
  "#5fd4a0",
  "#c084fc",
  "#f2c94c",
  "#67d4e8",
  "#ff8ba0",
  "#a3b3c9",
];

export function tagColor(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i += 1) hash = (hash * 31 + tag.charCodeAt(i)) >>> 0;
  return TAG_COLORS[hash % TAG_COLORS.length];
}

export function folderById(folders: Folder[], id: string): Folder | undefined {
  return folders.find((f) => f.id === id);
}

export function childrenOf(folders: Folder[], id: string | null): Folder[] {
  return folders.filter((f) => f.parentId === id);
}

export function descendantFolderIds(folders: Folder[], id: string): string[] {
  const out: string[] = [id];
  for (const child of childrenOf(folders, id)) out.push(...descendantFolderIds(folders, child.id));
  return out;
}

export function folderPath(folders: Folder[], id: string | null): Folder[] {
  const out: Folder[] = [];
  let cursor = id ? folderById(folders, id) : undefined;
  let guard = 0;
  while (cursor && guard < 12) {
    out.unshift(cursor);
    cursor = cursor.parentId ? folderById(folders, cursor.parentId) : undefined;
    guard += 1;
  }
  return out;
}

export function assetsInFolder(assets: Asset[], folders: Folder[], id: string): Asset[] {
  const ids = new Set(descendantFolderIds(folders, id));
  return assets.filter((a) => ids.has(a.folderId));
}

export function directAssetsInFolder(assets: Asset[], id: string): Asset[] {
  return assets.filter((a) => a.folderId === id);
}

export interface FolderStats {
  count: number;
  direct: number;
  subfolders: number;
}

export function folderStats(assets: Asset[], folders: Folder[], id: string): FolderStats {
  const all = assetsInFolder(assets, folders, id);
  return {
    count: all.length,
    direct: directAssetsInFolder(assets, id).length,
    subfolders: childrenOf(folders, id).length,
  };
}

const COVER_OVERRIDES: Record<string, string> = {
  wip: "a043",
  light: "a048",
  motion: "a059",
  emma: "a063",
  material: "a095",
};

export function coverForFolder(
  folders: Folder[],
  assets: Asset[],
  id: string,
): Asset | undefined {
  const override = COVER_OVERRIDES[id];
  if (override) {
    const picked = assets.find((asset) => asset.id === override);
    if (picked) return picked;
  }
  const folder = folderById(folders, id);
  const pool = assetsInFolder(assets, folders, id);
  if (folder?.coverId) {
    const direct = assets.find((a) => a.id === folder.coverId);
    if (direct) return direct;
  }
  return pool[0];
}

export function totalCount(assets: Asset[]): number {
  return assets.length;
}

export function collectTags(assets: Asset[]): { tag: string; count: number }[] {
  const map = new Map<string, number>();
  for (const asset of assets) {
    for (const tag of asset.tags) map.set(tag, (map.get(tag) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh-CN"));
}

export function isDescendant(folders: Folder[], id: string, ancestorId: string): boolean {
  return descendantFolderIds(folders, ancestorId).includes(id);
}
