import { useEffect, useRef, useState } from "react";
import type { Asset } from "@/lib/types";
import { Icon } from "./icons";

interface RenameAssetDialogProps {
  asset: Asset | null;
  onClose: () => void;
  onRename: (name: string) => void;
}

export function RenameAssetDialog({ asset, onClose, onRename }: RenameAssetDialogProps) {
  const [name, setName] = useState(asset?.name ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!asset) return;
    setName(asset.name);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [asset]);

  useEffect(() => {
    if (!asset) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [asset, onClose]);

  if (!asset) return null;
  const trimmed = name.trim();
  const valid = trimmed.length > 0;

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        className="modal modal-narrow"
        role="dialog"
        aria-modal="true"
        aria-label="重命名素材"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onRename(trimmed);
        }}
      >
        <header className="modal-head">
          <div>
            <h2>重命名素材</h2>
            <p>只修改素材名称，不会改变原文件或所在文件夹。</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="x" size={17} />
          </button>
        </header>
        <div className="modal-body">
          <label className="field">
            <span className="field-label">素材名称</span>
            <input
              ref={inputRef}
              className="text-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：霓虹背面"
              maxLength={60}
              spellCheck={false}
            />
          </label>
          <p className="field-hint">当前名称：{asset.name}</p>
        </div>
        <footer className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            <Icon name="check" size={14} />
            保存
          </button>
        </footer>
      </form>
    </div>
  );
}
