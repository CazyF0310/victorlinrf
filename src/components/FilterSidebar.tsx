import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Asset, Filters, Folder, Hue, ImageFormat, Ratio } from "@/lib/types";
import {
  ALL_HUES,
  collectTags,
  folderStats,
  HUE_SWATCH,
  RATIO_LABEL,
  tagColor,
} from "@/lib/library";
import { FORMAT_OPTIONS, RATIO_OPTIONS } from "@/lib/format";
import { normalizeHexColor } from "@/lib/color";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

interface FilterSidebarProps {
  filters: Filters;
  assets: Asset[];
  folders: Folder[];
  activeCount: number;
  onFilters: (filters: Filters) => void;
  onClearAll: () => void;
  onClose: () => void;
  embedded?: boolean;
}

const SIZE_PRESETS: { key: string; label: string; next: Partial<Filters> }[] = [
  {
    key: "long-800",
    label: "长边 ≥ 800",
    next: { minLongEdge: 800, minWidth: undefined, minHeight: undefined },
  },
  {
    key: "long-2000",
    label: "长边 ≥ 2000",
    next: { minLongEdge: 2000, minWidth: undefined, minHeight: undefined },
  },
  {
    key: "wide-800",
    label: "宽 ≥ 800",
    next: { minWidth: 800, minHeight: undefined, minLongEdge: undefined },
  },
  {
    key: "tall-800",
    label: "高 ≥ 800",
    next: { minHeight: 800, minWidth: undefined, minLongEdge: undefined },
  },
  {
    key: "hd",
    label: "1920 × 1080+",
    next: { minWidth: 1920, minHeight: 1080, minLongEdge: undefined },
  },
];

function FilterSection({
  title,
  meta,
  defaultOpen = false,
  children,
}: {
  title: string;
  meta?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      className="filter-section"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <span>{title}</span>
        <span className="filter-section-tail">
          {meta && <small>{meta}</small>}
          <Icon name="chevron-down" size={12} />
        </span>
      </summary>
      <div className="filter-section-body">{children}</div>
    </details>
  );
}

export function FilterSidebar({
  filters,
  assets,
  folders,
  activeCount,
  onFilters,
  onClearAll,
  onClose,
  embedded = false,
}: FilterSidebarProps) {
  const initialColor =
    normalizeHexColor(filters.color ?? (filters.hue ? HUE_SWATCH[filters.hue] : "#4F7DFF")) ??
    "#4F7DFF";
  const [tagQuery, setTagQuery] = useState("");
  const [colorInput, setColorInput] = useState(initialColor);
  const [customColor, setCustomColor] = useState(initialColor);
  const [colorInvalid, setColorInvalid] = useState(false);

  useEffect(() => {
    const next =
      normalizeHexColor(
        filters.color ?? (filters.hue ? HUE_SWATCH[filters.hue] : "#4F7DFF"),
      ) ?? "#4F7DFF";
    setColorInput(next);
    setCustomColor(next);
    setColorInvalid(false);
  }, [filters.color, filters.hue]);

  const patch = (next: Partial<Filters>) => onFilters({ ...filters, ...next });

  const tags = useMemo(() => collectTags(assets), [assets]);
  const visibleTags = tags.filter(({ tag }) =>
    tag.toLowerCase().includes(tagQuery.trim().toLowerCase()),
  );

  const ratioCounts = useMemo(() => {
    const counts: Record<Ratio, number> = {
      landscape: 0,
      portrait: 0,
      square: 0,
      wide: 0,
    };
    for (const asset of assets) counts[asset.ratio] += 1;
    return counts;
  }, [assets]);

  const formatCounts = useMemo(() => {
    const counts = new Map<ImageFormat, number>();
    for (const asset of assets) {
      counts.set(asset.format, (counts.get(asset.format) ?? 0) + 1);
    }
    return counts;
  }, [assets]);

  const applyColor = (hex: string) => {
    const normalized = normalizeHexColor(hex);
    if (!normalized) {
      setColorInvalid(true);
      return false;
    }
    setColorInvalid(false);
    setCustomColor(normalized);
    setColorInput(normalized);
    patch({ color: normalized, hue: undefined });
    return true;
  };

  const setHue = (hue: Hue) => {
    patch({
      hue: filters.hue === hue ? undefined : hue,
      color: undefined,
    });
  };

  const setNumber = (key: "minWidth" | "minHeight", raw: string) => {
    patch({ [key]: raw ? Number(raw) : undefined });
  };

  const toggleFormat = (format: ImageFormat) => {
    const set = new Set(filters.formats ?? []);
    if (set.has(format)) set.delete(format);
    else set.add(format);
    patch({ formats: set.size ? [...set] : undefined });
  };

  return (
    <aside
      className={cn("filter-panel", embedded && "is-embedded")}
      id={embedded ? undefined : "filter-panel"}
      aria-label="筛选条件"
    >
      {!embedded && (
        <div className="filter-panel-head">
          <div className="filter-panel-title">
            <Icon name="sliders" size={15} />
            <b>筛选</b>
            {activeCount > 0 && <span className="filter-panel-count">{activeCount}</span>}
          </div>
          <button
            type="button"
            className="filter-panel-close"
            onClick={onClose}
            aria-label="收起筛选"
            title="收起筛选"
          >
            <Icon name="chevron-left" size={16} />
          </button>
        </div>
      )}

      <div className="filter-panel-scroll">
        <FilterSection title="颜色" defaultOpen meta={filters.color ? filters.color.toUpperCase() : filters.hue ?? undefined}>
          <div className="filter-swatches">
            {ALL_HUES.map((hue) => {
              const selected = !filters.color && filters.hue === hue;
              return (
                <button
                  key={hue}
                  type="button"
                  className={cn("filter-swatch", selected && "is-active")}
                  style={{ background: HUE_SWATCH[hue] }}
                  onClick={() => setHue(hue)}
                  aria-label={`颜色 ${hue}`}
                  aria-pressed={selected}
                  title={hue}
                >
                  {selected && <Icon name="check" size={11} />}
                </button>
              );
            })}
          </div>
          <div className={cn("filter-color-row", colorInvalid && "is-invalid")}>
            <input
              type="color"
              className="filter-color-input"
              value={customColor}
              onChange={(event) => applyColor(event.target.value)}
              aria-label="自定义颜色"
              title="选择自定义颜色"
            />
            <input
              className="filter-color-hex"
              value={colorInput}
              onChange={(event) => setColorInput(event.target.value)}
              onBlur={() => {
                if (colorInput.trim() === "") {
                  patch({ color: undefined, hue: undefined });
                  return;
                }
                applyColor(colorInput);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyColor(colorInput);
                }
              }}
              placeholder="#4F7DFF"
              aria-label="十六进制颜色"
            />
            <button
              type="button"
              className="filter-color-apply"
              onClick={() => applyColor(colorInput)}
            >
              应用
            </button>
          </div>
          {(filters.color || filters.hue) && (
            <button
              type="button"
              className="filter-text-button"
              onClick={() => patch({ color: undefined, hue: undefined })}
            >
              不限颜色
            </button>
          )}
        </FilterSection>

        <FilterSection
          title="标签"
          defaultOpen
          meta={filters.tag ? `已选 · ${filters.tag}` : `${tags.length} 个`}
        >
          <input
            className="filter-search"
            value={tagQuery}
            onChange={(event) => setTagQuery(event.target.value)}
            placeholder="搜索标签"
            aria-label="搜索标签"
          />
          <div className="filter-tag-list">
            {visibleTags.length ? (
              visibleTags.map(({ tag, count }) => (
                <button
                  key={tag}
                  type="button"
                  className={cn("filter-tag-row", filters.tag === tag && "is-active")}
                  onClick={() => patch({ tag: filters.tag === tag ? undefined : tag })}
                  aria-pressed={filters.tag === tag}
                >
                  <span className="tag-dot" style={{ background: tagColor(tag) }} />
                  <span className="filter-tag-name">{tag}</span>
                  <span className="filter-option-count">{count}</span>
                </button>
              ))
            ) : (
              <p className="filter-empty">没有匹配的标签</p>
            )}
          </div>
          {filters.tag && (
            <button
              type="button"
              className="filter-text-button"
              onClick={() => patch({ tag: undefined })}
            >
              清除标签
            </button>
          )}
        </FilterSection>

        <FilterSection
          title="方向"
          defaultOpen
          meta={filters.ratio ? RATIO_LABEL[filters.ratio] : undefined}
        >
          <div className="filter-option-grid">
            {RATIO_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={cn("filter-option", filters.ratio === option.value && "is-active")}
                onClick={() =>
                  patch({
                    ratio: filters.ratio === option.value ? undefined : option.value,
                  })
                }
                aria-pressed={filters.ratio === option.value}
              >
                <span className="filter-option-glyph">{option.glyph}</span>
                <span>{option.label}</span>
                <span className="filter-option-count">{ratioCounts[option.value]}</span>
              </button>
            ))}
          </div>
        </FilterSection>

        <FilterSection
          title="评分"
          defaultOpen
          meta={filters.ratingMin ? `≥ ${filters.ratingMin} 星` : undefined}
        >
          <div className="filter-rating-row">
            {[1, 2, 3, 4, 5].map((rating) => (
              <button
                key={rating}
                type="button"
                className={cn("filter-rating", filters.ratingMin === rating && "is-active")}
                onClick={() =>
                  patch({ ratingMin: filters.ratingMin === rating ? undefined : rating })
                }
                aria-pressed={filters.ratingMin === rating}
                title={`${rating} 星及以上`}
              >
                {rating}★
              </button>
            ))}
          </div>
        </FilterSection>

        <FilterSection
          title="文件类型"
          meta={filters.formats?.length ? `${filters.formats.length} 种` : undefined}
        >
          <div className="filter-format-row">
            {FORMAT_OPTIONS.map((format) => (
              <button
                key={format}
                type="button"
                className={cn("filter-format", filters.formats?.includes(format) && "is-active")}
                onClick={() => toggleFormat(format)}
                aria-pressed={Boolean(filters.formats?.includes(format))}
              >
                {format}
                <span>{formatCounts.get(format) ?? 0}</span>
              </button>
            ))}
          </div>
        </FilterSection>

        <FilterSection title="文件夹" meta={filters.folderId ? "已选" : undefined}>
          <select
            className="filter-select"
            value={filters.folderId ?? ""}
            onChange={(event) =>
              patch({ folderId: event.target.value || undefined })
            }
            aria-label="按文件夹筛选"
          >
            <option value="">全部文件夹</option>
            {folders
              .map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}（{folderStats(assets, folders, folder.id).count}）
                </option>
              ))}
          </select>
        </FilterSection>

        <FilterSection title="分辨率" meta={filters.minWidth || filters.minHeight || filters.minLongEdge ? "已设置" : undefined}>
          <div className="filter-size-inputs">
            <label>
              <span>最小宽</span>
              <input
                type="number"
                min={1}
                step={100}
                value={filters.minWidth ?? ""}
                placeholder="不限"
                onChange={(event) => setNumber("minWidth", event.target.value)}
              />
            </label>
            <label>
              <span>最小高</span>
              <input
                type="number"
                min={1}
                step={100}
                value={filters.minHeight ?? ""}
                placeholder="不限"
                onChange={(event) => setNumber("minHeight", event.target.value)}
              />
            </label>
          </div>
          <div className="filter-presets">
            {SIZE_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className={cn(
                  "filter-preset",
                  Object.entries(preset.next).every(([key, value]) =>
                    value === undefined
                      ? filters[key as keyof Filters] === undefined
                      : filters[key as keyof Filters] === value,
                  ) && "is-active",
                )}
                onClick={() => patch(preset.next)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          {(filters.minWidth || filters.minHeight || filters.minLongEdge) && (
            <button
              type="button"
              className="filter-text-button"
              onClick={() =>
                patch({
                  minWidth: undefined,
                  minHeight: undefined,
                  minLongEdge: undefined,
                })
              }
            >
              清除尺寸
            </button>
          )}
        </FilterSection>

        <FilterSection
          title="更多条件"
          meta={
            filters.animatedOnly || filters.duplicatesOnly || filters.minBytes
              ? "已设置"
              : undefined
          }
        >
          <label className="filter-check-row">
            <input
              type="checkbox"
              checked={Boolean(filters.animatedOnly)}
              onChange={(event) => patch({ animatedOnly: event.target.checked || undefined })}
            />
            <span>仅动图</span>
          </label>
          <label className="filter-check-row">
            <input
              type="checkbox"
              checked={Boolean(filters.duplicatesOnly)}
              onChange={(event) =>
                patch({ duplicatesOnly: event.target.checked || undefined })
              }
            />
            <span>存在重复文件</span>
          </label>
          <label className="filter-check-row">
            <input
              type="checkbox"
              checked={Boolean(filters.minBytes)}
              onChange={(event) =>
                patch({ minBytes: event.target.checked ? 2_000_000 : undefined })
              }
            />
            <span>文件大小 ≥ 2 MB</span>
          </label>
        </FilterSection>
      </div>

      {!embedded && (
        <div className="filter-panel-foot">
          <button
            type="button"
            className="filter-foot-clear"
            onClick={onClearAll}
            disabled={activeCount === 0}
          >
            清除全部
          </button>
          <button type="button" className="filter-foot-done" onClick={onClose}>
            完成
          </button>
        </div>
      )}
    </aside>
  );
}
