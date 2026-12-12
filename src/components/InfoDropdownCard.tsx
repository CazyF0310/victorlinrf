// From Uiverse.io by ilkhoeri - https://uiverse.io/ilkhoeri/curvy-newt-49
// MIT License, Copyright (c) ilkhoeri (ilkhoeri)
import { useId, useState } from "react";
import type { ReactNode } from "react";

interface InfoDropdownRow {
  label: string;
  value: ReactNode;
}

interface InfoDropdownCardProps {
  title?: string;
  rows: InfoDropdownRow[];
}

export function InfoDropdownCard({
  title = "基本信息",
  rows,
}: InfoDropdownCardProps) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className={`state-dropdown${open ? " is-open" : ""}`}>
      <input
        className="state-sr"
        id={id}
        type="checkbox"
        checked={open}
        onChange={(event) => setOpen(event.target.checked)}
      />
      <label
        className="state-trigger"
        htmlFor={id}
        aria-expanded={open}
        aria-controls={`${id}-list`}
      >
        <span className="state-arrow" aria-hidden="true">
          ›
        </span>
        <span className="state-title">{title}</span>
        <span className="state-action">{open ? "收起" : "展开"}</span>
      </label>
      <ul className="state-list" id={`${id}-list`} role="list">
        {rows.map((row) => (
          <li className="state-item" key={row.label}>
            <article className="state-article">
              <span className="state-label">{row.label}</span>
              <span className="state-value">{row.value}</span>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
