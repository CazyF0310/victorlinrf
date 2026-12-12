// From Uiverse.io by nazar-gavrylyk - https://uiverse.io/nazar-gavrylyk/terrible-gecko-91
// MIT License, Copyright (c) nazar-gavrylyk (Nazar)
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";
import type { IconName } from "./icons";

interface ContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
  children: ReactNode;
}

export function ContextMenu({ x, y, onClose, children }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x, y });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    setPosition({
      x: Math.max(8, Math.min(x, window.innerWidth - width - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - height - 8)),
    });
  }, [x, y]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onScroll = () => onClose();
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="ctx-menu"
      role="menu"
      style={{ left: position.x, top: position.y }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {children}
    </div>
  );
}

interface ContextMenuItemProps {
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  icon?: IconName;
}

export function ContextMenuItem({
  label,
  onClick,
  danger,
  disabled,
  checked,
  icon,
}: ContextMenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      className={cn("ctx-item", danger && "is-danger")}
      onClick={onClick}
      disabled={disabled}
    >
      <span className="ctx-trail" aria-hidden="true">
        {checked ? (
          <Icon name="check" size={14} />
        ) : icon ? (
          <Icon name={icon} size={14} />
        ) : null}
      </span>
      <span className="ctx-text">{label}</span>
    </button>
  );
}

export function ContextMenuSeparator() {
  return <div className="ctx-sep" role="separator" />;
}

export function ContextMenuLabel({ children }: { children: ReactNode }) {
  return <div className="ctx-label">{children}</div>;
}
