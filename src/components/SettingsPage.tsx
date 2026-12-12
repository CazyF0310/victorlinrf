import { useEffect } from "react";
import type { CloseAction, Theme, ViewMode } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icons";

const VIEW_OPTIONS: { value: ViewMode; label: string; icon: IconName }[] = [
  { value: "grid", label: "网格", icon: "grid" },
  { value: "waterfall", label: "瀑布流", icon: "waterfall" },
  { value: "adaptive", label: "自适应", icon: "adaptive" },
  { value: "list", label: "列表", icon: "list" },
];

const CLOSE_OPTIONS: {
  value: CloseAction;
  label: string;
  description: string;
}[] = [
  {
    value: "ask",
    label: "每次询问",
    description: "点击关闭按钮时选择最小化或退出。",
  },
  {
    value: "minimize",
    label: "最小化到托盘",
    description: "关闭窗口后继续在系统托盘运行。",
  },
  {
    value: "quit",
    label: "直接退出",
    description: "点击关闭按钮立即结束 Cgo。",
  },
];

interface SettingsPageProps {
  theme: Theme;
  view: ViewMode;
  filtersOnStart: boolean;
  closeAction: CloseAction;
  folderCount: number;
  assetCount: number;
  onTheme: (theme: Theme) => void;
  onView: (view: ViewMode) => void;
  onFiltersOnStart: (value: boolean) => void;
  onCloseAction: (action: CloseAction) => void;
  onReset: () => void;
  onClose: () => void;
}

export function SettingsPage({
  theme,
  view,
  filtersOnStart,
  closeAction,
  folderCount,
  assetCount,
  onTheme,
  onView,
  onFiltersOnStart,
  onCloseAction,
  onReset,
  onClose,
}: SettingsPageProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const desktop = typeof window !== "undefined" && Boolean(window.cgo);

  return (
    <div className="settings-page" role="dialog" aria-modal="true" aria-label="设置">
      <header className="settings-head">
        <button type="button" className="settings-back" onClick={onClose}>
          <Icon name="chevron-left" size={16} />
          返回素材库
        </button>
        <div className="settings-title">
          <b>设置</b>
          <span>外观、浏览方式与窗口行为</span>
        </div>
        <button
          type="button"
          className="settings-close"
          onClick={onClose}
          aria-label="关闭设置"
          title="关闭设置"
        >
          <Icon name="x" size={17} />
        </button>
      </header>

      <div className="settings-scroll">
        <div className="settings-content">
          <section className="settings-section">
            <div className="settings-section-head">
              <h2>外观</h2>
              <p>选择 Cgo 的界面明暗主题。</p>
            </div>
            <div className="settings-card settings-theme-row">
              <button
                type="button"
                className={cn("settings-theme", theme === "light" && "is-active")}
                onClick={() => onTheme("light")}
              >
                <span className="settings-theme-preview is-light">
                  <span />
                  <span />
                  <span />
                </span>
                <span>
                  <b>浅色</b>
                  <small>明亮、清晰的日间界面</small>
                </span>
                <Icon name="sun" size={17} />
              </button>
              <button
                type="button"
                className={cn("settings-theme", theme === "dark" && "is-active")}
                onClick={() => onTheme("dark")}
              >
                <span className="settings-theme-preview is-dark">
                  <span />
                  <span />
                  <span />
                </span>
                <span>
                  <b>深色</b>
                  <small>适合长时间整理素材</small>
                </span>
                <Icon name="moon" size={17} />
              </button>
            </div>
          </section>

          <section className="settings-section">
            <div className="settings-section-head">
              <h2>浏览</h2>
              <p>控制启动时的视图和筛选面板状态。</p>
            </div>
            <div className="settings-card">
              <div className="settings-block">
                <div className="settings-block-label">
                  <b>默认视图</b>
                  <small>选择后立即应用，并在下次启动时保留。</small>
                </div>
                <div className="settings-segments">
                  {VIEW_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={cn(
                        "settings-segment",
                        view === option.value && "is-active",
                      )}
                      onClick={() => onView(option.value)}
                    >
                      <Icon name={option.icon} size={15} />
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-row">
                <div className="settings-block-label">
                  <b>启动时展开筛选面板</b>
                  <small>关闭后启动时只显示素材内容，点击顶栏筛选按钮展开。</small>
                </div>
                <button
                  type="button"
                  className={cn("settings-switch", filtersOnStart && "is-on")}
                  role="switch"
                  aria-checked={filtersOnStart}
                  aria-label="启动时展开筛选面板"
                  onClick={() => onFiltersOnStart(!filtersOnStart)}
                >
                  <span />
                </button>
              </div>
            </div>
          </section>

          <section className="settings-section">
            <div className="settings-section-head">
              <h2>窗口</h2>
              <p>决定点击窗口关闭按钮时 Cgo 的行为。</p>
            </div>
            <div className="settings-card settings-choice-list">
              {CLOSE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={cn(
                    "settings-choice",
                    closeAction === option.value && "is-active",
                  )}
                  onClick={() => onCloseAction(option.value)}
                  disabled={!desktop}
                >
                  <span className="settings-radio" />
                  <span>
                    <b>{option.label}</b>
                    <small>{option.description}</small>
                  </span>
                </button>
              ))}
              {!desktop && (
                <p className="settings-browser-note">
                  关闭行为需要在 Windows 桌面版中设置。
                </p>
              )}
            </div>
          </section>

          <section className="settings-section">
            <div className="settings-section-head">
              <h2>数据与关于</h2>
              <p>当前为空素材库，导入内容仅保存在本次运行中。</p>
            </div>
            <div className="settings-card settings-about">
              <div className="settings-about-brand">
                <span className="settings-about-mark">
                  <Icon name="settings" size={18} />
                </span>
                <span>
                  <b>Cgo</b>
                  <small>本地图片素材库 · 桌面版</small>
                </span>
              </div>
              <div className="settings-meta">
                <span>版本 0.1.0</span>
                <span>{folderCount} 个顶层文件夹</span>
                <span>{assetCount} 项素材</span>
              </div>
              <button type="button" className="settings-reset" onClick={onReset}>
                恢复默认偏好
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
