import { useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent as ReactDragEvent, MouseEvent as ReactMouseEvent } from "react";
import type {
  Asset,
  CloseAction,
  Filters,
  Folder,
  Hue,
  ImageFormat,
  Scope,
  SmartFolder,
  SortKey,
  Theme,
  ToastMessage,
  ViewMode,
} from "@/lib/types";
import {
  applyFilters,
  isEmptyFilters,
  sortAssets,
} from "@/lib/format";
import {
  assetsInFolder,
  childrenOf,
  descendantFolderIds,
  directAssetsInFolder,
  FOLDER_COLORS,
  folderPath,
} from "@/lib/library";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { FilterSidebar } from "@/components/FilterSidebar";
import { FolderGrid } from "@/components/FolderGrid";
import { AssetGrid } from "@/components/AssetGrid";
import { InfoPanel } from "@/components/InfoPanel";
import { PreviewModal } from "@/components/PreviewModal";
import { ImportProgressBar, type ImportProgress } from "@/components/ImportProgressBar";
import { NewFolderDialog } from "@/components/NewFolderDialog";
import { RenameAssetDialog } from "@/components/RenameAssetDialog";
import { MoveAssetsDialog } from "@/components/MoveAssetsDialog";
import { SmartFolderDialog } from "@/components/SmartFolderDialog";
import { SettingsPage } from "@/components/SettingsPage";
import { BackToTopButton } from "@/components/BackToTopButton";
import { HelpDialog } from "@/components/HelpDialog";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
} from "@/components/ContextMenu";
import { TagView } from "@/components/TagView";
import { Toasts } from "@/components/Toasts";
import { Icon } from "@/components/icons";
import { baseAssets, baseFolders } from "@/lib/library";
import {
  fileFromBrowserDrop,
  isExternalImageDrag,
} from "@/lib/browserImport";
import { collectDroppedFiles } from "@/lib/dropImport";

const INITIAL_SCOPE: Scope = { kind: "all" };
const LIBRARY_PARENT_ID = "__library__";
const UNCATEGORIZED_FOLDER_ID = "__uncategorized__";
const HUE_LIST: Hue[] = ["蓝", "紫", "青", "橙", "红", "绿", "黄", "黑白", "彩色"];

interface FolderMenuState {
  folder: Folder;
  x: number;
  y: number;
}

interface TrashMenuState {
  x: number;
  y: number;
}

interface SmartMenuState {
  smart: SmartFolder;
  x: number;
  y: number;
}

interface PersistedLibrary {
  version?: number;
  assets?: Asset[];
  folders?: Folder[];
  smartFolders?: SmartFolder[];
  tagLibrary?: string[];
  ui?: {
    scope?: Scope;
    view?: ViewMode;
    sort?: SortKey;
    zoom?: number;
    filtersOpen?: boolean;
    infoOpen?: boolean;
    sidebarPinned?: boolean;
  };
}

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "danger" | "default";
  onConfirm: () => void;
}

function shuffle<T>(items: T[], seed: number): T[] {
  const array = [...items];
  let state = seed || 1;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function readImageSize(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () =>
      resolve({ width: image.naturalWidth || 1200, height: image.naturalHeight || 800 });
    image.onerror = () => reject(new Error("无法读取图片"));
    image.src = url;
  });
}

function hueFromName(name: string): Hue {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return HUE_LIST[hash % HUE_LIST.length];
}

function nowIso(): string {
  return new Date().toISOString();
}

function isSameScope(a: Scope, b: Scope): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function readInitialTheme(): Theme {
  const attr = document.documentElement.dataset.theme;
  if (attr === "light" || attr === "dark") return attr;
  try {
    const saved = localStorage.getItem("musebox.theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* storage may be unavailable */
  }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function readDefaultView(): ViewMode {
  try {
    const saved = localStorage.getItem("cgo.defaultView");
    if (saved === "grid" || saved === "waterfall" || saved === "adaptive" || saved === "list") {
      return saved;
    }
  } catch {
    /* storage may be unavailable */
  }
  return "grid";
}

function readFiltersOnStart(): boolean {
  try {
    return localStorage.getItem("cgo.filtersOnStart") === "true";
  } catch {
    return false;
  }
}

export default function App() {
  const [folders, setFolders] = useState<Folder[]>(baseFolders);
  const [assets, setAssets] = useState<Asset[]>(baseAssets);
  const [libraryReady, setLibraryReady] = useState(false);
  const [tagLibrary, setTagLibrary] = useState<string[]>(() =>
    [...new Set(baseAssets.flatMap((asset) => asset.tags))].sort((a, b) =>
      a.localeCompare(b, "zh-CN"),
    ),
  );
  const [smartFolders, setSmartFolders] = useState<SmartFolder[]>([]);
  const [history, setHistory] = useState<Scope[]>([INITIAL_SCOPE]);
  const [cursor, setCursor] = useState(0);
  const [filters, setFilters] = useState<Filters>({});
  const [searchInput, setSearchInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [sort, setSort] = useState<SortKey>("imported");
  const [view, setView] = useState<ViewMode>(readDefaultView);
  const [zoom, setZoom] = useState(158);
  const [filtersOnStart, setFiltersOnStart] = useState(readFiltersOnStart);
  const [filtersOpen, setFiltersOpen] = useState(filtersOnStart);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [closeAction, setCloseAction] = useState<CloseAction>("ask");
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const themeExplicit = useRef(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(() => window.innerWidth > 1120);
  const [sidebarPinned, setSidebarPinned] = useState(false);
  const [sidebarHover, setSidebarHover] = useState(false);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const importingRef = useRef(false);
  const collectingRef = useRef(false);
  const importHideTimer = useRef<number | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderParentOverride, setNewFolderParentOverride] = useState<string | null>(null);
  const [renameFolder, setRenameFolder] = useState<Folder | null>(null);
  const [folderMenu, setFolderMenu] = useState<FolderMenuState | null>(null);
  const [trashMenu, setTrashMenu] = useState<TrashMenuState | null>(null);
  const [smartMenu, setSmartMenu] = useState<SmartMenuState | null>(null);
  const [smartDialogOpen, setSmartDialogOpen] = useState(false);
  const [assetMenu, setAssetMenu] = useState<{ asset: Asset; x: number; y: number } | null>(
    null,
  );
  const [renameAsset, setRenameAsset] = useState<Asset | null>(null);
  const [moveAssets, setMoveAssets] = useState<Asset[] | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [nestedFolders, setNestedFolders] = useState<Set<string>>(new Set());
  const [helpOpen, setHelpOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [dragKind, setDragKind] = useState<"files" | "browser">("files");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [randomSeed, setRandomSeed] = useState(7);

  const dragDepth = useRef(0);
  const keepFilters = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const scope = history[cursor] ?? INITIAL_SCOPE;

  const pushToast = (text: string, tone: ToastMessage["tone"] = "default") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, tone }].slice(-3));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 2800);
  };

  const navigate = (next: Scope, options?: { keepFilters?: boolean }) => {
    if (isSameScope(next, scope)) {
      setSelectedIds(new Set());
      setSelectedAssetId(null);
      setPreviewId(null);
      if (next.kind === "smart") {
        const smart = smartFolders.find((item) => item.id === next.id);
        if (smart) setFilters({ ...smart.filters });
      }
      return;
    }
    if (options?.keepFilters) keepFilters.current = true;
    setHistory((prev) => [...prev.slice(0, cursor + 1), next]);
    setCursor((prev) => prev + 1);
  };

  const applyHistory = (index: number) => {
    if (index < 0 || index >= history.length) return;
    setCursor(index);
  };

  const goBack = () => applyHistory(cursor - 1);
  const goForward = () => applyHistory(cursor + 1);

  // Scope changes reset transient state (filters/search unless explicitly kept).
  useEffect(() => {
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    setPreviewId(null);
    setAnchorId(null);
    contentRef.current?.scrollTo({ top: 0 });
    if (keepFilters.current) {
      keepFilters.current = false;
      return;
    }
    setSearchInput("");
    setKeyword("");
    if (scope.kind === "smart") {
      const smart = smartFolders.find((item) => item.id === scope.id);
      setFilters(smart ? { ...smart.filters } : {});
    } else {
      setFilters({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.documentElement.style.backgroundColor = theme === "light" ? "#f2f4f7" : "#080a0e";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "light" ? "#f2f4f7" : "#080a0e");
    try {
      if (themeExplicit.current) localStorage.setItem("musebox.theme", theme);
    } catch {
      /* storage may be unavailable */
    }
  }, [theme]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = (event: MediaQueryListEvent) => {
      try {
        if (localStorage.getItem("musebox.theme")) return;
      } catch {
        /* continue following the system */
      }
      setTheme(event.matches ? "light" : "dark");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (scope.kind === "random") setRandomSeed((seed) => seed + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  useEffect(() => {
    let cancelled = false;
    window.cgo
      ?.getCloseAction()
      .then((action) => {
        if (!cancelled) setCloseAction(action);
      })
      .catch(() => {
        /* browser preview has no Electron API */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      try {
        const data = (await window.cgo?.loadLibrary?.()) as PersistedLibrary | null;
        if (!cancelled && data && typeof data === "object") {
          const nextFolders = Array.isArray(data.folders) ? data.folders : [];
          const nextSmart = Array.isArray(data.smartFolders) ? data.smartFolders : [];
          if (Array.isArray(data.assets)) setAssets(data.assets);
          if (Array.isArray(data.folders)) setFolders(nextFolders);
          if (Array.isArray(data.smartFolders)) setSmartFolders(nextSmart);
          if (Array.isArray(data.tagLibrary)) setTagLibrary(data.tagLibrary);

          const ui = data.ui;
          if (ui) {
            if (ui.view === "grid" || ui.view === "waterfall" || ui.view === "adaptive" || ui.view === "list") {
              setView(ui.view);
            }
            if (ui.sort === "imported" || ui.sort === "name" || ui.sort === "size" || ui.sort === "rating") {
              setSort(ui.sort);
            }
            if (typeof ui.zoom === "number" && ui.zoom >= 90 && ui.zoom <= 260) {
              setZoom(ui.zoom);
            }
            if (typeof ui.filtersOpen === "boolean") setFiltersOpen(ui.filtersOpen);
            if (typeof ui.infoOpen === "boolean") setInfoOpen(ui.infoOpen);
            if (typeof ui.sidebarPinned === "boolean") setSidebarPinned(ui.sidebarPinned);

            const candidate = ui.scope;
            let restored: Scope = INITIAL_SCOPE;
            if (candidate?.kind === "folder") {
              if (nextFolders.some((folder) => folder.id === candidate.id)) restored = candidate;
            } else if (candidate?.kind === "smart") {
              if (nextSmart.some((smart) => smart.id === candidate.id)) restored = candidate;
            } else if (
              candidate?.kind === "all" ||
              candidate?.kind === "recent" ||
              candidate?.kind === "random" ||
              candidate?.kind === "trash" ||
              candidate?.kind === "tags" ||
              candidate?.kind === "uncategorized" ||
              candidate?.kind === "untagged"
            ) {
              restored = candidate;
            }
            setHistory([restored]);
            setCursor(0);
          }
        }
      } catch {
        /* start with an empty library when persistence is unavailable */
      } finally {
        if (!cancelled) setLibraryReady(true);
      }
    };
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!libraryReady || !window.cgo?.saveLibrary) return;
    const payload: PersistedLibrary = {
      version: 1,
      assets,
      folders,
      smartFolders,
      tagLibrary,
      ui: {
        scope,
        view,
        sort,
        zoom,
        filtersOpen,
        infoOpen,
        sidebarPinned,
      },
    };
    void window.cgo.saveLibrary(payload).catch(() => {
      /* persistence failure should not interrupt the UI */
    });
  }, [
    libraryReady,
    assets,
    folders,
    smartFolders,
    tagLibrary,
    scope,
    view,
    sort,
    zoom,
    filtersOpen,
    infoOpen,
    sidebarPinned,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => setKeyword(searchInput.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const visibleAssets = useMemo(() => assets.filter((asset) => !asset.deletedAt), [assets]);

  useEffect(() => {
    setTagLibrary((prev) => {
      const next = new Set(prev);
      for (const asset of assets) {
        for (const tag of asset.tags) next.add(tag);
      }
      return next.size === prev.length ? prev : [...next];
    });
  }, [assets]);
  const trashAssets = useMemo(
    () =>
      assets
        .filter((asset) => asset.deletedAt)
        .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? "")),
    [assets],
  );
  const recentAssets = useMemo(
    () => visibleAssets.filter((asset) => asset.lastOpenedAt),
    [visibleAssets],
  );

  const effectiveFilters = useMemo(
    () => ({ ...filters, keyword: keyword || undefined }),
    [filters, keyword],
  );

  const scopeAssets = useMemo(() => {
    switch (scope.kind) {
      case "all":
        return visibleAssets;
      case "folder":
        return assetsInFolder(visibleAssets, folders, scope.id);
      case "recent":
        return [...recentAssets].sort((a, b) =>
          (b.lastOpenedAt ?? "").localeCompare(a.lastOpenedAt ?? ""),
        );
      case "random":
        return shuffle(visibleAssets, randomSeed);
      case "trash":
        return trashAssets;
      case "uncategorized": {
        const known = new Set(folders.map((folder) => folder.id));
        return visibleAssets.filter((asset) => !known.has(asset.folderId));
      }
      case "untagged":
        return visibleAssets.filter((asset) => asset.tags.length === 0);
      case "smart":
        return visibleAssets;
      case "tags":
      default:
        return [];
    }
  }, [scope, visibleAssets, folders, recentAssets, randomSeed, trashAssets]);

  const filteredAssets = useMemo(() => {
    const filtered = applyFilters(scopeAssets, effectiveFilters, folders);
    if (scope.kind === "random") return filtered;
    if (scope.kind === "recent" && sort === "imported") return filtered;
    return sortAssets(filtered, sort);
  }, [scopeAssets, effectiveFilters, folders, scope.kind, sort]);

  const filterActive = !isEmptyFilters(effectiveFilters);
  const activeFilterCount = [
    Boolean(filters.hue || filters.color),
    Boolean(filters.tag),
    Boolean(filters.folderId),
    Boolean(filters.ratio),
    Boolean(filters.ratingMin),
    Boolean(filters.formats?.length),
    Boolean(filters.minWidth || filters.minHeight || filters.minLongEdge),
    Boolean(filters.animatedOnly),
    Boolean(filters.duplicatesOnly),
    Boolean(filters.minBytes),
  ].filter(Boolean).length;
  const showFolders =
    !filterActive &&
    scope.kind === "folder" &&
    childrenOf(folders, scope.id).length > 0;
  const directAssets = useMemo(() => {
    if (scope.kind !== "folder") return [];
    const items = directAssetsInFolder(visibleAssets, scope.id);
    return sortAssets(items, sort);
  }, [scope, visibleAssets, sort]);
  const nestedActive = scope.kind === "folder" && nestedFolders.has(scope.id);
  const assetsToShow =
    scope.kind === "folder" && showFolders && !nestedActive
      ? directAssets
      : filteredAssets;

  const selectedAsset = selectedAssetId
    ? assets.find((asset) => asset.id === selectedAssetId) ?? null
    : null;
  const selectedAssets = assets.filter((asset) => selectedIds.has(asset.id));
  const assetMenuItems = assetMenu
    ? selectedIds.has(assetMenu.asset.id)
      ? selectedAssets
      : [assetMenu.asset]
    : [];
  const assetMenuMulti = assetMenuItems.length > 1;
  const assetMenuAllStarred =
    assetMenuItems.length > 0 && assetMenuItems.every((asset) => asset.starred);
  const previewAsset = previewId
    ? assets.find((asset) => asset.id === previewId) ?? null
    : null;

  const crumbs = useMemo(() => {
    switch (scope.kind) {
      case "folder": {
        const path = folderPath(folders, scope.id);
        return path.map((folder, index) => ({
          label: folder.name,
          onClick:
            index === path.length - 1
              ? undefined
              : () => navigate({ kind: "folder", id: folder.id }),
        }));
      }
      case "recent":
        return [{ label: "最近使用" }];
      case "random":
        return [{ label: "随机漫游" }];
      case "trash":
        return [{ label: "回收站" }];
      case "tags":
        return [{ label: "标签管理" }];
      case "uncategorized":
        return [{ label: "未分类" }];
      case "untagged":
        return [{ label: "未标签" }];
      case "smart": {
        const smart = smartFolders.find((item) => item.id === scope.id);
        return [
          { label: "智能文件夹", onClick: () => navigate({ kind: "all" }) },
          { label: smart?.name ?? "智能文件夹" },
        ];
      }
      case "all":
      default:
        return [{ label: "全部素材" }];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, folders, cursor, smartFolders]);

  const handleFilters = (next: Filters) => {
    const { keyword: nextKeyword, ...rest } = next;
    if ((nextKeyword ?? "") !== keyword) {
      setSearchInput(nextKeyword ?? "");
      setKeyword(nextKeyword ?? "");
    }
    setFilters(rest);
  };

  const clearAll = () => {
    setFilters({});
    setSearchInput("");
    setKeyword("");
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    setAnchorId(null);
    pushToast("已清除全部筛选");
  };

  const handleSelect = (asset: Asset, event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }) => {
    if (event.shiftKey && anchorId) {
      const list = filteredAssets;
      const from = list.findIndex((item) => item.id === anchorId);
      const to = list.findIndex((item) => item.id === asset.id);
      if (from >= 0 && to >= 0) {
        const [start, end] = from < to ? [from, to] : [to, from];
        setSelectedIds(new Set(list.slice(start, end + 1).map((item) => item.id)));
      } else {
        setSelectedIds(new Set([asset.id]));
      }
    } else if (event.metaKey || event.ctrlKey) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(asset.id)) next.delete(asset.id);
        else next.add(asset.id);
        return next;
      });
      setAnchorId(asset.id);
    } else {
      setSelectedIds(new Set([asset.id]));
      setAnchorId(asset.id);
    }
    setSelectedAssetId(asset.id);
  };

  const markOpened = (id: string) => {
    setAssets((prev) =>
      prev.map((asset) => (asset.id === id ? { ...asset, lastOpenedAt: nowIso() } : asset)),
    );
  };

  const checkAsset = (asset: Asset, checked: boolean) => {
    const next = new Set(selectedIds);
    if (checked) next.add(asset.id);
    else next.delete(asset.id);
    setSelectedIds(next);
    setAnchorId(asset.id);
    if (checked) {
      setSelectedAssetId(asset.id);
    } else if (selectedAssetId === asset.id) {
      setSelectedAssetId([...next][0] ?? null);
    }
  };

  const checkAllAssets = (checked: boolean, items: Asset[]) => {
    const ids = items.map((item) => item.id);
    const next = new Set(selectedIds);
    ids.forEach((id) => {
      if (checked) next.add(id);
      else next.delete(id);
    });
    setSelectedIds(next);
    setAnchorId(items[0]?.id ?? null);
    if (checked) {
      setSelectedAssetId(items[0]?.id ?? null);
    } else if (selectedAssetId && ids.includes(selectedAssetId)) {
      setSelectedAssetId([...next][0] ?? null);
    }
  };

  const startAssetDrag = (asset: Asset, event: ReactDragEvent<HTMLElement>) => {
    if (scope.kind === "trash" || asset.deletedAt) {
      event.preventDefault();
      return;
    }
    const ids = selectedIds.has(asset.id) ? [...selectedIds] : [asset.id];
    if (!selectedIds.has(asset.id)) {
      setSelectedIds(new Set([asset.id]));
      setSelectedAssetId(asset.id);
      setAnchorId(asset.id);
    }
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("application/x-musebox-assets", JSON.stringify(ids));
    event.dataTransfer.setData("text/plain", asset.name);
  };

  const moveAssetsToFolder = (folderId: string, assetIds: string[]) => {
    const folder = folders.find((item) => item.id === folderId);
    if (!folder) return;
    const ids = new Set(assetIds);
    const moving = assets.filter(
      (asset) => ids.has(asset.id) && !asset.deletedAt && asset.folderId !== folderId,
    );
    if (!moving.length) {
      pushToast(`素材已经在「${folder.name}」中`, "default");
      return;
    }
    setAssets((prev) =>
      prev.map((asset) => (ids.has(asset.id) ? { ...asset, folderId } : asset)),
    );
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    setAnchorId(null);
    pushToast(`已将 ${moving.length} 项素材移动到「${folder.name}」`, "success");
  };

  const moveFolder = (
    dragId: string,
    targetId: string,
    position: "before" | "after" | "inside",
  ) => {
    if (dragId === targetId) return;
    const dragged = folders.find((item) => item.id === dragId);
    const target = folders.find((item) => item.id === targetId);
    if (!dragged || !target) return;
    if (descendantFolderIds(folders, dragId).includes(targetId)) {
      pushToast("不能把文件夹移动到自己的子文件夹里", "warn");
      return;
    }

    setFolders((prev) => {
      const current = prev.find((item) => item.id === dragId);
      const destination = prev.find((item) => item.id === targetId);
      if (!current || !destination) return prev;
      const next = prev.filter((item) => item.id !== dragId);
      const moved: Folder = {
        ...current,
        parentId: position === "inside" ? destination.id : destination.parentId,
      };
      const targetIndex = next.findIndex((item) => item.id === targetId);
      const insertAt = targetIndex < 0 ? next.length : targetIndex + (position === "before" ? 0 : 1);
      next.splice(insertAt, 0, moved);
      return next;
    });

    if (position === "inside") {
      pushToast(`已将「${dragged.name}」移动到「${target.name}」内`, "success");
    } else {
      pushToast(
        `已将「${dragged.name}」调整到「${target.name}」${position === "before" ? "之前" : "之后"}`,
        "success",
      );
    }
  };

  const openPreview = (asset: Asset) => {
    setPreviewId(asset.id);
    markOpened(asset.id);
  };

  const navigatePreview = (delta: number) => {
    if (!previewAsset) return;
    const list = filteredAssets.length ? filteredAssets : assetsToShow;
    const index = list.findIndex((item) => item.id === previewAsset.id);
    const next = list[index + delta];
    if (next) {
      setPreviewId(next.id);
      markOpened(next.id);
    }
  };

  const toggleStar = (asset: Asset) => {
    const next = !asset.starred;
    setAssets((prev) =>
      prev.map((item) => (item.id === asset.id ? { ...item, starred: next } : item)),
    );
    pushToast(next ? `已收藏「${asset.name}」` : "已取消收藏", next ? "success" : "default");
  };

  const rateAsset = (asset: Asset, rating: number) => {
    setAssets((prev) =>
      prev.map((item) => (item.id === asset.id ? { ...item, rating } : item)),
    );
  };

  const updateAssetTags = (asset: Asset, tags: string[]) => {
    setAssets((prev) =>
      prev.map((item) => (item.id === asset.id ? { ...item, tags } : item)),
    );
  };

  const updateAssetNote = (asset: Asset, note: string) => {
    setAssets((prev) =>
      prev.map((item) => (item.id === asset.id ? { ...item, note } : item)),
    );
  };

  const updateFolderDescription = (folder: Folder, description: string) => {
    setFolders((prev) =>
      prev.map((item) =>
        item.id === folder.id ? { ...item, description } : item,
      ),
    );
  };

  const createTag = (tag: string): boolean => {
    const normalized = tag.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!normalized) return false;
    if (tagLibrary.includes(normalized)) {
      pushToast(`标签「${normalized}」已存在`, "warn");
      return false;
    }
    setTagLibrary((prev) => [...prev, normalized]);
    pushToast(`已创建标签「${normalized}」`, "success");
    return true;
  };

  const requestDeleteTag = (tag: string) => {
    const count = assets.filter((asset) => asset.tags.includes(tag)).length;
    setConfirmState({
      title: `删除标签「${tag}」？`,
      description:
        count > 0
          ? `${count} 项素材会移除此标签，素材本身不会被删除。`
          : "这个标签没有关联素材，删除后无法恢复。",
      confirmLabel: "删除标签",
      tone: "danger",
      onConfirm: () => {
        setAssets((prev) =>
          prev.map((asset) =>
            asset.tags.includes(tag)
              ? { ...asset, tags: asset.tags.filter((item) => item !== tag) }
              : asset,
          ),
        );
        setTagLibrary((prev) => prev.filter((item) => item !== tag));
        setFilters((prev) =>
          prev.tag === tag ? { ...prev, tag: undefined } : prev,
        );
        pushToast(`已删除标签「${tag}」`, "warn");
      },
    });
  };

  const restoreAsset = (asset: Asset) => {
    setAssets((prev) =>
      prev.map((item) => (item.id === asset.id ? { ...item, deletedAt: null } : item)),
    );
    pushToast(`已恢复「${asset.name}」`, "success");
  };

  const purgeAsset = (asset: Asset) => {
    setAssets((prev) => prev.filter((item) => item.id !== asset.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(asset.id);
      return next;
    });
    if (selectedAssetId === asset.id) setSelectedAssetId(null);
    pushToast(`已彻底删除「${asset.name}」`, "warn");
  };

  const bulkStar = () => {
    setAssets((prev) =>
      prev.map((item) => (selectedIds.has(item.id) ? { ...item, starred: true } : item)),
    );
    pushToast(`已收藏 ${selectedIds.size} 项`, "success");
    setSelectedIds(new Set());
  };

  const bulkTrash = () => {
    const count = selectedIds.size;
    setAssets((prev) =>
      prev.map((item) =>
        selectedIds.has(item.id) ? { ...item, deletedAt: nowIso() } : item,
      ),
    );
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    pushToast(`已将 ${count} 项移入回收站`, "warn");
  };

  const bulkRestore = () => {
    const count = selectedIds.size;
    setAssets((prev) =>
      prev.map((item) => (selectedIds.has(item.id) ? { ...item, deletedAt: null } : item)),
    );
    setSelectedIds(new Set());
    pushToast(`已恢复 ${count} 项`, "success");
  };

  const openFolderMenu = (folder: Folder, event: ReactMouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setTrashMenu(null);
    setSmartMenu(null);
    setFolderMenu({ folder, x: event.clientX, y: event.clientY });
  };

  const openTrashMenu = (event: ReactMouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setFolderMenu(null);
    setSmartMenu(null);
    setTrashMenu({ x: event.clientX, y: event.clientY });
  };

  const openSmartMenu = (smart: SmartFolder, event: ReactMouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setFolderMenu(null);
    setTrashMenu(null);
    setAssetMenu(null);
    setSmartMenu({ smart, x: event.clientX, y: event.clientY });
  };

  const createSmartFolder = (
    name: string,
    description: string,
    nextFilters: Filters,
  ) => {
    const id = `smart-${Date.now()}`;
    const smart: SmartFolder = {
      id,
      name,
      description,
      filters: { ...nextFilters },
    };
    setSmartFolders((prev) => [...prev, smart]);
    setSmartDialogOpen(false);
    navigate({ kind: "smart", id });
    pushToast(`已创建智能文件夹「${name}」`, "success");
  };

  const requestDeleteSmart = (smart: SmartFolder) => {
    setSmartMenu(null);
    setConfirmState({
      title: `删除智能文件夹「${smart.name}」？`,
      description: "只会删除保存的筛选条件，不会删除任何素材。",
      confirmLabel: "删除智能文件夹",
      tone: "danger",
      onConfirm: () => {
        setSmartFolders((prev) => prev.filter((item) => item.id !== smart.id));
        if (scope.kind === "smart" && scope.id === smart.id) {
          navigate({ kind: "all" });
        }
        pushToast(`已删除智能文件夹「${smart.name}」`, "warn");
      },
    });
  };

  const openAssetMenu = (asset: Asset, event: ReactMouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setSmartMenu(null);
    setAssetMenu({ asset, x: event.clientX, y: event.clientY });
    if (!selectedIds.has(asset.id)) {
      setSelectedIds(new Set([asset.id]));
      setSelectedAssetId(asset.id);
      setAnchorId(asset.id);
    } else if (selectedAssets.length === 1) {
      setSelectedAssetId(asset.id);
    }
  };

  const renameAssetAction = (name: string) => {
    if (!renameAsset) return;
    setAssets((prev) =>
      prev.map((asset) => (asset.id === renameAsset.id ? { ...asset, name } : asset)),
    );
    setRenameAsset(null);
    pushToast(`已重命名为「${name}」`, "success");
  };

  const duplicateAssets = (items: Asset[]) => {
    if (!items.length) return;
    const stamp = Date.now();
    const existing = new Set(assets.map((asset) => asset.name));
    const copies = items.map((asset, index) => {
      let name = `${asset.name} 副本`;
      let suffix = 2;
      while (existing.has(name)) {
        name = `${asset.name} 副本 ${suffix}`;
        suffix += 1;
      }
      existing.add(name);
      return {
        ...asset,
        id: `${asset.id}-copy-${stamp}-${index}`,
        name,
        importedAt: nowIso(),
        lastOpenedAt: null,
        deletedAt: null,
        duplicateCount: 0,
      };
    });
    setAssets((prev) => [...copies, ...prev]);
    setSelectedIds(new Set(copies.map((asset) => asset.id)));
    setSelectedAssetId(copies[0]?.id ?? null);
    setAnchorId(copies[0]?.id ?? null);
    setAssetMenu(null);
    pushToast(`已创建 ${copies.length} 个副本`, "success");
  };

  const copyAssetNames = async (items: Asset[]) => {
    if (!items.length) return;
    setAssetMenu(null);
    if (!navigator.clipboard) {
      pushToast("当前浏览器不支持剪贴板", "warn");
      return;
    }
    try {
      await navigator.clipboard.writeText(items.map((asset) => asset.name).join("\n"));
      pushToast(`已复制 ${items.length} 个名称`, "success");
    } catch {
      pushToast("复制失败，请检查浏览器权限", "warn");
    }
  };

  const setMenuStarred = (starred: boolean) => {
    if (!assetMenuItems.length) return;
    const ids = new Set(assetMenuItems.map((asset) => asset.id));
    setAssets((prev) =>
      prev.map((asset) => (ids.has(asset.id) ? { ...asset, starred } : asset)),
    );
    setAssetMenu(null);
    pushToast(
      starred ? `已收藏 ${ids.size} 项` : `已取消收藏 ${ids.size} 项`,
      starred ? "success" : "default",
    );
  };

  const trashMenuAssets = () => {
    if (!assetMenuItems.length) return;
    const ids = new Set(assetMenuItems.map((asset) => asset.id));
    setAssets((prev) =>
      prev.map((asset) =>
        ids.has(asset.id) ? { ...asset, deletedAt: nowIso() } : asset,
      ),
    );
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    setAssetMenu(null);
    pushToast(`已将 ${ids.size} 项移入回收站`, "warn");
  };

  const restoreMenuAssets = () => {
    if (!assetMenuItems.length) return;
    const ids = new Set(assetMenuItems.map((asset) => asset.id));
    setAssets((prev) =>
      prev.map((asset) => (ids.has(asset.id) ? { ...asset, deletedAt: null } : asset)),
    );
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    setAssetMenu(null);
    pushToast(`已恢复 ${ids.size} 项`, "success");
  };

  const requestPurgeAssets = () => {
    if (!assetMenuItems.length) return;
    const items = assetMenuItems;
    const count = items.length;
    setAssetMenu(null);
    setConfirmState({
      title: `永久删除 ${count} 项素材？`,
      description: "这些素材会从库中彻底移除，此操作无法撤销。",
      confirmLabel: "永久删除",
      tone: "danger",
      onConfirm: () => {
        const ids = new Set(items.map((asset) => asset.id));
        setAssets((prev) => prev.filter((asset) => !ids.has(asset.id)));
        setSelectedIds(new Set());
        setSelectedAssetId(null);
        pushToast(`已永久删除 ${count} 项`, "warn");
      },
    });
  };

  const moveSelectedAssets = (folderId: string) => {
    if (!moveAssets?.length) return;
    const ids = new Set(moveAssets.map((asset) => asset.id));
    const target = folders.find((folder) => folder.id === folderId);
    setAssets((prev) =>
      prev.map((asset) => (ids.has(asset.id) ? { ...asset, folderId } : asset)),
    );
    setMoveAssets(null);
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    pushToast(`已移动 ${ids.size} 项到「${target?.name ?? "文件夹"}」`, "success");
  };

  const downloadAsset = (asset: Asset) => {
    const link = document.createElement("a");
    link.href = asset.file;
    link.download = `${asset.name}.${asset.format.toLowerCase()}`;
    link.click();
    setAssetMenu(null);
  };

  const revealAssetInExplorer = async (asset: Asset) => {
    setAssetMenu(null);
    const isStoredFile =
      asset.file.startsWith("/api/media/") ||
      asset.file.startsWith("/api/imported/");
    if (window.cgo?.revealFile && isStoredFile) {
      const opened = await window.cgo.revealFile(asset.file).catch(() => false);
      pushToast(
        opened ? "已在文件资源管理器中打开" : "找不到本地文件",
        opened ? "success" : "warn",
      );
      return;
    }
    if (!isStoredFile && !asset.file.startsWith("/covers/")) {
      pushToast("该素材没有可定位的本地文件", "warn");
      return;
    }
    try {
      const response = await fetch("/api/open-in-explorer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: asset.file }),
      });
      const result = (await response.json().catch(() => null)) as
        | { ok?: boolean }
        | null;
      if (!response.ok || !result?.ok) throw new Error("open failed");
      pushToast("已在文件资源管理器中打开", "success");
    } catch {
      pushToast("当前环境无法打开文件资源管理器", "warn");
    }
  };

  const deleteAssetFromPanel = (asset: Asset) => {
    if (asset.deletedAt) {
      setConfirmState({
        title: `永久删除「${asset.name}」？`,
        description: "这项素材会从库中彻底移除，此操作无法撤销。",
        confirmLabel: "永久删除",
        tone: "danger",
        onConfirm: () => {
          setAssets((prev) => prev.filter((item) => item.id !== asset.id));
          setSelectedIds(new Set());
          setSelectedAssetId(null);
          pushToast(`已永久删除「${asset.name}」`, "warn");
        },
      });
      return;
    }
    setAssets((prev) =>
      prev.map((item) =>
        item.id === asset.id ? { ...item, deletedAt: nowIso() } : item,
      ),
    );
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    pushToast(`已将「${asset.name}」移入回收站`, "warn");
  };

  const toggleNestedFolder = (folderId: string) => {
    setNestedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
    setFolderMenu(null);
  };

  const sortFolderSiblings = (folder: Folder) => {
    setFolders((prev) => {
      const siblings = prev.filter((item) => item.parentId === folder.parentId);
      if (siblings.length < 2) return prev;
      const sorted = [...siblings].sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
      const byId = new Map(sorted.map((item) => [item.id, item]));
      return prev.map((item) =>
        item.parentId === folder.parentId ? (byId.get(item.id) ?? item) : item,
      );
    });
    setFolderMenu(null);
    pushToast("已按名称排列子文件夹", "success");
  };

  const setFolderColor = (folder: Folder, color: string) => {
    setFolders((prev) =>
      prev.map((item) =>
        item.id === folder.id
          ? { ...item, color: item.color === color ? undefined : color }
          : item,
      ),
    );
    setFolderMenu(null);
  };

  const requestDeleteFolder = (folder: Folder) => {
    const ids = new Set([folder.id, ...descendantFolderIds(folders, folder.id)]);
    const subfolders = ids.size - 1;
    const affected = assets.filter((asset) => ids.has(asset.folderId) && !asset.deletedAt);
    setFolderMenu(null);
    setConfirmState({
      title: `删除「${folder.name}」？`,
      description:
        subfolders > 0
          ? `会同时删除 ${subfolders} 个子文件夹，其中 ${affected.length} 张素材将移入回收站。回收站里的素材不受影响。`
          : `文件夹中的 ${affected.length} 张素材将移入回收站，回收站里的素材不受影响。`,
      confirmLabel: "删除文件夹",
      tone: "danger",
      onConfirm: () => {
        const fallback =
          folders.find((item) => item.id === "untitled" && !ids.has(item.id))?.id ??
          folders.find((item) => !ids.has(item.id) && item.parentId === null)?.id ??
          folder.id;
        const parentTarget = folder.parentId ?? fallback;
        const deletedAt = nowIso();
        setFolders((prev) => prev.filter((item) => !ids.has(item.id)));
        setAssets((prev) =>
          prev.map((asset) =>
            ids.has(asset.folderId)
              ? {
                  ...asset,
                  folderId: parentTarget,
                  deletedAt: asset.deletedAt ?? deletedAt,
                }
              : asset,
          ),
        );
        if (scope.kind === "folder" && ids.has(scope.id)) {
          navigate({ kind: "all" });
        }
        setSelectedIds(new Set());
        setSelectedAssetId(null);
        setPreviewId(null);
        pushToast(
          `已删除「${folder.name}」${affected.length ? `，${affected.length} 张素材移入回收站` : ""}`,
          "warn",
        );
      },
    });
  };

  const renameFolderAction = (name: string) => {
    if (!renameFolder) return;
    setFolders((prev) =>
      prev.map((item) => (item.id === renameFolder.id ? { ...item, name } : item)),
    );
    pushToast(`已重命名为「${name}」`, "success");
    setRenameFolder(null);
  };

  const restoreAllTrash = () => {
    const count = trashAssets.length;
    setTrashMenu(null);
    if (!count) {
      pushToast("回收站已经是空的", "default");
      return;
    }
    setAssets((prev) =>
      prev.map((asset) => (asset.deletedAt ? { ...asset, deletedAt: null } : asset)),
    );
    setSelectedIds(new Set());
    setSelectedAssetId(null);
    pushToast(`已还原 ${count} 张素材`, "success");
  };

  const requestEmptyTrash = () => {
    const count = trashAssets.length;
    setTrashMenu(null);
    if (!count) {
      pushToast("回收站已经是空的", "default");
      return;
    }
    setConfirmState({
      title: "清空回收站？",
      description: `将永久删除 ${count} 张素材，此操作无法撤销。`,
      confirmLabel: "清空回收站",
      tone: "danger",
      onConfirm: () => {
        setAssets((prev) => prev.filter((asset) => !asset.deletedAt));
        setSelectedIds(new Set());
        setSelectedAssetId(null);
        pushToast(`已清空回收站，永久删除 ${count} 项`, "warn");
      },
    });
  };

  useEffect(() => {
    setFolderMenu(null);
    setTrashMenu(null);
    setSmartMenu(null);
    setAssetMenu(null);
  }, [scope]);

  const filterByTag = (tag: string) => {
    setPreviewId(null);
    setFilters((prev) => ({ ...prev, tag }));
    setSearchInput("");
    setKeyword("");
    pushToast(`已按标签「${tag}」筛选`);
  };

  const filterByColor = (hex: string) => {
    setPreviewId(null);
    setFilters((prev) => ({ ...prev, color: hex, hue: undefined }));
    setSearchInput("");
    setKeyword("");
    pushToast(`已按颜色 ${hex} 筛选`);
  };

  const handleScope = (next: Scope) => {
    navigate(next);
  };

  const pickTag = (tag: string) => {
    keepFilters.current = true;
    navigate({ kind: "all" }, { keepFilters: true });
    setFilters({ tag });
    setSearchInput("");
    setKeyword("");
  };

  const scopeParentFolderId =
    scope.kind === "folder" ? scope.id : LIBRARY_PARENT_ID;
  const newFolderParentId = newFolderParentOverride ?? scopeParentFolderId;
  const newFolderParentName =
    newFolderParentId === LIBRARY_PARENT_ID
      ? "素材库根目录"
      : folders.find((folder) => folder.id === newFolderParentId)?.name ??
        "素材库根目录";
  const newFolderExistingNames = folders
    .filter((folder) =>
      newFolderParentId === LIBRARY_PARENT_ID
        ? folder.parentId === null
        : folder.parentId === newFolderParentId,
    )
    .map((folder) => folder.name);
  const newFolderIsMother = newFolderParentId === LIBRARY_PARENT_ID;
  const newFolderTitle = newFolderIsMother ? "新建母文件夹" : "新建子文件夹";
  const newFolderDescription = newFolderIsMother
    ? "建在素材库根目录，作为一个新的母文件夹；进入它之后再点加号即可创建子文件夹。"
    : `建在「${newFolderParentName}」下，作为它的子文件夹。`;

  const openNewFolder = (parentId?: string) => {
    setNewFolderParentOverride(parentId ?? null);
    setNewFolderOpen(true);
  };

  const closeNewFolder = () => {
    setNewFolderOpen(false);
    setNewFolderParentOverride(null);
  };

  const createFolder = (name: string) => {
    const id = `folder-${Date.now()}`;
    const folder: Folder = {
      id,
      name,
      parentId:
        newFolderParentId === LIBRARY_PARENT_ID ? null : newFolderParentId,
      description: "新建文件夹，还没有补充描述。",
      cover: null,
      coverId: null,
    };
    setFolders((prev) => [...prev, folder]);
    closeNewFolder();
    navigate({ kind: "folder", id });
    pushToast(`已创建「${folder.name}」`, "success");
  };

  const importTargetFolder =
    scope.kind === "folder"
      ? folders.find((folder) => folder.id === scope.id) ?? null
      : null;
  const importTargetId = importTargetFolder?.id ?? UNCATEGORIZED_FOLDER_ID;
  const importTargetName = importTargetFolder?.name ?? "未分类";

  const importBrowserImage = async (dataTransfer: DataTransfer) => {
    try {
      const file = await fileFromBrowserDrop(dataTransfer);
      void startImport([file]);
    } catch {
      pushToast(
        "无法读取这张网页图片；部分网站限制外链，可先保存到本地再拖入",
        "warn",
      );
    }
  };

  async function persistImportedFile(file: File): Promise<string> {
    if (!window.cgo?.importFile) return URL.createObjectURL(file);
    const bytes = await file.arrayBuffer();
    const saved = await window.cgo.importFile({
      name: file.name,
      type: file.type,
      bytes,
    });
    return saved.url;
  }

  async function startImport(
    files: File[],
    targetOverride?: { id: string; name: string },
  ) {
    if (!files.length) return;
    if (importingRef.current) {
      pushToast("正在导入素材，请稍候", "default");
      return;
    }
    importingRef.current = true;
    if (importHideTimer.current !== null) {
      window.clearTimeout(importHideTimer.current);
      importHideTimer.current = null;
    }

    const targetId = targetOverride?.id ?? importTargetId;
    const targetName = targetOverride?.name ?? importTargetName;
    const total = files.length;
    const created: Asset[] = [];
    let skipped = 0;
    const stamp = Date.now();

    setImportProgress({
      phase: "working",
      done: 0,
      total,
      message: `正在导入到「${targetName}」`,
    });

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      setImportProgress({
        phase: "working",
        done: index,
        total,
        message: `正在导入 ${index + 1}/${total} · ${file.name}`,
      });

      if (!file.type.startsWith("image/")) {
        skipped += 1;
        continue;
      }

      try {
        const previewUrl = URL.createObjectURL(file);
        let size: { width: number; height: number };
        try {
          size = await readImageSize(previewUrl);
        } finally {
          URL.revokeObjectURL(previewUrl);
        }
        const storedUrl = await persistImportedFile(file);
        const extension = (file.name.split(".").pop() ?? "").toUpperCase();
        const format = (
          ["JPG", "JPEG", "PNG", "WEBP", "GIF", "SVG"].includes(extension)
            ? extension === "JPEG"
              ? "JPG"
              : extension
            : "JPG"
        ) as ImageFormat;
        const ratioValue = size.width / Math.max(size.height, 1);
        const ratio =
          ratioValue > 1.9
            ? "wide"
            : ratioValue > 1.12
              ? "landscape"
              : ratioValue < 0.86
                ? "portrait"
                : "square";
        const name = file.name.replace(/\.[^.]+$/, "") || "导入素材";
        created.push({
          id: `imp-${stamp}-${index}`,
          name,
          folderId: targetId,
          file: storedUrl,
          width: size.width,
          height: size.height,
          ratio,
          hue: hueFromName(name),
          format,
          animated: format === "GIF",
          bytes: file.size,
          importedAt: nowIso(),
          rating: 0,
          tags: ["导入", format],
          starred: false,
          duplicateCount: 0,
          sourceUrl: "",
          note: "",
          lastOpenedAt: null,
          deletedAt: null,
        });
      } catch {
        skipped += 1;
      }

      setImportProgress({
        phase: "working",
        done: index + 1,
        total,
        message: `正在导入 ${Math.min(index + 2, total)}/${total} · ${file.name}`,
      });
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    }

    if (created.length) {
      setAssets((prev) => [...created, ...prev]);
      setFolders((prev) =>
        prev.map((folder) => {
          if (folder.id !== targetId || folder.cover) return folder;
          const cover = created.find((asset) => asset.folderId === targetId);
          return cover ? { ...folder, cover: cover.file, coverId: cover.id } : folder;
        }),
      );
    }

    const message = created.length
      ? skipped > 0
        ? `已导入 ${created.length} 项，跳过 ${skipped} 项`
        : `已导入 ${created.length} 项素材`
      : "没有可导入的图片";

    setImportProgress({ phase: "done", done: total, total, message });
    importingRef.current = false;
    importHideTimer.current = window.setTimeout(() => {
      setImportProgress(null);
      importHideTimer.current = null;
    }, 1800);
  }

  const finishDropRead = (message: string) => {
    setImportProgress({ phase: "done", done: 0, total: 0, message });
    if (importHideTimer.current !== null) {
      window.clearTimeout(importHideTimer.current);
    }
    importHideTimer.current = window.setTimeout(() => {
      setImportProgress(null);
      importHideTimer.current = null;
    }, 1800);
  };

  const importDroppedFiles = async (
    dataTransfer: DataTransfer,
    folderId?: string,
  ) => {
    if (collectingRef.current || importingRef.current) {
      pushToast("正在读取或导入素材，请稍候", "default");
      return;
    }
    collectingRef.current = true;
    if (importHideTimer.current !== null) {
      window.clearTimeout(importHideTimer.current);
      importHideTimer.current = null;
    }
    const targetFolder = folderId
      ? folders.find((folder) => folder.id === folderId)
      : null;
    const target =
      targetFolder
        ? { id: targetFolder.id, name: targetFolder.name }
        : folderId === UNCATEGORIZED_FOLDER_ID
          ? { id: UNCATEGORIZED_FOLDER_ID, name: "未分类" }
          : undefined;

    setImportProgress({
      phase: "working",
      done: 0,
      total: 0,
      message: target
        ? `正在读取文件，将导入到「${target.name}」…`
        : "正在读取拖入的文件…",
    });

    try {
      const files = await collectDroppedFiles(dataTransfer, (count) => {
        setImportProgress({
          phase: "working",
          done: 0,
          total: 0,
          message: `正在读取 ${count} 个文件…`,
        });
      });
      if (!files.length) {
        finishDropRead("没有读取到可导入的文件");
        return;
      }
      await startImport(files, target);
    } catch {
      finishDropRead("无法读取拖入的文件或文件夹");
    } finally {
      collectingRef.current = false;
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (settingsOpen) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if ((event.key === "/" && !typing) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
      if (event.key === "?" && !typing) {
        event.preventDefault();
        setHelpOpen(true);
      }
      if (event.key === "Escape" && !previewId && !typing) {
        setSelectedIds(new Set());
        setSelectedAssetId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewId, settingsOpen]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.items ?? [])
        .filter((item) => item.type.startsWith("image/"))
        .map((item) => item.getAsFile())
        .filter((file): file is File => Boolean(file));
      if (files.length) {
        event.preventDefault();
        void startImport(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, folders]);

  useEffect(() => {
    if (selectedAssetId && !filteredAssets.some((asset) => asset.id === selectedAssetId)) {
      setSelectedAssetId(null);
    }
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (filteredAssets.some((asset) => asset.id === id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredAssets]);

  const changeTheme = (next: Theme) => {
    themeExplicit.current = true;
    setTheme(next);
  };

  const changeDefaultView = (next: ViewMode) => {
    setView(next);
    try {
      localStorage.setItem("cgo.defaultView", next);
    } catch {
      /* storage may be unavailable */
    }
  };

  const changeFiltersOnStart = (value: boolean) => {
    setFiltersOnStart(value);
    setFiltersOpen(value);
    try {
      localStorage.setItem("cgo.filtersOnStart", String(value));
    } catch {
      /* storage may be unavailable */
    }
  };

  const changeCloseAction = async (action: CloseAction) => {
    setCloseAction(action);
    try {
      const saved = await window.cgo?.setCloseAction(action);
      if (saved) setCloseAction(saved);
    } catch {
      pushToast("关闭行为保存失败", "warn");
    }
  };

  const resetPreferences = () => {
    changeDefaultView("grid");
    changeFiltersOnStart(false);
    setSettingsOpen(false);
    try {
      localStorage.removeItem("musebox.theme");
    } catch {
      /* storage may be unavailable */
    }
    themeExplicit.current = false;
    setTheme(
      window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark",
    );
    void changeCloseAction("ask");
    pushToast("已恢复默认偏好", "success");
  };

  const sidebarOpen = sidebarPinned || sidebarHover;
  const scopeLabel = crumbs[crumbs.length - 1]?.label ?? "素材库";
  const tagTotal = new Set(visibleAssets.flatMap((asset) => asset.tags)).size;
  const statusCount =
    scope.kind === "tags" ? `${tagTotal} 个标签` : `${filteredAssets.length} 项素材`;

  return (
    <div
      className={cn("app", infoOpen && "info-open")}
      onDragEnter={(event) => {
        if (!isExternalImageDrag(event.dataTransfer)) return;
        dragDepth.current += 1;
        setDragKind(
          event.dataTransfer.types.includes("Files") ? "files" : "browser",
        );
        setDragActive(true);
      }}
      onDragOver={(event) => {
        if (!isExternalImageDrag(event.dataTransfer)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        dragDepth.current -= 1;
        if (dragDepth.current <= 0) {
          dragDepth.current = 0;
          setDragActive(false);
        }
      }}
      onDrop={(event) => {
        const external = isExternalImageDrag(event.dataTransfer);
        event.preventDefault();
        dragDepth.current = 0;
        setDragActive(false);
        if (external) {
          const hasDroppedFiles =
            event.dataTransfer.files.length > 0 ||
            Array.from(event.dataTransfer.items).some(
              (item) => item.kind === "file",
            );
          if (hasDroppedFiles) {
            void importDroppedFiles(event.dataTransfer);
          } else {
            void importBrowserImage(event.dataTransfer);
          }
        }
      }}
    >
      <Sidebar
        folders={folders}
        assets={visibleAssets}
        deletedCount={trashAssets.length}
        recentCount={recentAssets.length}
        totalCount={visibleAssets.length}
        tagCount={tagLibrary.length}
        smartFolders={smartFolders}
        filters={effectiveFilters}
        scope={scope}
        open={sidebarOpen}
        pinned={sidebarPinned}
        onHover={setSidebarHover}
        onTogglePin={() => setSidebarPinned((value) => !value)}
        onScope={handleScope}
        onOpenSettings={() => setSettingsOpen(true)}
        onNewFolder={openNewFolder}
        onFolderContext={openFolderMenu}
        onDropAssets={moveAssetsToFolder}
        onExternalDrop={(folderId, dataTransfer) =>
          void importDroppedFiles(dataTransfer, folderId)
        }
        onDropFolder={moveFolder}
        onNewSmartFolder={() => setSmartDialogOpen(true)}
        onSmartContext={openSmartMenu}
        onTrashContext={openTrashMenu}
      />

      <div className="workspace">
        <TopBar
          crumbs={crumbs}
          query={searchInput}
          onQuery={(value) => {
            setSearchInput(value);
          }}
          searchRef={searchRef}
          onImport={() => importInputRef.current?.click()}
          onToggleInfo={() => setInfoOpen((value) => !value)}
          infoOpen={infoOpen}
          onBack={goBack}
          onForward={goForward}
          canBack={cursor > 0}
          canForward={cursor < history.length - 1}
          zoom={zoom}
          onZoom={setZoom}
          theme={theme}
          onToggleTheme={() => changeTheme(theme === "dark" ? "light" : "dark")}
          count={scope.kind === "tags" ? visibleAssets.length : filteredAssets.length}
          filtersOpen={filtersOpen}
          activeFilterCount={activeFilterCount}
          onToggleFilters={() => setFiltersOpen((value) => !value)}
          sort={sort}
          onSort={setSort}
          view={view}
          onView={setView}
        />

        <div className="workspace-body">
          {filtersOpen && (
            <FilterSidebar
              filters={filters}
              assets={visibleAssets}
              folders={folders}
              activeCount={activeFilterCount}
              onFilters={handleFilters}
              onClearAll={clearAll}
              onClose={() => setFiltersOpen(false)}
            />
          )}
          <div className="content" ref={contentRef}>
          {scope.kind === "tags" ? (
            <TagView
              assets={visibleAssets}
              tags={tagLibrary}
              onPickTag={pickTag}
              onCreateTag={createTag}
              onDeleteTag={requestDeleteTag}
              query={keyword}
            />
          ) : (
            <>
              {scope.kind === "random" && (
                <div className="content-note">
                  <span>
                    <Icon name="shuffle" size={14} /> 随机漫游 · 每次进入换一批
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setRandomSeed((seed) => seed + 1)}
                  >
                    换一批
                  </button>
                </div>
              )}

              {showFolders && (
                <FolderGrid
                  folders={folders}
                  assets={visibleAssets}
                  parentId={scope.kind === "folder" ? scope.id : null}
                  onOpen={(id) => navigate({ kind: "folder", id })}
                  onContextMenu={openFolderMenu}
                  onDropAssets={moveAssetsToFolder}
                  onExternalDrop={(folderId, dataTransfer) =>
                    void importDroppedFiles(dataTransfer, folderId)
                  }
                  onDropFolder={(dragId, targetId) =>
                    moveFolder(dragId, targetId, "inside")
                  }
                />
              )}

              {showFolders &&
                (nestedActive ? filteredAssets.length : directAssets.length) > 0 && (
                  <div className="content-subhead">
                    <span>
                      {nestedActive ? "包含子文件夹的素材" : "本文件夹素材"}
                    </span>
                    <span>
                      {nestedActive ? filteredAssets.length : directAssets.length}
                    </span>
                  </div>
                )}

              {assetsToShow.length > 0 ? (
                <AssetGrid
                  assets={assetsToShow}
                  view={view}
                  zoom={zoom}
                  selectedIds={selectedIds}
                  scope={scope}
                  onSelect={handleSelect}
                  onCheck={checkAsset}
                  onCheckAll={checkAllAssets}
                  onOpen={openPreview}
                  onContextMenu={openAssetMenu}
                  onDragStart={startAssetDrag}
                  onStar={toggleStar}
                  onRestore={restoreAsset}
                  onPurge={purgeAsset}
                />
              ) : (
                !showFolders && (
                  <div className="empty">
                    <span className="empty-ico">
                      <Icon name="image" size={22} />
                    </span>
                    <b>
                      {scope.kind === "trash"
                        ? "回收站是空的"
                        : scope.kind === "recent"
                          ? "还没有最近使用的素材"
                          : scope.kind === "uncategorized"
                            ? "没有未分类素材"
                            : scope.kind === "untagged"
                              ? "没有未标签素材"
                              : filterActive
                                ? "没有匹配的素材"
                                : "这里还没有素材"}
                    </b>
                    <p>
                      {filterActive
                        ? "换个筛选条件，或者清除全部条件再看看。"
                        : scope.kind === "trash"
                          ? "删除的素材会先进入这里，30 天内可恢复。"
                          : scope.kind === "uncategorized"
                            ? "所有素材都已经放入文件夹。"
                            : scope.kind === "untagged"
                              ? "所有素材都已经添加标签。"
                              : "把图片拖进窗口，或点击右上角「导入」开始。"}
                    </p>
                    {filterActive && (
                      <button type="button" className="btn btn-soft" onClick={clearAll}>
                        清除筛选
                      </button>
                    )}
                  </div>
                )
              )}
            </>
          )}
          </div>

          <BackToTopButton
            onClick={() =>
              contentRef.current?.scrollTo({ top: 0, behavior: "smooth" })
            }
          />
        </div>

        {importProgress && <ImportProgressBar progress={importProgress} />}

        <footer className="statusbar">
          <span className="status-item status-scope">
            <Icon name="folder" size={12} />
            {scopeLabel}
          </span>
          <span className="status-item">{statusCount}</span>
          <span className="status-spacer" />
          <span className="status-hint">
            <kbd>/</kbd> 搜索
          </span>
          <span className="status-hint">
            <kbd>Space</kbd> 预览
          </span>
          <span className="status-hint">
            <kbd>←</kbd>
            <kbd>→</kbd> 翻图
          </span>
          <span className="status-local">
            <Icon name="check" size={11} />
            仅本机 · 不上传
          </span>
          <button
            type="button"
            className="status-help"
            onClick={() => setHelpOpen(true)}
            aria-label="帮助与快捷键"
            title="帮助与快捷键（?）"
          >
            ?
          </button>
        </footer>
      </div>

      <InfoPanel
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        scope={scope}
        folders={folders}
        assets={visibleAssets}
        tagLibrary={tagLibrary}
        smartFolders={smartFolders}
        selected={selectedAsset}
        selectedAssets={selectedAssets}
        trashCount={trashAssets.length}
        resultCount={filteredAssets.length}
        onBulkStar={bulkStar}
        onBulkTrash={bulkTrash}
        onBulkRestore={bulkRestore}
        onOpenFolder={(id) => navigate({ kind: "folder", id })}
        onPreview={openPreview}
        onStar={toggleStar}
        onRate={rateAsset}
        onUpdateTags={updateAssetTags}
        onUpdateNote={updateAssetNote}
        onUpdateFolderDescription={updateFolderDescription}
        onDeleteAsset={deleteAssetFromPanel}
        onDeleteFolder={requestDeleteFolder}
        onFilterColor={filterByColor}
        onFilterTag={filterByTag}
        onInfo={(text) => pushToast(text)}
      />

      {previewAsset && (
        <PreviewModal
          assets={filteredAssets.length ? filteredAssets : assetsToShow}
          asset={previewAsset}
          onClose={() => setPreviewId(null)}
          onNavigate={navigatePreview}
          onStar={toggleStar}
          onRate={rateAsset}
        />
      )}

      <input
        ref={importInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) void startImport(files);
        }}
      />

      <NewFolderDialog
        open={newFolderOpen}
        mode="create"
        title={newFolderTitle}
        description={newFolderDescription}
        parentName={newFolderParentName}
        existingNames={newFolderExistingNames}
        onClose={closeNewFolder}
        onCreate={createFolder}
      />

      <NewFolderDialog
        open={Boolean(renameFolder)}
        mode="rename"
        title="重命名文件夹"
        description="修改名称不会移动素材、标签或封面。"
        parentName={renameFolder?.name ?? ""}
        initialName={renameFolder?.name ?? ""}
        existingNames={
          renameFolder
            ? folders
                .filter(
                  (folder) =>
                    folder.parentId === renameFolder.parentId &&
                    folder.id !== renameFolder.id,
                )
                .map((folder) => folder.name)
            : []
        }
        onClose={() => setRenameFolder(null)}
        onRename={renameFolderAction}
      />

      {smartMenu && (
        <ContextMenu
          x={smartMenu.x}
          y={smartMenu.y}
          onClose={() => setSmartMenu(null)}
        >
          <ContextMenuLabel>{smartMenu.smart.name}</ContextMenuLabel>
          <ContextMenuItem
            label="打开智能文件夹"
            icon="sparkles"
            onClick={() => {
              const smart = smartMenu.smart;
              setSmartMenu(null);
              navigate({ kind: "smart", id: smart.id });
            }}
          />
          <ContextMenuSeparator />
          <ContextMenuItem
            label="删除智能文件夹"
            icon="trash"
            danger
            onClick={() => requestDeleteSmart(smartMenu.smart)}
          />
        </ContextMenu>
      )}

      {folderMenu && (
        <ContextMenu
          x={folderMenu.x}
          y={folderMenu.y}
          onClose={() => setFolderMenu(null)}
        >
          <ContextMenuItem
            label="创建子文件夹"
            icon="plus"
            onClick={() => {
              const folder = folderMenu.folder;
              setFolderMenu(null);
              openNewFolder(folder.id);
            }}
          />
          <ContextMenuItem
            label="重命名"
            icon="pencil"
            onClick={() => {
              const folder = folderMenu.folder;
              setFolderMenu(null);
              setRenameFolder(folder);
            }}
          />
          <ContextMenuSeparator />
          <ContextMenuLabel>文件夹颜色</ContextMenuLabel>
          <div className="ctx-swatches">
            {FOLDER_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={cn(
                  "ctx-swatch",
                  folderMenu.folder.color === color && "is-on",
                )}
                style={{ background: color }}
                aria-label={`文件夹颜色 ${color}`}
                onClick={() => setFolderColor(folderMenu.folder, color)}
              />
            ))}
          </div>
          <ContextMenuSeparator />
          <ContextMenuItem
            label="按名称排列文件夹"
            icon="sort"
            disabled={childrenOf(folders, folderMenu.folder.id).length < 2}
            onClick={() => sortFolderSiblings(folderMenu.folder)}
          />
          <ContextMenuItem
            label="在父文件夹显示子文件夹内容"
            icon="panel"
            checked={nestedFolders.has(folderMenu.folder.id)}
            onClick={() => toggleNestedFolder(folderMenu.folder.id)}
          />
          <ContextMenuSeparator />
          <ContextMenuItem
            label="删除文件夹"
            icon="trash"
            danger
            onClick={() => requestDeleteFolder(folderMenu.folder)}
          />
        </ContextMenu>
      )}

      {trashMenu && (
        <ContextMenu
          x={trashMenu.x}
          y={trashMenu.y}
          onClose={() => setTrashMenu(null)}
        >
          <ContextMenuItem
            label={`还原全部图片${trashAssets.length ? `（${trashAssets.length}）` : ""}`}
            icon="restore"
            disabled={trashAssets.length === 0}
            onClick={restoreAllTrash}
          />
          <ContextMenuSeparator />
          <ContextMenuItem
            label="清空回收站"
            icon="trash"
            danger
            disabled={trashAssets.length === 0}
            onClick={requestEmptyTrash}
          />
        </ContextMenu>
      )}

      {assetMenu && (
        <ContextMenu
          x={assetMenu.x}
          y={assetMenu.y}
          onClose={() => setAssetMenu(null)}
        >
          <ContextMenuLabel>
            {assetMenuMulti ? `${assetMenuItems.length} 项素材` : assetMenu.asset.name}
          </ContextMenuLabel>
          {!assetMenuMulti && (
            <ContextMenuItem
              label="打开预览"
              icon="eye"
              onClick={() => {
                const asset = assetMenu.asset;
                setAssetMenu(null);
                openPreview(asset);
              }}
            />
          )}
          {scope.kind !== "trash" && (
            <ContextMenuItem
              label={assetMenuAllStarred ? "取消收藏" : "收藏"}
              icon="heart"
              onClick={() => setMenuStarred(!assetMenuAllStarred)}
            />
          )}
          <ContextMenuSeparator />
          {!assetMenuMulti && scope.kind !== "trash" && (
            <ContextMenuItem
              label="重命名"
              icon="pencil"
              onClick={() => {
                const asset = assetMenu.asset;
                setAssetMenu(null);
                setRenameAsset(asset);
              }}
            />
          )}
          {scope.kind !== "trash" && (
            <ContextMenuItem
              label="创建副本"
              icon="copy"
              onClick={() => duplicateAssets(assetMenuItems)}
            />
          )}
          <ContextMenuItem
            label="复制名称"
            icon="file"
            onClick={() => void copyAssetNames(assetMenuItems)}
          />
          {scope.kind !== "trash" && (
            <ContextMenuItem
              label="移动到文件夹…"
              icon="folder"
              onClick={() => {
                setAssetMenu(null);
                setMoveAssets(assetMenuItems);
              }}
            />
          )}
          {!assetMenuMulti && scope.kind !== "trash" && (
            <ContextMenuItem
              label="下载"
              icon="download"
              onClick={() => downloadAsset(assetMenu.asset)}
            />
          )}
          {!assetMenuMulti && (
            <ContextMenuItem
              label="在文件资源管理器中打开"
              icon="folder-open"
              onClick={() => void revealAssetInExplorer(assetMenu.asset)}
            />
          )}
          <ContextMenuSeparator />
          {scope.kind === "trash" ? (
            <>
              <ContextMenuItem
                label="恢复"
                icon="restore"
                onClick={restoreMenuAssets}
              />
              <ContextMenuItem
                label="彻底删除…"
                icon="trash"
                danger
                onClick={requestPurgeAssets}
              />
            </>
          ) : (
            <ContextMenuItem
              label="移入回收站"
              icon="trash"
              danger
              onClick={trashMenuAssets}
            />
          )}
        </ContextMenu>
      )}

      {settingsOpen && (
        <SettingsPage
          theme={theme}
          view={view}
          filtersOnStart={filtersOnStart}
          closeAction={closeAction}
          folderCount={folders.length}
          assetCount={visibleAssets.length}
          onTheme={changeTheme}
          onView={changeDefaultView}
          onFiltersOnStart={changeFiltersOnStart}
          onCloseAction={(action) => void changeCloseAction(action)}
          onReset={resetPreferences}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <SmartFolderDialog
        open={smartDialogOpen}
        initialFilters={filters}
        assets={visibleAssets}
        folders={folders}
        existingNames={smartFolders.map((smart) => smart.name)}
        onClose={() => setSmartDialogOpen(false)}
        onCreate={createSmartFolder}
      />

      <RenameAssetDialog
        asset={renameAsset}
        onClose={() => setRenameAsset(null)}
        onRename={renameAssetAction}
      />

      <MoveAssetsDialog
        assets={moveAssets}
        folders={folders}
        onClose={() => setMoveAssets(null)}
        onMove={moveSelectedAssets}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel={confirmState?.confirmLabel ?? "确认"}
        tone={confirmState?.tone}
        onClose={() => setConfirmState(null)}
        onConfirm={() => {
          confirmState?.onConfirm();
          setConfirmState(null);
        }}
      />

      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />

      {dragActive && (
        <div className="drop-overlay">
          <div className="drop-card">
            <span className="drop-ico">
              <Icon name="upload" size={26} />
            </span>
            <b>
              {dragKind === "browser"
                ? "松手导入网页图片"
                : `松手导入到「${importTargetName}」`}
            </b>
            <span>
              {dragKind === "browser"
                ? "会尝试下载图片副本并添加到库中"
                : "支持多个文件或整个文件夹，会复制到库中"}
            </span>
          </div>
        </div>
      )}

      <Toasts
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((toast) => toast.id !== id))}
      />
      <span className="sr-only" aria-live="polite">
        当前显示 {filteredAssets.length} 项素材
      </span>
    </div>
  );
}
