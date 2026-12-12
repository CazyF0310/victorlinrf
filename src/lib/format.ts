import type { Asset, Filters, Folder, ImageFormat, Ratio, SortKey } from "./types";
import { descendantFolderIds } from "./library";
import { hexToHue } from "./color";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatCount(count: number): string {
  return new Intl.NumberFormat("zh-CN").format(count);
}

export function formatDimensions(asset: Pick<Asset, "width" | "height">): string {
  return `${asset.width} × ${asset.height}`;
}

export function megapixels(asset: Pick<Asset, "width" | "height">): string {
  return `${((asset.width * asset.height) / 1_000_000).toFixed(1)} MP`;
}

export const RATIO_OPTIONS: { value: Ratio; label: string; glyph: string }[] = [
  { value: "landscape", label: "横版", glyph: "▭" },
  { value: "portrait", label: "竖版", glyph: "▯" },
  { value: "square", label: "方形", glyph: "◻" },
  { value: "wide", label: "宽幅 21:9", glyph: "▬" },
];

export const FORMAT_OPTIONS: ImageFormat[] = ["JPG", "PNG", "WEBP", "GIF", "PSD", "SVG"];

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "imported", label: "导入时间" },
  { value: "name", label: "名称" },
  { value: "size", label: "文件大小" },
  { value: "rating", label: "评分" },
];

export function isEmptyFilters(filters: Filters): boolean {
  return (
    !filters.hue &&
    !filters.color &&
    !filters.ratio &&
    !filters.ratingMin &&
    !(filters.formats && filters.formats.length) &&
    !filters.tag &&
    !filters.folderId &&
    !filters.minWidth &&
    !filters.minHeight &&
    !filters.minLongEdge &&
    !filters.animatedOnly &&
    !filters.duplicatesOnly &&
    !filters.minBytes &&
    !filters.keyword
  );
}

export function matchesFilters(
  asset: Asset,
  filters: Filters,
  folders: Folder[],
): boolean {
  if (filters.color) {
    if (asset.hue !== hexToHue(filters.color)) return false;
  } else if (filters.hue && asset.hue !== filters.hue) {
    return false;
  }
  if (filters.ratio && asset.ratio !== filters.ratio) return false;
  if (filters.ratingMin && asset.rating < filters.ratingMin) return false;
  if (filters.formats && filters.formats.length && !filters.formats.includes(asset.format))
    return false;
  if (filters.tag && !asset.tags.includes(filters.tag)) return false;
  if (filters.folderId) {
    const ids = new Set(descendantFolderIds(folders, filters.folderId));
    if (!ids.has(asset.folderId)) return false;
  }
  if (filters.minWidth && asset.width < filters.minWidth) return false;
  if (filters.minHeight && asset.height < filters.minHeight) return false;
  if (filters.minLongEdge && Math.max(asset.width, asset.height) < filters.minLongEdge)
    return false;
  if (filters.animatedOnly && !asset.animated) return false;
  if (filters.duplicatesOnly && asset.duplicateCount < 1) return false;
  if (filters.minBytes && asset.bytes < filters.minBytes) return false;
  if (filters.keyword) {
    const query = filters.keyword.trim().toLowerCase();
    if (query) {
      const haystack = [asset.name, asset.format, asset.note, ...asset.tags]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
  }
  return true;
}

export function applyFilters(
  assets: Asset[],
  filters: Filters,
  folders: Folder[],
): Asset[] {
  return assets.filter((asset) => matchesFilters(asset, filters, folders));
}

export function sortAssets(assets: Asset[], key: SortKey): Asset[] {
  const copy = [...assets];
  copy.sort((a, b) => {
    switch (key) {
      case "name":
        return a.name.localeCompare(b.name, "zh-CN");
      case "size":
        return b.bytes - a.bytes;
      case "rating":
        return b.rating - a.rating || b.importedAt.localeCompare(a.importedAt);
      case "imported":
      default:
        return b.importedAt.localeCompare(a.importedAt);
    }
  });
  return copy;
}
