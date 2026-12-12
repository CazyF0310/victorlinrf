export type Hue = "红" | "橙" | "黄" | "绿" | "青" | "蓝" | "紫" | "黑白" | "彩色";

export type Ratio = "portrait" | "landscape" | "square" | "wide";

export type ImageFormat = "JPG" | "PNG" | "WEBP" | "GIF" | "PSD" | "SVG";

export interface Asset {
  id: string;
  name: string;
  folderId: string;
  file: string;
  width: number;
  height: number;
  ratio: Ratio;
  hue: Hue;
  format: ImageFormat;
  animated: boolean;
  bytes: number;
  importedAt: string;
  rating: number;
  tags: string[];
  starred: boolean;
  duplicateCount: number;
  sourceUrl: string;
  note: string;
  lastOpenedAt: string | null;
  deletedAt: string | null;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  description: string;
  cover: string | null;
  coverId: string | null;
  color?: string;
}

export interface LibraryData {
  folders: Folder[];
  assets: Asset[];
}

export interface Filters {
  hue?: Hue;
  color?: string;
  ratio?: Ratio;
  ratingMin?: number;
  formats?: ImageFormat[];
  tag?: string;
  folderId?: string;
  minWidth?: number;
  minHeight?: number;
  minLongEdge?: number;
  animatedOnly?: boolean;
  duplicatesOnly?: boolean;
  minBytes?: number;
  keyword?: string;
}

export type SortKey = "imported" | "name" | "size" | "rating";

export type ViewMode = "grid" | "waterfall" | "adaptive" | "list";

export type Theme = "light" | "dark";

export type CloseAction = "ask" | "minimize" | "quit";

export type Scope =
  | { kind: "all" }
  | { kind: "folder"; id: string }
  | { kind: "recent" }
  | { kind: "random" }
  | { kind: "trash" }
  | { kind: "tags" }
  | { kind: "uncategorized" }
  | { kind: "untagged" }
  | { kind: "smart"; id: string };

export interface SmartFolder {
  id: string;
  name: string;
  description: string;
  filters: Filters;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone?: "default" | "success" | "warn";
}

export interface ImportedFile {
  id: string;
  name: string;
  status: "reading" | "done" | "error";
  reason?: string;
  assetId?: string;
}
