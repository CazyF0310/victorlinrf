import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./icons";

interface NewFolderDialogProps {
  open: boolean;
  mode?: "create" | "rename";
  title?: string;
  description?: string;
  parentName: string;
  initialName?: string;
  existingNames: string[];
  onClose: () => void;
  onCreate?: (name: string) => void;
  onRename?: (name: string) => void;
}

export function NewFolderDialog({
  open,
  mode = "create",
  title,
  description,
  parentName,
  initialName,
  existingNames,
  onClose,
  onCreate,
  onRename,
}: NewFolderDialogProps) {
  const isRename = mode === "rename";
  const [name, setName] = useState(initialName ?? "未命名文件夹");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    let initial = initialName;
    if (!isRename) {
      initial = "未命名文件夹";
      let index = 2;
      while (existingNames.includes(initial)) {
        initial = `未命名文件夹 ${index}`;
        index += 1;
      }
    }
    setName(initial ?? "未命名文件夹");
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialName, isRename]);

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

  const trimmed = name.trim();
  const duplicate = useMemo(
    () => trimmed.length > 0 && existingNames.includes(trimmed),
    [trimmed, existingNames],
  );
  const valid = trimmed.length > 0 && !duplicate;

  if (!open) return null;

  const dialogTitle = title ?? (isRename ? "重命名文件夹" : "新建文件夹");
  const dialogDescription =
    description ??
    (isRename
      ? "只修改名称，不会移动素材、标签或封面。"
      : `建在「${parentName}」下，之后可以拖拽调整层级。`);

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
        aria-label={dialogTitle}
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid) return;
          if (isRename) onRename?.(trimmed);
          else onCreate?.(trimmed);
        }}
      >
        <header className="modal-head">
          <div>
            <h2>{dialogTitle}</h2>
            <p>{dialogDescription}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="x" size={17} />
          </button>
        </header>

        <div className="modal-body">
          <label className="field">
            <span className="field-label">文件夹名称</span>
            <input
              ref={inputRef}
              className="text-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：海报排版"
              maxLength={40}
              spellCheck={false}
            />
          </label>
          {duplicate ? (
            <p className="field-error">「{trimmed}」已存在，请换一个名字。</p>
          ) : (
            <p className="field-hint">
              {isRename
                ? `当前名称：${parentName}`
                : "建议用题材、项目或用途命名，之后找图更快。"}
            </p>
          )}
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            <Icon name={isRename ? "check" : "plus"} size={14} />
            {isRename ? "保存" : "创建"}
          </button>
        </footer>
      </form>
    </div>
  );
}
