import { useEffect } from "react";
import { Icon } from "./icons";

interface HelpDialogProps {
  open: boolean;
  onClose: () => void;
}

const GROUPS: { title: string; rows: [string, string][] }[] = [
  {
    title: "全局",
    rows: [
      ["/ 或 Ctrl/Cmd+K", "聚焦搜索"],
      ["?", "打开帮助与快捷键"],
      ["Esc", "关闭弹层 / 取消取色 / 取消选择"],
    ],
  },
  {
    title: "网格与列表",
    rows: [
      ["Space / Enter", "打开当前焦点素材"],
      ["点击 / Ctrl 点击 / Shift 点击", "单选 / 多选 / 连选"],
      ["双击", "打开大图预览"],
    ],
  },
  {
    title: "大图预览",
    rows: [
      ["← / →", "上一张 / 下一张"],
      ["1–5", "评分"],
      ["F", "收藏"],
      ["Esc", "关闭预览"],
    ],
  },
  {
    title: "导入",
    rows: [
      ["拖拽文件到窗口", "导入到当前文件夹"],
      ["Ctrl/Cmd+V", "粘贴截图导入"],
      ["顶部「导入」", "选择文件并指定目标文件夹"],
    ],
  },
];

export function HelpDialog({ open, onClose }: HelpDialogProps) {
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

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal help-modal"
        role="dialog"
        aria-modal="true"
        aria-label="帮助与快捷键"
      >
        <header className="modal-head">
          <div>
            <h2>帮助与快捷键</h2>
            <p>Cgo 0.1.0 · 本地素材库原型 · 全部快捷键均可鼠标替代</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="x" size={17} />
          </button>
        </header>

        <div className="help-intro">
          <span className="help-intro-ico">
            <Icon name="check" size={14} />
          </span>
          <div>
            <b>素材只在本机处理</b>
            <span>不上传、不联网、无遥测。导入的图片只在本次会话有效。</span>
          </div>
        </div>

        <div className="help-groups">
          {GROUPS.map((group) => (
            <section key={group.title} className="help-group">
              <h3>{group.title}</h3>
              {group.rows.map(([keys, description]) => (
                <div key={keys} className="help-row">
                  <span>{description}</span>
                  <span className="help-keys">
                    {keys.split(" / ").map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </span>
                </div>
              ))}
            </section>
          ))}
        </div>

        <footer className="help-foot">
          <span>帮助页为本地资源，离线可用 · 后续改键会同步这张表</span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            知道了
          </button>
        </footer>
      </div>
    </div>
  );
}
