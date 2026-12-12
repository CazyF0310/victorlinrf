import { Fragment, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import type { Asset, Folder, Scope, SmartFolder } from "@/lib/types";
import {
  coverForFolder,
  folderPath,
  folderStats,
  RATIO_LABEL,
  tagColor,
} from "@/lib/library";
import {
  formatBytes,
  formatDateTime,
  formatDimensions,
  megapixels,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";
import { CircleActionButton } from "./CircleActionButton";
import { InfoDropdownCard } from "./InfoDropdownCard";
import { PaletteCard } from "./PaletteCard";

interface InfoPanelProps {
  open: boolean;
  onClose: () => void;
  scope: Scope;
  folders: Folder[];
  assets: Asset[];
  tagLibrary: string[];
  smartFolders: SmartFolder[];
  selected: Asset | null;
  selectedAssets: Asset[];
  trashCount: number;
  resultCount: number;
  onBulkStar: () => void;
  onBulkTrash: () => void;
  onBulkRestore: () => void;
  onOpenFolder: (id: string) => void;
  onPreview: (asset: Asset) => void;
  onStar: (asset: Asset) => void;
  onRate: (asset: Asset, rating: number) => void;
  onUpdateTags: (asset: Asset, tags: string[]) => void;
  onUpdateNote: (asset: Asset, note: string) => void;
  onUpdateFolderDescription: (folder: Folder, description: string) => void;
  onDeleteAsset: (asset: Asset) => void;
  onDeleteFolder: (folder: Folder) => void;
  onFilterColor: (hex: string) => void;
  onFilterTag: (tag: string) => void;
  onInfo: (text: string) => void;
}

// From Uiverse.io by PriyanshuGupta28 - https://uiverse.io/PriyanshuGupta28/swift-chipmunk-76
// MIT License, Copyright (c) PriyanshuGupta28 (Priyanshu Gupta)
function StarControl({
  rating,
  onRate,
}: {
  rating: number;
  onRate: (rating: number) => void;
}) {
  return (
    <div className="star-control">
      <div className="info-rating" role="radiogroup" aria-label="评分">
        {[5, 4, 3, 2, 1].map((value) => (
          <Fragment key={value}>
            <input
              type="radio"
              id={`info-star-${value}`}
              name="info-rating"
              value={value}
              checked={rating === value}
              onChange={() => onRate(value)}
              aria-label={`${value} 星`}
            />
            <label htmlFor={`info-star-${value}`} title={`${value} 星`} />
          </Fragment>
        ))}
      </div>
      <span className="star-value">{rating > 0 ? `${rating} 星` : "未评分"}</span>
    </div>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="info-row">
      <span className="info-label">{label}</span>
      <span className="info-value">{children}</span>
    </div>
  );
}

function TagChips({
  tags,
  onFilterTag,
  limit = 8,
  onEdit,
  editing = false,
}: {
  tags: string[];
  onFilterTag: (tag: string) => void;
  limit?: number;
  onEdit?: () => void;
  editing?: boolean;
}) {
  const shown = tags.slice(0, limit);
  return (
    <div className="tag-chips">
      {shown.map((tag) => (
        <button
          key={tag}
          type="button"
          className="tag-chip"
          onClick={() => onFilterTag(tag)}
          title={`筛选标签：${tag}`}
        >
          <span className="tag-dot" style={{ background: tagColor(tag) }} />
          {tag}
        </button>
      ))}
      {tags.length > limit && <span className="tag-more">+{tags.length - limit}</span>}
      {onEdit && (
        <button
          type="button"
          className={cn("tag-plus", editing && "is-open")}
          onClick={onEdit}
          aria-label={editing ? "收起标签编辑" : "编辑标签"}
          aria-expanded={editing}
          title={editing ? "收起标签编辑" : "增加或减少标签"}
        >
          <Icon name="plus" size={12} />
        </button>
      )}
    </div>
  );
}

export function InfoPanel({
  open,
  onClose,
  scope,
  folders,
  assets,
  tagLibrary,
  smartFolders,
  selected,
  selectedAssets,
  trashCount,
  resultCount,
  onBulkStar,
  onBulkTrash,
  onBulkRestore,
  onOpenFolder,
  onPreview,
  onStar,
  onRate,
  onUpdateTags,
  onUpdateNote,
  onUpdateFolderDescription,
  onDeleteAsset,
  onDeleteFolder,
  onFilterColor,
  onFilterTag,
  onInfo,
}: InfoPanelProps) {
  const [infoWidth, setInfoWidth] = useState(() => {
    const saved = Number(window.localStorage.getItem("musebox.infoWidth"));
    return Number.isFinite(saved) && saved >= 240 ? Math.min(560, saved) : 284;
  });
  const [resizing, setResizing] = useState(false);
  const resizeRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
  } | null>(null);
  const [tagEditing, setTagEditing] = useState(false);
  const [tagDraft, setTagDraft] = useState("");

  const clampInfoWidth = (value: number) =>
    Math.min(560, Math.max(240, Math.min(value, window.innerWidth * 0.55)));

  useEffect(() => {
    window.localStorage.setItem("musebox.infoWidth", String(Math.round(infoWidth)));
  }, [infoWidth]);

  useEffect(() => {
    const onResize = () => setInfoWidth((value) => clampInfoWidth(value));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setTagEditing(false);
    setTagDraft("");
  }, [selected?.id]);

  const beginInfoResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: infoWidth,
    };
    setResizing(true);
  };

  const moveInfoResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = resizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setInfoWidth(clampInfoWidth(drag.startWidth + (drag.startX - event.clientX)));
  };

  const endInfoResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = resizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resizeRef.current = null;
    setResizing(false);
  };

  const removeTag = (tag: string) => {
    if (!selected) return;
    onUpdateTags(
      selected,
      selected.tags.filter((item) => item !== tag),
    );
  };

  const addTag = (raw: string) => {
    if (!selected) return;
    const tag = raw.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!tag || selected.tags.includes(tag)) {
      setTagDraft("");
      return;
    }
    onUpdateTags(selected, [...selected.tags, tag]);
    setTagDraft("");
  };

  const folder =
    scope.kind === "folder" ? folders.find((item) => item.id === scope.id) ?? null : null;
  const smart = scope.kind === "smart" ? smartFolders.find((item) => item.id === scope.id) ?? null : null;
  const smartConditions = smart
    ? [
        smart.filters.hue ? `颜色 · ${smart.filters.hue}` : null,
        smart.filters.ratio ? `形状 · ${RATIO_LABEL[smart.filters.ratio]}` : null,
        smart.filters.tag ? `标签 · ${smart.filters.tag}` : null,
        smart.filters.ratingMin ? `评分 · ≥ ${smart.filters.ratingMin} 星` : null,
        smart.filters.animatedOnly ? "类型 · 动图" : null,
        smart.filters.formats?.length ? `格式 · ${smart.filters.formats.join(" / ")}` : null,
      ].filter((item): item is string => Boolean(item))
    : [];

  const activeFolder = selected
    ? folders.find((item) => item.id === selected.folderId) ?? null
    : folder;
  const activeFolderCover = activeFolder
    ? coverForFolder(folders, assets, activeFolder.id)
    : assets.find((asset) => !asset.deletedAt);

  const allTags = [
    ...new Set([...tagLibrary, ...assets.flatMap((asset) => asset.tags)]),
  ];

  const multi = selectedAssets.length > 1;
  const multiBytes = selectedAssets.reduce((sum, asset) => sum + asset.bytes, 0);
  const multiAverage =
    selectedAssets.length > 0
      ? selectedAssets.reduce((sum, asset) => sum + asset.rating, 0) / selectedAssets.length
      : 0;
  const multiFormats = [...new Set(selectedAssets.map((asset) => asset.format))];
  const multiFolderNames = [
    ...new Set(
      selectedAssets
        .map((asset) => folders.find((folder) => folder.id === asset.folderId)?.name)
        .filter((name): name is string => Boolean(name)),
    ),
  ];
  const multiTagCounts = new Map<string, number>();
  selectedAssets.forEach((asset) => {
    asset.tags.forEach((tag) => multiTagCounts.set(tag, (multiTagCounts.get(tag) ?? 0) + 1));
  });
  const commonTags = [...multiTagCounts.entries()]
    .filter(([, count]) => count === selectedAssets.length)
    .map(([tag]) => tag)
    .slice(0, 8);

  return (
    <aside
      className={cn("info-panel", !open && "is-closed", resizing && "is-resizing")}
      aria-hidden={!open}
      style={{ "--info-width": `${infoWidth}px` } as CSSProperties}
    >
      <div
        className="info-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label="调整信息面板宽度"
        title="拖动调整宽度，双击复位"
        tabIndex={0}
        onPointerDown={beginInfoResize}
        onPointerMove={moveInfoResize}
        onPointerUp={endInfoResize}
        onPointerCancel={endInfoResize}
        onDoubleClick={() => setInfoWidth(284)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            setInfoWidth((value) => clampInfoWidth(value + 16));
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            setInfoWidth((value) => clampInfoWidth(value - 16));
          }
        }}
      />
      <div className="info-head">
        <span className="info-head-title">信息</span>
        <button
          type="button"
          className="icon-btn is-small"
          onClick={onClose}
          aria-label="收起信息面板"
          title="收起"
        >
          <Icon name="chevron-right" size={15} />
        </button>
      </div>

      <div className="info-scroll">
        {multi ? (
          <div className="info-body info-multi">
            <div className="info-multi-grid">
              {selectedAssets.slice(0, 4).map((asset) => (
                <img key={asset.id} src={asset.file} alt="" />
              ))}
              {selectedAssets.length > 4 && (
                <span className="info-multi-more">+{selectedAssets.length - 4}</span>
              )}
            </div>
            <h2 className="info-title">已选择 {selectedAssets.length} 项</h2>
            <p className="info-sub">
              总计 {formatBytes(multiBytes)} · 平均 {multiAverage.toFixed(1)} 星
            </p>

            <div className="info-actions">
              <button type="button" className="btn btn-soft" onClick={onBulkStar}>
                <Icon name="heart" size={14} />
                收藏全部
              </button>
              {scope.kind === "trash" ? (
                <button type="button" className="btn btn-soft" onClick={onBulkRestore}>
                  <Icon name="restore" size={14} />
                  恢复全部
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-soft is-danger"
                  onClick={onBulkTrash}
                >
                  <Icon name="trash" size={14} />
                  移入回收站
                </button>
              )}
            </div>

            <div className="info-section">
              <span className="info-section-title">共同标签</span>
              {commonTags.length > 0 ? (
                <TagChips tags={commonTags} onFilterTag={onFilterTag} limit={8} />
              ) : (
                <p className="info-desc">多个标签 —— 所选素材没有完全相同的标签。</p>
              )}
            </div>

            <div className="info-section">
              <span className="info-section-title">基本信息</span>
              <div className="info-table">
                <InfoRow label="素材数">{selectedAssets.length}</InfoRow>
                <InfoRow label="总大小">{formatBytes(multiBytes)}</InfoRow>
                <InfoRow label="格式">{multiFormats.join(" / ")}</InfoRow>
                <InfoRow label="文件夹">
                  {multiFolderNames.length > 1 ? "多个" : (multiFolderNames[0] ?? "—")}
                </InfoRow>
              </div>
            </div>

            <p className="info-multi-hint">
              右键任一已选素材可批量收藏、移动、复制或删除；切换选择后这里会更新。
            </p>
          </div>
        ) : selected ? (
          <>
            <button
              type="button"
              className="info-cover"
              onClick={() => onPreview(selected)}
              title="打开预览"
            >
              <img src={selected.file} alt={selected.name} />
              <span className="info-cover-badge">{selected.format}</span>
              <span className="info-cover-open">
                <Icon name="zoom-in" size={14} /> 预览
              </span>
            </button>
            <div className="info-body">
              <div className="info-title-block">
                <h2 className="info-title">{selected.name}</h2>
                <p className="info-sub">
                  {formatDimensions(selected)} · {megapixels(selected)} ·{" "}
                  {RATIO_LABEL[selected.ratio]}
                </p>
              </div>

              <div className="info-actions info-action-row">
                <CircleActionButton
                  icon="heart"
                  label={selected.starred ? "Favorited" : "Favorite"}
                  ariaLabel={selected.starred ? "取消收藏" : "收藏"}
                  tone="favorite"
                  active={selected.starred}
                  onClick={() => onStar(selected)}
                />
                <CircleActionButton
                  icon="eye"
                  label="Preview"
                  ariaLabel="预览"
                  tone="preview"
                  onClick={() => onPreview(selected)}
                />
                <CircleActionButton
                  icon="trash"
                  label="Delete"
                  ariaLabel={selected.deletedAt ? "永久删除素材" : "删除素材"}
                  tone="delete"
                  onClick={() => onDeleteAsset(selected)}
                />
              </div>

              <StarControl rating={selected.rating} onRate={(rating) => onRate(selected, rating)} />

              <div className="info-section">
                <span className="info-section-title">色彩</span>
                <PaletteCard
                  asset={selected}
                  onFilterColor={onFilterColor}
                  onInfo={onInfo}
                />
              </div>

              <div className="info-section">
                <span className="info-section-title">标签</span>
                <TagChips
                  tags={selected.tags}
                  onFilterTag={onFilterTag}
                  onEdit={() => setTagEditing((value) => !value)}
                  editing={tagEditing}
                />
                {tagEditing && (
                  <div className="tag-editor">
                    <div className="tag-editor-current">
                      {selected.tags.length === 0 && (
                        <span className="tag-editor-empty">暂无标签</span>
                      )}
                      {selected.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          className="tag-edit-chip"
                          onClick={() => removeTag(tag)}
                          title={`移除标签：${tag}`}
                        >
                          <span className="tag-dot" style={{ background: tagColor(tag) }} />
                          {tag}
                          <Icon name="x" size={10} />
                        </button>
                      ))}
                    </div>
                    <div className="tag-editor-input">
                      <input
                        value={tagDraft}
                        onChange={(event) => setTagDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            addTag(tagDraft);
                          }
                          if (event.key === "Escape") {
                            setTagEditing(false);
                            setTagDraft("");
                          }
                        }}
                        placeholder="输入新标签…"
                        aria-label="输入新标签"
                        maxLength={24}
                      />
                      <button
                        type="button"
                        className="tag-editor-add"
                        onClick={() => addTag(tagDraft)}
                        disabled={!tagDraft.trim()}
                      >
                        添加
                      </button>
                    </div>
                    {allTags.some((tag) => !selected.tags.includes(tag)) && (
                      <div className="tag-suggestions">
                        {allTags
                          .filter((tag) => !selected.tags.includes(tag))
                          .slice(0, 10)
                          .map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => addTag(tag)}
                            >
                              <Icon name="plus" size={10} />
                              {tag}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="info-section">
                <InfoDropdownCard
                  rows={[
                    { label: "尺寸", value: formatDimensions(selected) },
                    { label: "比例", value: RATIO_LABEL[selected.ratio] },
                    {
                      label: "格式",
                      value: `${selected.format}${selected.animated ? " · 动图" : ""}`,
                    },
                    { label: "文件大小", value: formatBytes(selected.bytes) },
                    { label: "导入时间", value: formatDateTime(selected.importedAt) },
                    {
                      label: "来源",
                      value: selected.sourceUrl ? (
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => onInfo("原型中不打开外部链接")}
                        >
                          查看来源 <Icon name="external" size={11} />
                        </button>
                      ) : (
                        "本地导入"
                      ),
                    },
                    {
                      label: "重复文件",
                      value:
                        selected.duplicateCount > 0
                          ? `${selected.duplicateCount} 个相似`
                          : "无",
                    },
                  ]}
                />
              </div>

              {activeFolder && (
                <div className="info-section">
                  <span className="info-section-title">所在文件夹</span>
                  <button
                    type="button"
                    className="folder-link"
                    onClick={() => onOpenFolder(activeFolder.id)}
                  >
                    <Icon name="folder" size={14} />
                    {activeFolder.name}
                    <Icon name="chevron-right" size={13} />
                  </button>
                </div>
              )}

              {selected && !activeFolder && (
                <div className="info-section">
                  <span className="info-section-title">所在文件夹</span>
                  <div className="folder-link is-static">
                    <Icon name="file" size={14} />
                    未分类
                  </div>
                </div>
              )}

              <div className="info-section">
                <span className="info-section-title">描述</span>
                <textarea
                  className="info-note-input"
                  value={selected.note}
                  onChange={(event) => onUpdateNote(selected, event.target.value)}
                  placeholder="这张素材还没有备注。给图片写一句来源或用法，下次更容易想起它。"
                  rows={3}
                  maxLength={500}
                  aria-label="素材描述"
                />
              </div>
            </div>
          </>
        ) : folder ? (
          <>
            {activeFolderCover && (
              <div className="info-cover">
                <img src={activeFolderCover.file} alt="" />
                <span className="info-cover-badge">封面</span>
              </div>
            )}
            <div className="info-body">
              <div className="info-title-block">
                <h2 className="info-title">{folder.name}</h2>
                <p className="info-sub">
                  {folderStats(assets, folders, folder.id).count} 个文件 ·{" "}
                  {folderStats(assets, folders, folder.id).subfolders} 个子文件夹
                </p>
              </div>

              <div className="info-actions info-action-row is-single">
                <CircleActionButton
                  icon="trash"
                  label="Delete"
                  ariaLabel="删除文件夹"
                  tone="delete"
                  onClick={() => onDeleteFolder(folder)}
                />
              </div>

              <div className="info-section">
                <InfoDropdownCard
                  rows={[
                    {
                      label: "文件数",
                      value: folderStats(assets, folders, folder.id).count,
                    },
                    {
                      label: "子文件夹",
                      value: folderStats(assets, folders, folder.id).subfolders,
                    },
                    {
                      label: "路径",
                      value: folderPath(folders, folder.id)
                        .map((item) => item.name)
                        .join(" / "),
                    },
                  ]}
                />
              </div>

              <div className="info-section">
                <span className="info-section-title">常用标签</span>
                <TagChips
                  tags={[
                    ...new Set(
                      assets
                        .filter((asset) =>
                          folderPath(folders, asset.folderId).some(
                            (item) => item.id === folder.id,
                          ),
                        )
                        .flatMap((asset) => asset.tags),
                    ),
                  ].slice(0, 10)}
                  onFilterTag={onFilterTag}
                  limit={10}
                />
              </div>

              <div className="info-section">
                <span className="info-section-title">描述</span>
                <textarea
                  className="info-note-input"
                  value={folder.description}
                  onChange={(event) =>
                    onUpdateFolderDescription(folder, event.target.value)
                  }
                  placeholder="给这个文件夹写一句说明，方便以后查找。"
                  rows={3}
                  maxLength={500}
                  aria-label="文件夹描述"
                />
              </div>
            </div>
          </>
        ) : smart ? (
          <div className="info-body info-overview">
            <div className="info-overview-mark">
              <span className="smart-mark">
                <Icon name="sparkles" size={18} />
              </span>
              <div>
                <b>智能文件夹</b>
                <small>保存的筛选条件</small>
              </div>
            </div>
            <h2 className="info-title">{smart.name}</h2>
            <p className="info-sub">当前命中 {resultCount} 项</p>
            <p className="info-desc">{smart.description}</p>

            <div className="info-section">
              <span className="info-section-title">筛选条件</span>
              <div className="tag-chips">
                {smartConditions.map((condition) => (
                  <span key={condition} className="condition-chip">
                    {condition}
                  </span>
                ))}
              </div>
            </div>

            <div className="info-section">
              <span className="info-section-title">说明</span>
              <p className="info-desc">
                在顶部筛选栏修改任意条件，结果会实时更新；智能文件夹保存的条件本身不会被改动。
              </p>
            </div>
          </div>
        ) : (
          <div className="info-body info-overview">
            <h2 className="info-title">
              {scope.kind === "all"
                ? "全部素材"
                : scope.kind === "recent"
                  ? "最近使用"
                  : scope.kind === "random"
                    ? "随机漫游"
                    : scope.kind === "trash"
                      ? "回收站"
                      : scope.kind === "tags"
                        ? "标签管理"
                        : scope.kind === "uncategorized"
                          ? "未分类"
                          : scope.kind === "untagged"
                            ? "未标签"
                            : "素材库"}
            </h2>
            <p className="info-desc">
              {scope.kind === "uncategorized"
                ? "这些素材还没有放入文件夹。"
                : scope.kind === "untagged"
                  ? "这些素材还没有添加任何标签。"
                  : "所有素材只存在本机磁盘。原型使用本地生成的演示封面，不上传、不联网。"}
            </p>
            <div className="info-section">
              <span className="info-section-title">库概览</span>
              <div className="info-table">
                <InfoRow label="素材总数">
                  {assets.filter((asset) => !asset.deletedAt).length}
                </InfoRow>
                <InfoRow label="文件夹">{folders.length}</InfoRow>
                <InfoRow label="标签">{allTags.length}</InfoRow>
                <InfoRow label="回收站">{trashCount}</InfoRow>
              </div>
            </div>
            <div className="info-section">
              <span className="info-section-title">常用标签</span>
              <TagChips tags={allTags} onFilterTag={onFilterTag} limit={12} />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
