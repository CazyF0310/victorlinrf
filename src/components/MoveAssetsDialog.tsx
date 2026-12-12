import { useEffect, useState } from "react";
import type { Asset, Folder } from "@/lib/types";
import { folderPath } from "@/lib/library";
import { Icon } from "./icons";

interface MoveAssetsDialogProps {
  assets: Asset[] | null;
  folders: Folder[];
  onClose: () => void;
  onMove: (folderId: string) => void;
}

export function MoveAssetsDialog({ assets, folders, onClose, onMove }: MoveAssetsDialogProps) {
  const [target, setTarget] = useState(assets?.[0]?.folderId ?? "");

  useEffect(() => {
    if (assets?.length) setTarget(assets[0].folderId);
  }, [assets]);

  useEffect(() => {
    if (!assets) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [assets, onClose]);

  if (!assets?.length) return null;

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
        aria-label="移动素材"
        onSubmit={(event) => {
          event.preventDefault();
          if (target) onMove(target);
        }}
      >
        <header className="modal-head">
          <div>
            <h2>移动 {assets.length} 项素材</h2>
            <p>选择目标文件夹，移动后原文件夹不再显示这些素材。</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="x" size={17} />
          </button>
        </header>
        <div className="modal-body">
          <label className="field">
            <span className="field-label">目标文件夹</span>
            <select
              className="select"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            >
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folderPath(folders, folder.id)
                    .map((item) => item.name)
                    .join(" / ")}
                </option>
              ))}
            </select>
          </label>
          <p className="field-hint">当前文件夹：{assets[0] ? folderPath(folders, assets[0].folderId).map((item) => item.name).join(" / ") : "—"}</p>
        </div>
        <footer className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={!target}>
            <Icon name="folder" size={14} />
            移动
          </button>
        </footer>
      </form>
    </div>
  );
}
