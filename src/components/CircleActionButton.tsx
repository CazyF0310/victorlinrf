// From Uiverse.io by vinodjangid07 - https://uiverse.io/vinodjangid07/smart-emu-83
// MIT License, Copyright (c) vinodjangid07 (Vinod Jangid)
import { cn } from "@/lib/utils";

interface CircleActionButtonProps {
  icon: "heart" | "eye" | "trash";
  label: string;
  ariaLabel: string;
  tone: "favorite" | "preview" | "delete";
  onClick: () => void;
  active?: boolean;
}

const ICONS = {
  heart: {
    viewBox: "0 0 24 24",
    path: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
  },
  eye: {
    viewBox: "0 0 24 24",
    path: "M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z",
  },
  trash: {
    viewBox: "0 0 448 512",
    path: "M135.2 17.7L128 32H32C14.3 32 0 46.3 0 64S14.3 96 32 96H416c17.7 0 32-14.3 32-32s-14.3-32-32-32H320l-7.2-14.3C307.4 6.8 296.3 0 284.2 0H163.8c-12.1 0-23.2 6.8-28.6 17.7zM416 128H32L53.2 467c1.6 25.3 22.6 45 47.9 45H346.9c25.3 0 46.3-19.7 47.9-45L416 128z",
  },
} as const;

export function CircleActionButton({
  icon,
  label,
  ariaLabel,
  tone,
  onClick,
  active = false,
}: CircleActionButtonProps) {
  const glyph = ICONS[icon];

  return (
    <button
      type="button"
      className={cn("circle-action", `is-${tone}`, active && "is-active")}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={tone === "favorite" ? active : undefined}
      title={label}
    >
      <span className="circle-action-icon">
        <svg
          viewBox={glyph.viewBox}
          fill="currentColor"
          fillRule="evenodd"
          aria-hidden="true"
        >
          <path d={glyph.path} />
        </svg>
      </span>
      <span className="circle-action-label">{label}</span>
    </button>
  );
}
