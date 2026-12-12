import type { RefObject } from "react";
import type { SortKey, Theme, ViewMode } from "@/lib/types";
import { SORT_OPTIONS } from "@/lib/format";
import { GooeySearch } from "./GooeySearch";
import { Popover, PopoverHeader, PopoverRow } from "./Popover";
import { Icon } from "./icons";
import { cn } from "@/lib/utils";

interface Crumb {
  label: string;
  onClick?: () => void;
}

interface TopBarProps {
  crumbs: Crumb[];
  query: string;
  onQuery: (value: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  onImport: () => void;
  onToggleInfo: () => void;
  infoOpen: boolean;
  onBack: () => void;
  onForward: () => void;
  canBack: boolean;
  canForward: boolean;
  zoom: number;
  onZoom: (zoom: number) => void;
  theme: Theme;
  onToggleTheme: () => void;
  count: number;
  filtersOpen: boolean;
  activeFilterCount: number;
  onToggleFilters: () => void;
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  view: ViewMode;
  onView: (view: ViewMode) => void;
}

export function TopBar({
  crumbs,
  query,
  onQuery,
  searchRef,
  onImport,
  onToggleInfo,
  infoOpen,
  onBack,
  onForward,
  canBack,
  canForward,
  zoom,
  onZoom,
  theme,
  onToggleTheme,
  count,
  filtersOpen,
  activeFilterCount,
  onToggleFilters,
  sort,
  onSort,
  view,
  onView,
}: TopBarProps) {
  const sortLabel =
    SORT_OPTIONS.find((option) => option.value === sort)?.label ?? "导入时间";
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="nav-arrows">
          <button
            type="button"
            className="icon-btn"
            onClick={onBack}
            disabled={!canBack}
            aria-label="后退"
            title="后退"
          >
            <Icon name="arrow-left" size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onForward}
            disabled={!canForward}
            aria-label="前进"
            title="前进"
          >
            <Icon name="arrow-right" size={17} />
          </button>
        </div>
        <div className="crumbs" aria-label="位置">
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <span key={`${crumb.label}-${index}`} className="crumb-wrap">
                {index > 0 && <span className="crumb-sep">/</span>}
                <button
                  type="button"
                  className={cn("crumb", last && "is-current")}
                  onClick={crumb.onClick}
                  disabled={!crumb.onClick}
                >
                  {crumb.label}
                </button>
              </span>
            );
          })}
        </div>
      </div>

      <div className="topbar-right">
        <div className="topbar-tools" aria-label="筛选与视图">
          <button
            type="button"
            className={cn("tool-btn filter-toggle", filtersOpen && "is-open")}
            onClick={onToggleFilters}
            aria-label={filtersOpen ? "收起筛选面板" : "打开筛选面板"}
            aria-expanded={filtersOpen}
            aria-controls="filter-panel"
            title={filtersOpen ? "收起筛选面板" : "打开筛选面板"}
          >
            <Icon name="sliders" size={15} className="tb-tool-ico" />
            {activeFilterCount > 0 && (
              <span className="filter-toggle-count">{activeFilterCount}</span>
            )}
          </button>

          <span className="topbar-count">
            <b>{count}</b>
            <span>项</span>
          </span>

          <Popover
            label={`排序 · ${sortLabel}`}
            width={176}
            align="end"
            trigger={() => <Icon name="sort" size={15} className="tb-tool-ico" />}
          >
            {(close) => (
              <>
                <PopoverHeader>
                  <span>排序方式</span>
                </PopoverHeader>
                {SORT_OPTIONS.map((option) => (
                  <PopoverRow
                    key={option.value}
                    selected={sort === option.value}
                    onClick={() => {
                      onSort(option.value);
                      close();
                    }}
                  >
                    <span className="pop-row-label">{option.label}</span>
                  </PopoverRow>
                ))}
              </>
            )}
          </Popover>

          <div className="seg topbar-seg" role="group" aria-label="视图切换">
            <button
              type="button"
              className={cn(view === "grid" && "is-active")}
              onClick={() => onView("grid")}
              aria-label="网格视图"
              aria-pressed={view === "grid"}
              title="网格视图"
            >
              <Icon name="grid" size={14} />
            </button>
            <button
              type="button"
              className={cn(view === "waterfall" && "is-active")}
              onClick={() => onView("waterfall")}
              aria-label="瀑布流视图"
              aria-pressed={view === "waterfall"}
              title="瀑布流视图"
            >
              <Icon name="waterfall" size={14} />
            </button>
            <button
              type="button"
              className={cn(view === "adaptive" && "is-active")}
              onClick={() => onView("adaptive")}
              aria-label="自适应布局"
              aria-pressed={view === "adaptive"}
              title="自适应布局"
            >
              <Icon name="adaptive" size={14} />
            </button>
            <button
              type="button"
              className={cn(view === "list" && "is-active")}
              onClick={() => onView("list")}
              aria-label="列表视图"
              aria-pressed={view === "list"}
              title="列表视图"
            >
              <Icon name="list" size={14} />
            </button>
          </div>
        </div>

        <div className="zoom topbar-zoom" title="缩略图大小">
          <Icon name="image" size={13} className="zoom-ico" />
          <input
            type="range"
            min={140}
            max={236}
            step={6}
            value={zoom}
            onChange={(event) => onZoom(Number(event.target.value))}
            aria-label="缩略图大小"
          />
        </div>

        <GooeySearch value={query} onChange={onQuery} inputRef={searchRef} />

        <button
          type="button"
          className="icon-btn theme-btn"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}
          title={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}
        >
          <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
        </button>

        <button
          type="button"
          className={cn("icon-btn", infoOpen && "is-active")}
          onClick={onToggleInfo}
          aria-label="信息面板"
          aria-pressed={infoOpen}
          title="信息面板"
        >
          <Icon name="panel" size={17} />
        </button>

        <button type="button" className="btn btn-primary" onClick={onImport}>
          <Icon name="plus" size={15} />
          导入
        </button>
      </div>
    </header>
  );
}
