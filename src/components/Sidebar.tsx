import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import type { Asset, Filters, Folder, Scope, SmartFolder } from "@/lib/types";
import {
  assetsInFolder,
  childrenOf,
  folderPath,
  folderStats,
} from "@/lib/library";
import { applyFilters, isEmptyFilters } from "@/lib/format";
import { Icon } from "./icons";

interface SidebarProps {
  folders: Folder[];
  assets: Asset[];
  deletedCount: number;
  recentCount: number;
  totalCount: number;
  tagCount: number;
  smartFolders: SmartFolder[];
  filters: Filters;
  scope: Scope;
  open: boolean;
  pinned: boolean;
  onHover: (hovering: boolean) => void;
  onTogglePin: () => void;
  onScope: (scope: Scope) => void;
  onOpenSettings: () => void;
  onNewFolder: () => void;
  onFolderContext: (folder: Folder, event: MouseEvent) => void;
  onDropAssets: (folderId: string, assetIds: string[]) => void;
  onExternalDrop: (folderId: string, dataTransfer: DataTransfer) => void;
  onDropFolder: (
    dragId: string,
    targetId: string,
    position: "before" | "after" | "inside",
  ) => void;
  onNewSmartFolder: () => void;
  onSmartContext: (smart: SmartFolder, event: MouseEvent) => void;
  onTrashContext: (event: MouseEvent) => void;
}

const ASSET_DRAG_TYPE = "application/x-musebox-assets";
const FOLDER_DRAG_TYPE = "application/x-musebox-folder";

interface TreeDropState {
  id: string;
  position: "before" | "after" | "inside";
}

interface PrimaryItem {
  key: string;
  label: string;
  icon: "layers" | "clock" | "shuffle" | "tag" | "tag-x" | "trash" | "file";
  count?: number;
  hit?: number;
  scope: Scope;
  accent?: boolean;
}

export function Sidebar({
  folders,
  assets,
  deletedCount,
  recentCount,
  totalCount,
  tagCount,
  smartFolders,
  filters,
  scope,
  open,
  pinned,
  onHover,
  onTogglePin,
  onScope,
  onOpenSettings,
  onNewFolder,
  onFolderContext,
  onDropAssets,
  onExternalDrop,
  onDropFolder,
  onNewSmartFolder,
  onSmartContext,
  onTrashContext,
}: SidebarProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [dropTarget, setDropTarget] = useState<TreeDropState | null>(null);
  const [folderDrag, setFolderDrag] = useState<{ id: string; name: string } | null>(
    null,
  );
  const ghostRef = useRef<HTMLDivElement>(null);
  const ghostPointRef = useRef({ x: 0, y: 0 });
  const pointerDragRef = useRef<{
    id: string;
    name: string;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const dropTargetRef = useRef<TreeDropState | null>(null);
  const activeCardRef = useRef<HTMLElement | null>(null);
  const suppressClickRef = useRef(false);
  const onDropFolderRef = useRef(onDropFolder);
  onDropFolderRef.current = onDropFolder;

  useEffect(() => {
    const clear = () => setDropTarget(null);
    window.addEventListener("dragend", clear);
    window.addEventListener("drop", clear);
    return () => {
      window.removeEventListener("dragend", clear);
      window.removeEventListener("drop", clear);
    };
  }, []);

  useEffect(() => {
    if (scope.kind !== "folder") return;
    const path = folderPath(folders, scope.id).map((folder) => folder.id);
    setExpanded((prev) => {
      const next = new Set(prev);
      path.slice(0, -1).forEach((id) => next.add(id));
      return next;
    });
  }, [scope, folders]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = pointerDragRef.current;
      if (!drag) return;
      if (!drag.active) {
        if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) {
          return;
        }
        drag.active = true;
        suppressClickRef.current = true;
        ghostPointRef.current = { x: event.clientX, y: event.clientY };
        setFolderDrag({ id: drag.id, name: drag.name });
        document.body.classList.add("is-folder-dragging");
        window.getSelection()?.removeAllRanges();
      }

      event.preventDefault();
      ghostPointRef.current = { x: event.clientX, y: event.clientY };
      if (ghostRef.current) {
        ghostRef.current.style.transform = `translate3d(${event.clientX + 14}px, ${
          event.clientY + 12
        }px, 0)`;
      }

      const node = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-folder-id]");
      const targetId = node?.dataset.folderId;
      if (!targetId || targetId === drag.id) {
        dropTargetRef.current = null;
        setDropTarget(null);
        if (activeCardRef.current) {
          activeCardRef.current.classList.remove("is-drop-target");
          activeCardRef.current = null;
        }
        return;
      }

      const isCard = node?.classList.contains("folder-card") ?? false;
      if (isCard) {
        dropTargetRef.current = { id: targetId, position: "inside" };
        setDropTarget(null);
        if (activeCardRef.current !== node) {
          activeCardRef.current?.classList.remove("is-drop-target");
          activeCardRef.current = node;
          node?.classList.add("is-drop-target");
        }
        return;
      }

      if (activeCardRef.current) {
        activeCardRef.current.classList.remove("is-drop-target");
        activeCardRef.current = null;
      }
      const rect = node?.getBoundingClientRect();
      if (!rect) return;
      const ratio = (event.clientY - rect.top) / Math.max(rect.height, 1);
      const next: TreeDropState = {
        id: targetId,
        position: ratio < 0.26 ? "before" : ratio > 0.74 ? "after" : "inside",
      };
      dropTargetRef.current = next;
      setDropTarget((prev) =>
        prev?.id === next.id && prev.position === next.position ? prev : next,
      );
    };

    const finish = () => {
      const drag = pointerDragRef.current;
      if (!drag) return;
      const target = dropTargetRef.current;
      if (drag.active && target) {
        onDropFolderRef.current(drag.id, target.id, target.position);
        if (target.position === "inside") {
          setExpanded((prev) => new Set(prev).add(target.id));
        }
      }
      pointerDragRef.current = null;
      dropTargetRef.current = null;
      setDropTarget(null);
      setFolderDrag(null);
      activeCardRef.current?.classList.remove("is-drop-target");
      activeCardRef.current = null;
      document.body.classList.remove("is-folder-dragging");
      if (drag.active) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 150);
      }
    };

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      document.body.classList.remove("is-folder-dragging");
      activeCardRef.current?.classList.remove("is-drop-target");
      activeCardRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!folderDrag || !ghostRef.current) return;
    const { x, y } = ghostPointRef.current;
    ghostRef.current.style.transform = `translate3d(${x + 14}px, ${y + 12}px, 0)`;
  }, [folderDrag]);

  const startFolderPointerDrag = (
    node: Folder,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest(".tree-chev")) return;
    pointerDragRef.current = {
      id: node.id,
      name: node.name,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
    };
  };

  const filtersActive = !isEmptyFilters(filters);
  const recentAssets = useMemo(
    () => assets.filter((asset) => asset.lastOpenedAt),
    [assets],
  );
  const uncategorizedAssets = useMemo(
    () => {
      const known = new Set(folders.map((folder) => folder.id));
      return assets.filter(
        (asset) => !asset.deletedAt && !known.has(asset.folderId),
      );
    },
    [assets, folders],
  );
  const untaggedAssets = useMemo(
    () => assets.filter((asset) => !asset.deletedAt && asset.tags.length === 0),
    [assets],
  );

  const allHit = filtersActive ? applyFilters(assets, filters, folders).length : undefined;
  const recentHit = filtersActive
    ? applyFilters(recentAssets, filters, folders).length
    : undefined;
  const uncategorizedHit = filtersActive
    ? applyFilters(uncategorizedAssets, filters, folders).length
    : undefined;
  const untaggedHit = filtersActive
    ? applyFilters(untaggedAssets, filters, folders).length
    : undefined;

  const primary: PrimaryItem[] = [
    {
      key: "all",
      label: "全部素材",
      icon: "layers",
      count: totalCount,
      hit: allHit,
      scope: { kind: "all" },
    },
    {
      key: "uncategorized",
      label: "未分类",
      icon: "file",
      count: uncategorizedAssets.length,
      hit: uncategorizedHit,
      scope: { kind: "uncategorized" },
    },
    {
      key: "untagged",
      label: "未标签",
      icon: "tag-x",
      count: untaggedAssets.length,
      hit: untaggedHit,
      scope: { kind: "untagged" },
    },
    {
      key: "recent",
      label: "最近使用",
      icon: "clock",
      count: recentCount,
      hit: recentHit,
      scope: { kind: "recent" },
    },
    { key: "random", label: "随机漫游", icon: "shuffle", scope: { kind: "random" } },
    {
      key: "tags",
      label: "标签管理",
      icon: "tag",
      count: tagCount,
      scope: { kind: "tags" },
    },
    { key: "trash", label: "回收站", icon: "trash", count: deletedCount, scope: { kind: "trash" } },
  ];

  const isActive = (item: Scope) => {
    if (scope.kind !== item.kind) return false;
    if (scope.kind === "folder" && item.kind === "folder") return scope.id === item.id;
    if (scope.kind === "smart" && item.kind === "smart") return scope.id === item.id;
    return true;
  };

  const itemTitle = (label: string, total?: number, hit?: number) => {
    if (total === undefined) return label;
    const value = filtersActive && hit !== undefined ? `${hit} / ${total}` : `${total}`;
    return `${label} · ${value} 项`;
  };

  const addFolderLabel =
    scope.kind === "folder" ? "新建子文件夹" : "新建母文件夹";

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  function Tree({ parentId, depth }: { parentId: string | null; depth: number }) {
    const nodes = childrenOf(folders, parentId);
    return (
      <>
        {nodes.map((node) => {
          const children = childrenOf(folders, node.id);
          const isOpen = expanded.has(node.id);
          const active = scope.kind === "folder" && scope.id === node.id;
          const stats = folderStats(assets, folders, node.id);
          const hitCount = filtersActive
            ? applyFilters(assetsInFolder(assets, folders, node.id), filters, folders).length
            : undefined;
          return (
            <div key={node.id} className="tree-group">
              <button
                type="button"
                className={cn(
                  "tree-node",
                  active && "is-active",
                  folderDrag?.id === node.id && "is-dragging",
                  dropTarget?.id === node.id && `is-drop-${dropTarget.position}`,
                )}
                style={{ paddingLeft: 8 + depth * 14 }}
                data-folder-id={node.id}
                onClick={() => {
                  if (suppressClickRef.current) {
                    suppressClickRef.current = false;
                    return;
                  }
                  onScope({ kind: "folder", id: node.id });
                }}
                onPointerDown={(event) => startFolderPointerDrag(node, event)}
                onContextMenu={(event) => onFolderContext(node, event)}
                onDragOver={(event) => {
                  const folderDrag = event.dataTransfer.types.includes(FOLDER_DRAG_TYPE);
                  const assetDrag = event.dataTransfer.types.includes(ASSET_DRAG_TYPE);
                  const externalDrag = event.dataTransfer.types.includes("Files");
                  if (!folderDrag && !assetDrag && !externalDrag) return;
                  event.preventDefault();
                  event.stopPropagation();
                  event.dataTransfer.dropEffect = "move";
                  const rect = event.currentTarget.getBoundingClientRect();
                  const ratio = (event.clientY - rect.top) / rect.height;
                  const position: TreeDropState["position"] = folderDrag
                    ? ratio < 0.26
                      ? "before"
                      : ratio > 0.74
                        ? "after"
                        : "inside"
                    : "inside";
                  setDropTarget({ id: node.id, position });
                }}
                onDragLeave={(event) => {
                  if (
                    !event.currentTarget.contains(event.relatedTarget as Node | null)
                  ) {
                    setDropTarget((current) =>
                      current?.id === node.id ? null : current,
                    );
                  }
                }}
                onDrop={(event) => {
                  const assetRaw = event.dataTransfer.getData(ASSET_DRAG_TYPE);
                  const folderId = event.dataTransfer.getData(FOLDER_DRAG_TYPE);
                  const hasExternalFiles =
                    event.dataTransfer.types.includes("Files") ||
                    event.dataTransfer.files.length > 0;
                  if (!assetRaw && !folderId && !hasExternalFiles) return;
                  event.preventDefault();
                  event.stopPropagation();
                  if (!assetRaw && !folderId) {
                    onExternalDrop(node.id, event.dataTransfer);
                    setDropTarget(null);
                    return;
                  }
                  if (assetRaw) {
                    try {
                      const ids = JSON.parse(assetRaw) as string[];
                      if (Array.isArray(ids) && ids.length) onDropAssets(node.id, ids);
                    } catch {
                      /* ignore malformed drag payload */
                    }
                  } else if (folderId) {
                    const rect = event.currentTarget.getBoundingClientRect();
                    const ratio = (event.clientY - rect.top) / rect.height;
                    const position: TreeDropState["position"] =
                      ratio < 0.26
                        ? "before"
                        : ratio > 0.74
                          ? "after"
                          : "inside";
                    onDropFolder(folderId, node.id, position);
                    if (position === "inside") {
                      setExpanded((prev) => new Set(prev).add(node.id));
                    }
                  }
                  setDropTarget(null);
                }}
                title={itemTitle(node.name, stats.count, hitCount)}
              >
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label={isOpen ? "折叠" : "展开"}
                  className={cn("tree-chev", !children.length && "is-empty")}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (children.length) toggleExpand(node.id);
                  }}
                >
                  {children.length > 0 && (
                    <Icon name={isOpen ? "chevron-down" : "chevron-right"} size={13} />
                  )}
                </span>
                <Icon
                  name="folder"
                  size={19}
                  className="tree-folder"
                  style={node.color ? { color: node.color } : undefined}
                />
                <span className="tree-label">{node.name}</span>
              </button>
              {children.length > 0 && isOpen && <Tree parentId={node.id} depth={depth + 1} />}
            </div>
          );
        })}
      </>
    );
  }

  return (
    <aside
      className={cn("sidebar", open && "is-open", pinned && "is-pinned")}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocusCapture={() => onHover(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) onHover(false);
      }}
    >
      <div className="sb-head">
        <button
          type="button"
          className="sb-brand"
          onClick={onOpenSettings}
          title="设置"
          aria-label="打开设置"
        >
          <span className="sb-settings-mark">
            <Icon name="settings" size={17} />
          </span>
          <span className="sb-brand-text">
            <b>设置</b>
          </span>
        </button>
        <button
          type="button"
          className={cn("sb-pin", pinned && "is-on")}
          onClick={onTogglePin}
          aria-pressed={pinned}
          aria-label={pinned ? "收起侧边栏" : "固定侧边栏"}
          title={pinned ? "收起为图标栏" : "固定展开"}
        >
          <Icon name="pin" size={16} />
        </button>
      </div>

      <div className="sb-scroll">
        <nav className="sb-primary" aria-label="素材库导航">
          {primary.map((item) => (
            <button
              key={item.key}
              type="button"
              className={cn("sb-item", isActive(item.scope) && "is-active")}
              onClick={() => onScope(item.scope)}
              onContextMenu={item.key === "trash" ? onTrashContext : undefined}
              title={itemTitle(item.label, item.count, item.hit)}
            >
              <span className="sb-ico">
                <Icon name={item.icon} size={22} />
              </span>
              <span className="sb-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sb-section">
          <span className="sb-section-title">智能文件夹</span>
          <button
            type="button"
            className="sb-section-add"
            onClick={onNewSmartFolder}
            aria-label="新建智能文件夹"
            title="新建智能文件夹"
          >
            <Icon name="plus" size={13} />
          </button>
        </div>
        <div className="sb-smart">
          {smartFolders.map((smart) => {
            const smartCount = applyFilters(assets, smart.filters, folders).length;
            return (
              <button
                key={smart.id}
                type="button"
                className={cn(
                  "sb-item is-smart",
                  scope.kind === "smart" && scope.id === smart.id && "is-active",
                )}
                onClick={() => onScope({ kind: "smart", id: smart.id })}
                onContextMenu={(event) => onSmartContext(smart, event)}
                title={itemTitle(smart.name, smartCount)}
              >
                <span className="sb-ico">
                  <Icon name="sparkles" size={20} />
                </span>
                <span className="sb-label">{smart.name}</span>
              </button>
            );
          })}
        </div>

        <div className="sb-section">
          <span className="sb-section-title" title={`共 ${folders.length} 个文件夹`}>
            文件夹
          </span>
          <button
            type="button"
            className="sb-section-add"
            onClick={() => onNewFolder()}
            aria-label={addFolderLabel}
            title={addFolderLabel}
          >
            <Icon name="plus" size={15} />
          </button>
        </div>
        <div className="sb-tree">
          <Tree parentId={null} depth={0} />
        </div>
      </div>
      {folderDrag &&
        createPortal(
          <div className="folder-drag-ghost" ref={ghostRef}>
            <Icon name="folder" size={16} />
            <span>{folderDrag.name}</span>
          </div>,
          document.body,
        )}
    </aside>
  );
}
