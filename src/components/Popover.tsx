import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PopoverProps {
  trigger: (open: boolean) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "start" | "end";
  width?: number | string;
  active?: boolean;
  className?: string;
  panelClassName?: string;
  label?: string;
}

export function Popover({
  trigger,
  children,
  align = "start",
  width = 240,
  active,
  className,
  panelClassName,
  label,
}: PopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className={cn("pop", className)} ref={rootRef} data-label={label}>
      <button
        type="button"
        className={cn("tool-btn", open && "is-open", active && "is-active")}
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
      >
        {trigger(open)}
      </button>
      {open && (
        <div
          className={cn("pop-panel", align === "end" && "is-end", panelClassName)}
          style={{ width }}
          role="dialog"
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function PopoverHeader({ children }: { children: ReactNode }) {
  return <div className="pop-head">{children}</div>;
}

export function PopoverRow({
  children,
  selected,
  onClick,
  muted,
}: {
  children: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      className={cn("pop-row", selected && "is-selected", muted && "is-muted")}
      onClick={onClick}
    >
      {children}
      {selected && <span className="pop-row-check">✓</span>}
    </button>
  );
}
