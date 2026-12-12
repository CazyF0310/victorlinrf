import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { Asset } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

interface PreviewModalProps {
  assets: Asset[];
  asset: Asset | null;
  onClose: () => void;
  onNavigate: (delta: number) => void;
  onStar: (asset: Asset) => void;
  onRate: (asset: Asset, rating: number) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  panX: number;
  panY: number;
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 6;
const ZOOM_STEP = 1.25;

export function PreviewModal({
  assets,
  asset,
  onClose,
  onNavigate,
  onStar,
  onRate,
}: PreviewModalProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  const overlayRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<DragState | null>(null);
  const hideTimer = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimer.current) {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const showChrome = useCallback(() => {
    setChromeVisible(true);
    clearHideTimer();
    hideTimer.current = window.setTimeout(() => setChromeVisible(false), 2800);
  }, [clearHideTimer]);

  const keepChrome = useCallback(() => {
    setChromeVisible(true);
    clearHideTimer();
  }, [clearHideTimer]);

  useEffect(() => () => clearHideTimer(), [clearHideTimer]);

  const clampPan = useCallback((x: number, y: number, scale: number) => {
    if (scale <= 1) return { x: 0, y: 0 };
    const frame = frameRef.current;
    if (!frame) return { x: 0, y: 0 };
    const maxX = Math.max(0, (frame.offsetWidth * scale - window.innerWidth) / 2);
    const maxY = Math.max(0, (frame.offsetHeight * scale - window.innerHeight) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }, []);

  const applyZoom = useCallback(
    (nextZoom: number, cursorX: number, cursorY: number) => {
      const current = zoomRef.current;
      const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, nextZoom));
      if (Math.abs(next - current) < 0.0005) return;

      const offsetX = cursorX - window.innerWidth / 2;
      const offsetY = cursorY - window.innerHeight / 2;
      const ratio = next / current;
      let x = offsetX + ratio * (panRef.current.x - offsetX);
      let y = offsetY + ratio * (panRef.current.y - offsetY);
      if (next <= 1) {
        x = 0;
        y = 0;
      }
      const nextPan = clampPan(x, y, next);
      zoomRef.current = next;
      panRef.current = nextPan;
      setZoom(next);
      setPan(nextPan);
    },
    [clampPan],
  );

  const resetZoom = useCallback(() => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const nudgeZoom = useCallback(
    (factor: number) => {
      applyZoom(
        zoomRef.current * factor,
        window.innerWidth / 2,
        window.innerHeight / 2,
      );
      showChrome();
    },
    [applyZoom, showChrome],
  );

  useEffect(() => {
    if (!asset) return;
    resetZoom();
    dragRef.current = null;
    setDragging(false);
    showChrome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset?.id]);

  useEffect(() => {
    if (!asset) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      showChrome();
      const factor = Math.exp(-event.deltaY * 0.0015);
      applyZoom(zoomRef.current * factor, event.clientX, event.clientY);
    };
    const overlay = overlayRef.current;
    if (!overlay) return;
    overlay.addEventListener("wheel", onWheel, { passive: false });
    return () => overlay.removeEventListener("wheel", onWheel);
  }, [asset, applyZoom, showChrome]);

  useEffect(() => {
    if (!asset) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        onNavigate(1);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onNavigate(-1);
        return;
      }
      if (["1", "2", "3", "4", "5"].includes(event.key)) {
        onRate(asset, Number(event.key));
        return;
      }
      if (event.key.toLowerCase() === "f") {
        onStar(asset);
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        resetZoom();
        showChrome();
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        nudgeZoom(ZOOM_STEP);
        return;
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        nudgeZoom(1 / ZOOM_STEP);
        return;
      }
      showChrome();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [asset, onClose, onNavigate, onRate, onStar, resetZoom, nudgeZoom, showChrome]);

  useEffect(() => {
    if (!asset) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [asset]);

  useEffect(() => {
    if (!asset) return;
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [asset]);

  useEffect(() => {
    if (!asset) return;
    const nextPan = clampPan(panRef.current.x, panRef.current.y, zoomRef.current);
    panRef.current = nextPan;
    setPan(nextPan);
  }, [asset, viewport, clampPan]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (zoomRef.current <= 1) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
    };
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const nextPan = clampPan(
      drag.panX + event.clientX - drag.startX,
      drag.panY + event.clientY - drag.startY,
      zoomRef.current,
    );
    panRef.current = nextPan;
    setPan(nextPan);
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
  };

  if (!asset) return null;

  const index = assets.findIndex((item) => item.id === asset.id);
  const canPrev = index > 0;
  const canNext = index >= 0 && index < assets.length - 1;
  const compact = viewport.width <= 720;
  const marginX = compact ? 24 : 104;
  const marginY = compact ? 56 : 96;
  const aspect =
    asset.width > 0 && asset.height > 0 ? asset.width / asset.height : 1;
  const fitWidth = Math.min(
    Math.max(160, viewport.width - marginX),
    Math.max(160, viewport.height - marginY) * aspect,
  );
  const fitHeight = fitWidth / aspect;

  return (
    <div
      ref={overlayRef}
      className="pv-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`预览 ${asset.name}`}
      onPointerMove={showChrome}
    >
      <div className="pv-backdrop" onClick={onClose} />

      <div
        className={cn(
          "pv-canvas",
          zoom > 1 && "is-zoomed",
          dragging && "is-dragging",
        )}
      >
        <div
          className="pv-frame"
          ref={frameRef}
          style={{
            width: fitWidth,
            height: fitHeight,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={() => {
            resetZoom();
            showChrome();
          }}
        >
          <img
            key={asset.id}
            className="pv-image"
            src={asset.file}
            alt={asset.name}
            draggable={false}
          />
        </div>
      </div>

      <div
        className={cn("pv-chrome", chromeVisible && "is-visible")}
        onPointerEnter={keepChrome}
        onPointerLeave={showChrome}
        onFocusCapture={keepChrome}
        onBlurCapture={showChrome}
      >
        <div className="pv-top">
          <div className="pv-file">
            <span className="pv-name">{asset.name}</span>
            <span className="pv-index">
              {index + 1} / {assets.length}
            </span>
          </div>
          <div className="pv-actions">
            <button
              type="button"
              className={cn("pv-icon pv-ui", asset.starred && "is-on")}
              onClick={() => {
                onStar(asset);
                showChrome();
              }}
              aria-label={asset.starred ? "取消收藏" : "收藏"}
              title="收藏（F）"
            >
              <Icon name="heart" size={16} />
            </button>
            <button
              type="button"
              className="pv-icon pv-ui"
              onClick={onClose}
              aria-label="关闭预览"
              title="关闭（Esc）"
            >
              <Icon name="x" size={17} />
            </button>
          </div>
        </div>

        <button
          type="button"
          className="pv-nav is-prev pv-ui"
          onClick={() => onNavigate(-1)}
          disabled={!canPrev}
          aria-label="上一张"
        >
          <Icon name="chevron-left" size={20} />
        </button>
        <button
          type="button"
          className="pv-nav is-next pv-ui"
          onClick={() => onNavigate(1)}
          disabled={!canNext}
          aria-label="下一张"
        >
          <Icon name="chevron-right" size={20} />
        </button>

        <div className="pv-bottom">
          <span className="pv-hint">
            {zoom > 1 ? "滚轮缩放 · 拖动平移 · 双击复位" : "滚轮缩放 · 双击复位"}
          </span>
          <div className="pv-zoom pv-ui" onPointerEnter={keepChrome}>
            <button
              type="button"
              className="pv-zoom-btn"
              onClick={() => nudgeZoom(1 / ZOOM_STEP)}
              aria-label="缩小"
              title="缩小（-）"
              disabled={zoom <= ZOOM_MIN}
            >
              <Icon name="minus" size={14} />
            </button>
            <button
              type="button"
              className="pv-zoom-value"
              onClick={() => {
                resetZoom();
                showChrome();
              }}
              title="适应窗口（0）"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="pv-zoom-btn"
              onClick={() => nudgeZoom(ZOOM_STEP)}
              aria-label="放大"
              title="放大（+）"
              disabled={zoom >= ZOOM_MAX}
            >
              <Icon name="plus" size={14} />
            </button>
            <span className="pv-zoom-sep" />
            <button
              type="button"
              className="pv-fit"
              onClick={() => {
                resetZoom();
                showChrome();
              }}
            >
              适应
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
