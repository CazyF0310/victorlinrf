import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

interface GooeySearchProps {
  value: string;
  onChange: (value: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

export function GooeySearch({ value, onChange, inputRef }: GooeySearchProps) {
  const reactId = useId();
  const filterId = `gooey-search-${reactId.replace(/:/g, "")}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const openSearch = () => {
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const closeSearch = () => {
    setOpen(false);
    inputRef.current?.blur();
  };

  useEffect(() => {
    if (value) {
      setOpen(true);
      return;
    }
    if (document.activeElement !== inputRef.current) setOpen(false);
  }, [value, inputRef]);

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open, inputRef]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node) && !value) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, value]);

  return (
    <div
      ref={rootRef}
      className={cn("gooey-search", open && "is-open")}
      style={{ "--gooey-filter": `url(#${filterId})` } as CSSProperties}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          if (value) onChange("");
          closeSearch();
        }
      }}
    >
      <svg className="gooey-defs" aria-hidden="true">
        <defs>
          <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6.5" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -10"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div className="gooey-blobs" aria-hidden="true">
        <span className="gooey-blob-pill" />
        <span className="gooey-blob-bubble" />
      </div>

      <div className="gooey-content">
        <div className="gooey-row">
          <div
            className="gooey-pill"
            onClick={() => {
              if (open) inputRef.current?.focus();
            }}
          >
            <button
              type="button"
              className="gooey-trigger"
              onClick={openSearch}
              aria-label="搜索素材"
              aria-expanded={open}
              tabIndex={open ? -1 : 0}
            >
              <Icon name="search" size={15} className="gooey-trigger-ico" />
              <span>搜索</span>
              <kbd>/</kbd>
            </button>

            <input
              id="library-search"
              ref={inputRef}
              className="gooey-input"
              type="search"
              value={value}
              onChange={(event) => {
                setOpen(true);
                onChange(event.target.value);
              }}
              onFocus={() => setOpen(true)}
              onBlur={(event) => {
                if (value) return;
                if (rootRef.current?.contains(event.relatedTarget as Node)) return;
                setOpen(false);
              }}
              placeholder="搜索名称、标签、格式…"
              autoComplete="off"
              spellCheck={false}
              aria-label="搜索素材"
              tabIndex={open ? 0 : -1}
            />

            {value && (
              <button
                type="button"
                className="gooey-clear"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange("");
                  inputRef.current?.focus();
                }}
                aria-label="清空搜索"
                title="清空搜索"
              >
                <Icon name="x" size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="gooey-bubble" aria-hidden="true" onClick={openSearch}>
          <span className="gooey-bubble-in">
            <Icon name="search" size={15} />
          </span>
        </div>
      </div>
    </div>
  );
}
