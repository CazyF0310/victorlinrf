import { useEffect, useRef, useState } from "react";
import type { Folder, ImportedFile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

export interface ImportOutcome {
  entries: { name: string; status: "done" | "error"; reason?: string; assetId?: string }[];
  added: number;
}

interface ImportDialogProps {
  open: boolean;
  folders: Folder[];
  initialFiles: File[];
  defaultFolderId: string;
  onClose: () => void;
  onImport: (files: File[], folderId: string) => Promise<ImportOutcome>;
}

export function ImportDialog({
  open,
  folders,
  initialFiles,
  defaultFolderId,
  onClose,
  onImport,
}: ImportDialogProps) {
  const [target, setTarget] = useState(defaultFolderId);
  const [phase, setPhase] = useState<"idle" | "working" | "done">("idle");
  const [entries, setEntries] = useState<ImportedFile[]>([]);
  const [added, setAdded] = useState(0);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const startedFor = useRef<string | null>(null);

  useEffect(() => {
    if (open) setTarget(defaultFolderId);
  }, [open, defaultFolderId]);

  const runImport = async (files: File[], folderId: string = target) => {
    if (!files.length) return;
    setTarget(folderId);
    setPhase("working");
    setEntries(
      files.map((file, index) => ({
        id: `${file.name}-${index}`,
        name: file.name,
        status: "reading",
      })),
    );
    const outcome = await onImport(files, folderId);
    setEntries(
      outcome.entries.map((entry, index) => ({
        id: `${entry.name}-${index}`,
        name: entry.name,
        status: entry.status,
        reason: entry.reason,
        assetId: entry.assetId,
      })),
    );
    setAdded(outcome.added);
    setPhase("done");
  };

  useEffect(() => {
    if (!open || !initialFiles.length) return;
    const signature = initialFiles
      .map((file) => `${file.name}:${file.size}:${file.lastModified}`)
      .join("|");
    if (startedFor.current === signature) return;
    startedFor.current = signature;
    void runImport(initialFiles, defaultFolderId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFiles]);

  useEffect(() => {
    if (!open) {
      startedFor.current = null;
      setPhase("idle");
      setEntries([]);
      setAdded(0);
      setDragging(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && phase !== "working") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, phase, onClose]);

  if (!open) return null;

  const handleFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    const list = Array.from(files);
    if (list.length) void runImport(list);
  };

  const folderOptions = folders;

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && phase !== "working") onClose();
      }}
    >
      <div className="modal import-modal" role="dialog" aria-modal="true" aria-label="导入素材">
        <header className="modal-head">
          <div>
            <h2>导入素材</h2>
            <p>本地处理，不上传。支持 JPG / PNG / WebP / GIF / SVG。</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="关闭"
            disabled={phase === "working"}
          >
            <Icon name="x" size={17} />
          </button>
        </header>

        <div className="import-target">
          <span className="import-target-label">
            <Icon name="folder" size={15} />
            导入到
          </span>
          <select
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            className="select"
            disabled={phase === "working"}
          >
            {folderOptions.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </div>

        {phase === "idle" && (
          <div
            className={cn("dropzone", dragging && "is-dragging")}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFiles(event.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
            }}
          >
            <span className="dropzone-icon">
              <Icon name="upload" size={22} />
            </span>
            <b>把图片拖到这里</b>
            <span>或点击选择文件 · 也可以直接 Ctrl/Cmd+V 粘贴截图</span>
            <input
              ref={inputRef}
              type="file"
              accept="image/*,.svg"
              multiple
              hidden
              onChange={(event) => {
                handleFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </div>
        )}

        {phase !== "idle" && (
          <>
            <div className="import-progress">
              <div className="import-progress-bar">
                <i
                  style={{
                    width:
                      phase === "done"
                        ? "100%"
                        : `${Math.min(92, 24 + entries.length * 6)}%`,
                  }}
                />
              </div>
              <span>
                {phase === "working" ? "正在生成缩略图…" : `已导入 ${added} 项`}
              </span>
            </div>
            <div className="import-list">
              {entries.map((entry) => (
                <div key={entry.id} className={cn("import-entry", entry.status)}>
                  <span className="import-entry-ico">
                    <Icon
                      name={entry.status === "error" ? "alert" : entry.status === "done" ? "check" : "clock"}
                      size={14}
                    />
                  </span>
                  <span className="import-entry-name">{entry.name}</span>
                  <span className="import-entry-status">
                    {entry.status === "reading"
                      ? "读取中"
                      : entry.status === "done"
                        ? "已入库"
                        : entry.reason ?? "跳过"}
                  </span>
                </div>
              ))}
            </div>
            {phase === "done" && (
              <p className="import-note">
                素材已进入「{folderOptions.find((folder) => folder.id === target)?.name ?? "当前文件夹"}」。
                原型中导入的图片只在本次会话有效。
              </p>
            )}
          </>
        )}

        <footer className="modal-foot">
          {phase === "idle" ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => inputRef.current?.click()}
              >
                <Icon name="plus" size={14} />
                选择文件
              </button>
            </>
          ) : phase === "working" ? (
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              后台继续（演示）
            </button>
          ) : (
            <>
              <span className="import-summary">
                成功 {added} 项 · 跳过 {entries.length - added} 项
              </span>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                完成
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
