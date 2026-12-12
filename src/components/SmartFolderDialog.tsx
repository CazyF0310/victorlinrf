import { useEffect, useState } from "react";
import type { Asset, Filters, Folder } from "@/lib/types";
import { isEmptyFilters } from "@/lib/format";
import { FilterSidebar } from "./FilterSidebar";
import { Icon } from "./icons";

interface SmartFolderDialogProps {
  open: boolean;
  initialFilters: Filters;
  assets: Asset[];
  folders: Folder[];
  existingNames: string[];
  onClose: () => void;
  onCreate: (name: string, description: string, filters: Filters) => void;
}

function countFilters(filters: Filters): number {
  return [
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
}

export function SmartFolderDialog({
  open,
  initialFilters,
  assets,
  folders,
  existingNames,
  onClose,
  onCreate,
}: SmartFolderDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [filters, setFilters] = useState<Filters>({});
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName("");
    setDescription("");
    setFilters({ ...initialFilters });
    setError("");
  }, [open, initialFilters]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeCount = countFilters(filters);

  const submit = () => {
    const trimmed = name.trim().slice(0, 32);
    if (!trimmed) {
      setError("请输入智能文件夹名称");
      return;
    }
    if (existingNames.some((item) => item === trimmed)) {
      setError("已有同名智能文件夹");
      return;
    }
    if (isEmptyFilters(filters)) {
      setError("请至少设置一个筛选条件");
      return;
    }
    onCreate(
      trimmed,
      description.trim().slice(0, 180) || "由筛选条件自动收集素材。",
      filters,
    );
  };

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal smart-folder-modal"
        role="dialog"
        aria-modal="true"
        aria-label="新建智能文件夹"
      >
        <header className="modal-head">
          <div>
            <h2>新建智能文件夹</h2>
            <p className="smart-folder-sub">用筛选条件定义，素材会自动归类。</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="x" size={17} />
          </button>
        </header>

        <div className="modal-body smart-folder-body">
          <div className="smart-folder-fields">
            <label className="smart-field">
              <span>名称</span>
              <input
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError("");
                }}
                placeholder="例如：蓝色竖版海报"
                maxLength={32}
                autoFocus
              />
            </label>
            <label className="smart-field">
              <span>描述</span>
              <input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="可选：说明这个智能文件夹收集什么"
                maxLength={180}
              />
            </label>
          </div>

          <div className="smart-filter-head">
            <span>筛选条件</span>
            <small>{activeCount > 0 ? `${activeCount} 项条件` : "至少选择一项"}</small>
          </div>

          <div className="smart-filter-builder">
            <FilterSidebar
              embedded
              filters={filters}
              assets={assets}
              folders={folders}
              activeCount={activeCount}
              onFilters={setFilters}
              onClearAll={() => setFilters({})}
              onClose={() => undefined}
            />
          </div>

          {error && <p className="smart-folder-error">{error}</p>}
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" onClick={submit}>
            创建智能文件夹
          </button>
        </footer>
      </div>
    </div>
  );
}
