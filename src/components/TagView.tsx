import { useMemo, useState } from "react";
import type { Asset } from "@/lib/types";
import { collectTags, tagColor } from "@/lib/library";
import { Icon } from "./icons";
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
} from "./ContextMenu";

interface TagViewProps {
  assets: Asset[];
  tags: string[];
  onPickTag: (tag: string) => void;
  onCreateTag: (tag: string) => boolean;
  onDeleteTag: (tag: string) => void;
  query?: string;
}

export function TagView({
  assets,
  tags,
  onPickTag,
  onCreateTag,
  onDeleteTag,
  query = "",
}: TagViewProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [menu, setMenu] = useState<{ tag: string; x: number; y: number } | null>(
    null,
  );

  const allTags = useMemo(() => {
    const counts = new Map(collectTags(assets).map(({ tag, count }) => [tag, count]));
    return tags
      .map((tag) => ({ tag, count: counts.get(tag) ?? 0 }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh-CN"));
  }, [assets, tags]);

  const visibleTags = query
    ? allTags.filter(({ tag }) => tag.toLowerCase().includes(query.toLowerCase()))
    : allTags;

  const submit = () => {
    const tag = draft.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!tag) {
      setError("请输入标签名称");
      return;
    }
    if (allTags.some((item) => item.tag === tag)) {
      setError("这个标签已经存在");
      return;
    }
    if (!onCreateTag(tag)) {
      setError("标签创建失败");
      return;
    }
    setDraft("");
    setError("");
    setAdding(false);
  };

  return (
    <div className="tag-view">
      <div className="tag-view-head">
        <div>
          <h2>标签管理</h2>
          <p>
            {query ? `匹配「${query}」的标签 · ` : ""}
            共 {visibleTags.length} 个标签。点一个标签查看素材，右键可删除。
          </p>
        </div>
        <div className="tag-view-tools">
          <span className="tag-view-count">
            <Icon name="tag" size={15} />
            {assets.length} 项素材
          </span>
          <button
            type="button"
            className="tag-add-btn"
            onClick={() => {
              setAdding((value) => !value);
              setError("");
            }}
            aria-expanded={adding}
          >
            <Icon name="plus" size={13} />
            新建标签
          </button>
        </div>
      </div>

      {adding && (
        <form
          className="tag-add-form"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <input
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setError("");
            }}
            placeholder="输入标签名称，最多 24 个字"
            maxLength={24}
            autoFocus
            aria-label="新标签名称"
          />
          <button type="submit" className="tag-add-submit">
            添加
          </button>
          <button
            type="button"
            className="tag-add-cancel"
            onClick={() => {
              setAdding(false);
              setDraft("");
              setError("");
            }}
          >
            取消
          </button>
          {error && <span className="tag-add-error">{error}</span>}
        </form>
      )}

      <div className="tag-grid">
        {visibleTags.map(({ tag, count }) => {
          const samples = assets
            .filter((asset) => asset.tags.includes(tag))
            .slice(0, 3);
          return (
            <button
              key={tag}
              type="button"
              className="tag-card"
              onClick={() => onPickTag(tag)}
              onContextMenu={(event) => {
                event.preventDefault();
                setMenu({ tag, x: event.clientX, y: event.clientY });
              }}
              title={`查看标签「${tag}」 · 右键管理`}
            >
              <span className="tag-card-top">
                <span className="tag-dot" style={{ background: tagColor(tag) }} />
                <b>{tag}</b>
                <span className="tag-card-count">{count}</span>
              </span>
              <span className="tag-card-thumbs">
                {samples.map((asset) => (
                  <img key={asset.id} src={asset.file} alt="" loading="lazy" />
                ))}
                {samples.length === 0 && (
                  <span className="tag-card-empty">暂无素材</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {visibleTags.length === 0 && (
        <div className="tag-empty">
          <Icon name="tag" size={22} />
          <b>{query ? "没有匹配的标签" : "还没有标签"}</b>
          <p>{query ? "换个关键词试试。" : "点击「新建标签」创建第一个标签。"}</p>
        </div>
      )}

      {menu && (
        <ContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <ContextMenuLabel>{menu.tag}</ContextMenuLabel>
          <ContextMenuItem
            label="查看素材"
            icon="image"
            onClick={() => {
              const tag = menu.tag;
              setMenu(null);
              onPickTag(tag);
            }}
          />
          <ContextMenuSeparator />
          <ContextMenuItem
            label="删除标签"
            icon="trash"
            danger
            onClick={() => {
              const tag = menu.tag;
              setMenu(null);
              onDeleteTag(tag);
            }}
          />
        </ContextMenu>
      )}
    </div>
  );
}
