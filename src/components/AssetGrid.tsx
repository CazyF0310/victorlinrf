import { useLayoutEffect, useRef, useState } from "react";
import type {
  CSSProperties,
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
} from "react";
import type { Asset, Scope, ViewMode } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  formatBytes,
  formatDate,
  formatDimensions,
} from "@/lib/format";
import { Icon } from "./icons";
import { ListCheckbox } from "./ListCheckbox";
import { HeartCheckbox } from "./HeartCheckbox";

interface SelectEvent {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
}

interface AssetGridProps {
  assets: Asset[];
  view: ViewMode;
  zoom: number;
  selectedIds: Set<string>;
  scope: Scope;
  onSelect: (asset: Asset, event: SelectEvent) => void;
  onCheck: (asset: Asset, checked: boolean) => void;
  onCheckAll: (checked: boolean, assets: Asset[]) => void;
  onOpen: (asset: Asset) => void;
  onContextMenu: (asset: Asset, event: ReactMouseEvent) => void;
  onDragStart: (asset: Asset, event: ReactDragEvent<HTMLElement>) => void;
  onStar: (asset: Asset) => void;
  onRestore?: (asset: Asset) => void;
  onPurge?: (asset: Asset) => void;
}

function StarRow({ rating }: { rating: number }) {
  return (
    <span className="star-row" aria-label={`评分 ${rating} 星`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Icon
          key={index}
          name="star"
          size={11}
          className={index < rating ? "star-on" : "star-off"}
        />
      ))}
    </span>
  );
}

export function AssetGrid({
  assets,
  view,
  zoom,
  selectedIds,
  scope,
  onSelect,
  onCheck,
  onCheckAll,
  onOpen,
  onContextMenu,
  onDragStart,
  onStar,
  onRestore,
  onPurge,
}: AssetGridProps) {
  const trashMode = scope.kind === "trash";
  const controlScale = Math.max(0.86, Math.min(1.5, zoom / 158));
  const gridStyle = {
    "--thumb-min": `${zoom}px`,
    "--control-scale": controlScale,
  } as CSSProperties;
  const gridRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<HTMLSpanElement>(null);
  const lastCardRef = useRef<HTMLElement | null>(null);
  const [gridWidth, setGridWidth] = useState(0);

  const placeHover = (card: HTMLElement | null, visible = true) => {
    const grid = gridRef.current;
    const hover = hoverRef.current;
    if (!grid || !hover || !card) return;
    const gridRect = grid.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    hover.style.width = `${cardRect.width + 10}px`;
    hover.style.height = `${cardRect.height + 10}px`;
    hover.style.transform = `translate3d(${cardRect.left - gridRect.left - 5}px, ${
      cardRect.top - gridRect.top - 5
    }px, 0)`;
    hover.style.opacity = visible ? "1" : "0";
  };

  useLayoutEffect(() => {
    if (view === "list") return;
    const grid = gridRef.current;
    if (!grid) return;
    const first = grid.querySelector<HTMLElement>(".asset-card");
    lastCardRef.current = first;
    const update = () => {
      setGridWidth(grid.clientWidth);
      placeHover(lastCardRef.current, false);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(grid);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, assets.length, zoom]);

  if (view === "list") {
    const allSelected = assets.length > 0 && assets.every((asset) => selectedIds.has(asset.id));
    const someSelected = assets.some((asset) => selectedIds.has(asset.id));
    return (
      <div className={cn("asset-list", trashMode && "is-trash")}>
        <div className="asset-list-head">
          <span className="row-check">
            <ListCheckbox
              checked={allSelected}
              mixed={someSelected && !allSelected}
              onChange={(checked) => onCheckAll(checked, assets)}
              label="全选当前列表"
            />
          </span>
          <span />
          <span>名称</span>
          <span>尺寸</span>
          <span>格式</span>
          <span>大小</span>
          <span>评分</span>
          <span>导入时间</span>
          <span />
        </div>
        {assets.map((asset) => {
          const selected = selectedIds.has(asset.id);
          return (
            <div
              key={asset.id}
              role="button"
              tabIndex={0}
              className={cn("asset-row", selected && "is-selected", asset.deletedAt && "is-deleted")}
              onClick={(event) => {
                onSelect(asset, event);
              }}
              onContextMenu={(event) => onContextMenu(asset, event)}
              draggable={!trashMode}
              onDragStart={(event) => {
                event.currentTarget.classList.add("is-dragging");
                onDragStart(asset, event);
              }}
              onDragEnd={(event) => {
                event.currentTarget.classList.remove("is-dragging");
              }}
              onDoubleClick={() => {
                onOpen(asset);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpen(asset);
                }
              }}
            >
              <span className="row-check">
                <ListCheckbox
                  checked={selected}
                  onChange={(checked) => onCheck(asset, checked)}
                  label={`${selected ? "取消选择" : "选择"} ${asset.name}`}
                />
              </span>
              <span className="row-thumb">
                <img
                  src={asset.file}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  data-asset-id={asset.id}
                />
              </span>
              <span className="row-name">
                <b>{asset.name}</b>
                <small>
                  {asset.animated ? "动图 · " : ""}
                  {asset.tags.slice(0, 2).join(" · ")}
                </small>
              </span>
              <span className="row-mono">{formatDimensions(asset)}</span>
              <span>
                <span className="fmt">{asset.format}</span>
              </span>
              <span className="row-mono">{formatBytes(asset.bytes)}</span>
              <span>
                <StarRow rating={asset.rating} />
              </span>
              <span className="row-mono">{formatDate(asset.importedAt)}</span>
              <span className="row-actions">
                {trashMode ? (
                  <>
                    <button
                      type="button"
                      className="row-action"
                      onClick={(event) => {
                        event.stopPropagation();
                        onRestore?.(asset);
                      }}
                      aria-label="恢复"
                      title="恢复"
                    >
                      <Icon name="restore" size={14} />
                    </button>
                    <button
                      type="button"
                      className="row-action is-danger"
                      onClick={(event) => {
                        event.stopPropagation();
                        onPurge?.(asset);
                      }}
                      aria-label="彻底删除"
                      title="彻底删除"
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className={cn("row-action", asset.starred && "is-starred")}
                    onClick={(event) => {
                      event.stopPropagation();
                      onStar(asset);
                    }}
                    aria-label="收藏"
                    title="收藏"
                  >
                    <Icon name="heart" size={14} />
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
    );
  }


  const cardGap = 12;
  const effectiveWidth = gridWidth || 900;
  const aspectFor = (asset: Asset) =>
    Math.min(2.4, Math.max(0.55, asset.width / asset.height));

  const columnCount = Math.max(
    1,
    Math.floor((effectiveWidth + cardGap) / (zoom + cardGap)),
  );
  const columnWidth = Math.max(
    80,
    (effectiveWidth - cardGap * (columnCount - 1)) / columnCount,
  );
  const waterfallColumns: Asset[][] = Array.from(
    { length: columnCount },
    () => [],
  );
  const waterfallHeights = Array.from({ length: columnCount }, () => 0);
  for (const asset of assets) {
    const estimatedHeight = columnWidth / aspectFor(asset) + 24;
    let target = 0;
    for (let index = 1; index < waterfallHeights.length; index += 1) {
      if (waterfallHeights[index] < waterfallHeights[target]) target = index;
    }
    waterfallColumns[target].push(asset);
    waterfallHeights[target] += estimatedHeight + 18;
  }

  const targetThumb = Math.max(96, Math.round(zoom * 0.72));
  const adaptiveRows: {
    items: { asset: Asset; aspect: number }[];
    thumbHeight: number;
  }[] = [];
  let adaptiveRow: { asset: Asset; aspect: number }[] = [];
  let adaptiveAspect = 0;
  const closeAdaptiveRow = (stretch: boolean) => {
    if (!adaptiveRow.length) return;
    const available = effectiveWidth - cardGap * (adaptiveRow.length - 1);
    const height = stretch
      ? Math.min(targetThumb * 1.5, Math.max(84, available / adaptiveAspect))
      : targetThumb;
    adaptiveRows.push({
      items: adaptiveRow,
      thumbHeight: Math.round(height),
    });
    adaptiveRow = [];
    adaptiveAspect = 0;
  };
  for (const asset of assets) {
    const aspect = aspectFor(asset);
    adaptiveRow.push({ asset, aspect });
    adaptiveAspect += aspect;
    if (
      adaptiveAspect * targetThumb + cardGap * (adaptiveRow.length - 1) >=
      effectiveWidth
    ) {
      closeAdaptiveRow(true);
    }
  }
  closeAdaptiveRow(false);

  const renderCard = (asset: Asset, extraStyle?: CSSProperties) => {
    const selected = selectedIds.has(asset.id);
    return (
      <div
        key={asset.id}
        role="button"
        tabIndex={0}
        className={cn(
          "asset-card",
          selected && "is-selected",
          asset.deletedAt && "is-deleted",
        )}
        style={extraStyle}
        onPointerEnter={(event) => {
          lastCardRef.current = event.currentTarget;
          placeHover(event.currentTarget);
        }}
        onFocus={(event) => {
          lastCardRef.current = event.currentTarget;
          placeHover(event.currentTarget);
        }}
        onClick={(event) => {
          onSelect(asset, event);
        }}
        onContextMenu={(event) => onContextMenu(asset, event)}
        draggable={!trashMode}
        onDragStart={(event) => {
          event.currentTarget.classList.add("is-dragging");
          onDragStart(asset, event);
        }}
        onDragEnd={(event) => {
          event.currentTarget.classList.remove("is-dragging");
        }}
        onDoubleClick={() => {
          onOpen(asset);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen(asset);
          }
        }}
        title={asset.name}
      >
        <span className="asset-thumb">
          <img
            src={asset.file}
            alt={asset.name}
            loading="lazy"
            draggable={false}
            data-asset-id={asset.id}
          />
          <span className="asset-thumb-shade" />
          <span className="asset-badges">
            {asset.animated && <span className="badge badge-live">动图</span>}
            {(asset.format === "PSD" || asset.format === "SVG") && (
              <span className="badge">{asset.format}</span>
            )}
            {asset.duplicateCount > 0 && (
              <span
                className="badge badge-dup"
                title={`${asset.duplicateCount} 个重复文件`}
              >
                <Icon name="layers" size={10} /> {asset.duplicateCount + 1}
              </span>
            )}
          </span>
          <ListCheckbox
            className={cn("asset-check", selected && "is-on")}
            checked={selected}
            onChange={(checked) => onCheck(asset, checked)}
            label={`${selected ? "取消选择" : "选择"} ${asset.name}`}
          />
          {trashMode ? (
            <span className="asset-trash-actions">
              <button
                type="button"
                className="thumb-action"
                onClick={(event) => {
                  event.stopPropagation();
                  onRestore?.(asset);
                }}
                title="恢复"
                aria-label="恢复"
              >
                <Icon name="restore" size={14} />
              </button>
              <button
                type="button"
                className="thumb-action is-danger"
                onClick={(event) => {
                  event.stopPropagation();
                  onPurge?.(asset);
                }}
                title="彻底删除"
                aria-label="彻底删除"
              >
                <Icon name="trash" size={14} />
              </button>
            </span>
          ) : (
            <HeartCheckbox
              checked={asset.starred}
              onChange={() => onStar(asset)}
              label={asset.starred ? "取消收藏" : "收藏"}
            />
          )}
        </span>
        <span className="asset-name">{asset.name}</span>
      </div>
    );
  };

  if (view === "waterfall") {
    return (
      <div
        ref={gridRef}
        className={cn("asset-grid is-waterfall", trashMode && "is-trash")}
        style={gridStyle}
        onPointerLeave={() => {
          if (hoverRef.current) hoverRef.current.style.opacity = "0";
        }}
      >
        <span ref={hoverRef} className="asset-hover" aria-hidden="true" />
        <div
          className="masonry"
          style={{
            gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
          }}
        >
          {waterfallColumns.map((column, columnIndex) => (
            <div className="masonry-column" key={columnIndex}>
              {column.map((asset) =>
                renderCard(asset, {
                  "--asset-aspect": aspectFor(asset),
                } as CSSProperties),
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === "adaptive") {
    return (
      <div
        ref={gridRef}
        className={cn("asset-grid is-adaptive", trashMode && "is-trash")}
        style={gridStyle}
        onPointerLeave={() => {
          if (hoverRef.current) hoverRef.current.style.opacity = "0";
        }}
      >
        <span ref={hoverRef} className="asset-hover" aria-hidden="true" />
        <div className="adaptive-rows">
          {adaptiveRows.map((row, rowIndex) => (
            <div className="adaptive-row" key={rowIndex}>
              {row.items.map(({ asset, aspect }) =>
                renderCard(asset, {
                  width: `${Math.max(54, Math.round(aspect * row.thumbHeight))}px`,
                  "--thumb-height": `${row.thumbHeight}px`,
                } as CSSProperties),
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={gridRef}
      className={cn("asset-grid", trashMode && "is-trash")}
      style={gridStyle}
      onPointerLeave={() => {
        if (hoverRef.current) hoverRef.current.style.opacity = "0";
      }}
    >
      <span ref={hoverRef} className="asset-hover" aria-hidden="true" />
      {assets.map((asset) => renderCard(asset))}
    </div>
  );
}
