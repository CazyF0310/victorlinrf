import type { ReactNode, SVGProps } from "react";

const paths: Record<string, ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="6.6" />
      <path d="m20 20-4.1-4.1" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  "chevron-down": <path d="m6 9.5 6 6 6-6" />,
  "chevron-right": <path d="m9.5 6 6 6-6 6" />,
  "chevron-left": <path d="m14.5 6-6 6 6 6" />,
  "arrow-left": <path d="M19 12H5m6.5-6.5L5 12l6.5 6.5" />,
  "arrow-right": <path d="M5 12h14m-6.5-6.5L19 12l-6.5 6.5" />,
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </>
  ),
  waterfall: (
    <>
      <rect x="4" y="4" width="4.4" height="8.2" rx="1.3" />
      <rect x="9.8" y="4" width="4.4" height="14" rx="1.3" />
      <rect x="15.6" y="4" width="4.4" height="10.8" rx="1.3" />
    </>
  ),
  adaptive: (
    <>
      <rect x="3.8" y="4" width="7.4" height="16" rx="1.5" />
      <rect x="13.1" y="4" width="7.1" height="7.3" rx="1.5" />
      <rect x="13.1" y="12.7" width="7.1" height="7.3" rx="1.5" />
    </>
  ),
  list: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" strokeWidth="2.2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 11.4v5M12 7.9h.01" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06-2.87 2.87-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21H9.5v-.1A1.7 1.7 0 0 0 8.4 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06-2.87-2.87.06-.06A1.7 1.7 0 0 0 4 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H2.2V9.5h.1A1.7 1.7 0 0 0 4 8.4a1.7 1.7 0 0 0-.34-1.87l-.06-.06 2.87-2.87.06.06A1.7 1.7 0 0 0 9 4a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V2.2h4.1v.1A1.7 1.7 0 0 0 15.6 4a1.7 1.7 0 0 0 1.87-.34l.06-.06 2.87 2.87-.06.06A1.7 1.7 0 0 0 20 9c.13.36.34.7.6 1 .3.26.68.4 1.1.4h.1v4.1h-.1a1.7 1.7 0 0 0-1.1.4 1.7 1.7 0 0 0-.6 1Z" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9.5 7V4.8h5V7M6.5 7l.8 12.2h9.4L17.5 7" />
      <path d="M10.2 10.5v5.6M13.8 10.5v5.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.5V12l3 1.8" />
    </>
  ),
  shuffle: (
    <>
      <path d="M17 3.5 20.5 7 17 10.5M3.5 7h3.2c1.6 0 2.6 1 3.6 2.6l3.4 4.8c1 1.6 2 2.6 3.6 2.6h3.2" />
      <path d="M17 13.5 20.5 17 17 20.5M3.5 17h3.2c1 0 1.8-.4 2.6-1.2M14.2 8.3c.7-.9 1.5-1.3 2.5-1.3h.8" />
    </>
  ),
  tag: (
    <>
      <path d="M3.8 12.4V4.5c0-.4.3-.7.7-.7h7.9c.2 0 .4.1.5.2l7.4 7.4c.3.3.3.7 0 1l-7.3 7.3c-.3.3-.7.3-1 0L4 12.9a.7.7 0 0 1-.2-.5Z" />
      <circle cx="8.2" cy="8.2" r="1.3" />
    </>
  ),
  "tag-x": (
    <>
      <path d="M3.8 12.4V4.5c0-.4.3-.7.7-.7h7.9c.2 0 .4.1.5.2l7.4 7.4c.3.3.3.7 0 1l-7.3 7.3c-.3.3-.7.3-1 0L4 12.9a.7.7 0 0 1-.2-.5Z" />
      <path d="m14 10 4 4m0-4-4 4" />
    </>
  ),
  folder: (
    <path d="M3.5 7.5c0-1 .8-1.9 1.9-1.9h3.4c.5 0 1 .2 1.3.6l1 1.1c.3.4.8.6 1.3.6h6.2c1 0 1.9.8 1.9 1.9v7.7c0 1-.8 1.9-1.9 1.9H5.4c-1 0-1.9-.8-1.9-1.9V7.5Z" />
  ),
  "folder-open": (
    <>
      <path d="M3.5 8.2V6.4c0-1 .8-1.8 1.8-1.8h3.3c.5 0 1 .2 1.3.6l1 1.1c.3.3.8.6 1.3.6h5.1c1 0 1.8.8 1.8 1.8v1.1" />
      <path d="M3.5 9.8h15.8c.9 0 1.5.8 1.3 1.6l-1.5 6.2c-.2.8-.9 1.4-1.7 1.4H5.4c-1 0-1.9-.8-1.9-1.9V9.8Z" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.4" />
      <circle cx="8.6" cy="9.4" r="1.5" />
      <path d="m5 17.5 4.6-4.4a1.4 1.4 0 0 1 1.9 0l2.1 2 1.7-1.6a1.4 1.4 0 0 1 1.9 0l2.3 2.2" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3 1.7 4.6L18 9.3l-4.3 1.7L12 15.6l-1.7-4.6L6 9.3l4.3-1.7L12 3Z" />
      <path d="M18.5 15.5 19.4 18l2.1.9-2.1.9-.9 2.2-.9-2.2-2.1-.9 2.1-.9.9-2.5ZM5 3.5 5.6 5l1.4.6-1.4.6L5 7.7l-.6-1.5L3 5.6 4.4 5 5 3.5Z" />
    </>
  ),
  star: <path d="m12 3.8 2.5 5.1 5.6.8-4.1 4 1 5.6-5-2.7-5 2.7 1-5.6-4.1-4 5.6-.8L12 3.8Z" />,
  heart: (
    <path d="M12 20s-7.4-4.4-7.4-9.4A4.1 4.1 0 0 1 12 7.7a4.1 4.1 0 0 1 7.4 2.9C19.4 15.6 12 20 12 20Z" />
  ),
  x: <path d="m6 6 12 12M18 6 6 18" />,
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V4.5M7.5 9 12 4.5 16.5 9" />
      <path d="M4.5 15v3.2c0 .7.6 1.3 1.3 1.3h12.4c.7 0 1.3-.6 1.3-1.3V15" />
    </>
  ),
  check: <path d="m5 12.8 4.3 4.3L19 7" />,
  restore: (
    <>
      <path d="M4.5 9.2A8 8 0 1 1 4 13.4" />
      <path d="M4.5 4.5v4.7h4.7" />
    </>
  ),
  pin: (
    <>
      <path d="M9 4.5h6l-.8 5.2 3.1 3.1v1.4H6.7v-1.4l3.1-3.1L9 4.5Z" />
      <path d="M12 14.2v5.3" />
    </>
  ),
  panel: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.4" />
      <path d="M15 4.5v15" />
    </>
  ),
  sort: (
    <>
      <path d="M8 5.5v13M8 5.5 4.8 8.7M8 5.5l3.2 3.2" />
      <path d="M16 18.5v-13M16 18.5l-3.2-3.2M16 18.5l3.2-3.2" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7.5h6M14 7.5h6M4 16.5h10M18 16.5h2" />
      <circle cx="12" cy="7.5" r="2" />
      <circle cx="16" cy="16.5" r="2" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.1-.9-1.6-.9-2.6 0-.8.6-1.4 1.4-1.4h1.4a4.8 4.8 0 0 0 4.8-4.8c0-3.6-3.7-6.5-8.5-6.5Z" />
      <circle cx="8" cy="9" r="1" fill="currentColor" stroke="none" />
      <circle cx="11.5" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="7.5" cy="13" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  swatch: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="8.5" cy="8.5" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="15.5" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="15.5" r="1.7" fill="currentColor" stroke="none" />
    </>
  ),
  shape: (
    <>
      <rect x="3.5" y="4" width="8" height="16" rx="1.6" />
      <rect x="14.5" y="8" width="6" height="8" rx="1.6" />
    </>
  ),
  eye: (
    <>
      <path d="M2.8 12S6.2 6 12 6s9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6Z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  external: (
    <>
      <path d="M13.5 5H19v5.5M19 5l-7.5 7.5" />
      <path d="M18.5 14v4.1c0 .8-.6 1.4-1.4 1.4H5.9c-.8 0-1.4-.6-1.4-1.4V6.9c0-.8.6-1.4 1.4-1.4H10" />
    </>
  ),
  file: (
    <>
      <path d="M6.5 3.5h7l4 4v13h-11v-17Z" />
      <path d="M13.5 3.5v4h4" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4.2 21 20H3L12 4.2Z" />
      <path d="M12 9.5v4.6M12 17.2h.01" />
    </>
  ),
  download: (
    <>
      <path d="M12 4.5V16M7.5 11.5 12 16l4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="m13.5 6.5 3 3" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </>
  ),
  command: (
    <path d="M8.5 3.5a2.5 2.5 0 1 0 0 5h2v7h-2a2.5 2.5 0 1 0 2.5 2.5v-2h6v2a2.5 2.5 0 1 0 2.5-2.5h-2v-7h2A2.5 2.5 0 1 0 15.5 3.5v2h-6v-2Z" />
  ),
  layers: (
    <>
      <path d="m12 3.5 8.5 4.6L12 12.7 3.5 8.1 12 3.5Z" />
      <path d="m4.4 12.4 7.6 4.1 7.6-4.1M4.4 16.4l7.6 4.1 7.6-4.1" />
    </>
  ),
  crop: (
    <>
      <path d="M6.5 3v12.5a2 2 0 0 0 2 2H21" />
      <path d="M3 6.5h12.5a2 2 0 0 1 2 2V21" />
    </>
  ),
  "arrow-up-right": <path d="M7 17 17 7M8.5 7H17v8.5" />,
  "zoom-in": (
    <>
      <circle cx="11" cy="11" r="6.6" />
      <path d="m20 20-4.1-4.1M11 8.5v5M8.5 11h5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.4v2.2M12 19.4v2.2M4.6 4.6 6.2 6.2M17.8 17.8l1.6 1.6M2.4 12h2.2M19.4 12h2.2M4.6 19.4 6.2 17.8M17.8 6.2l1.6-1.6" />
    </>
  ),
  moon: <path d="M20.6 14.1A8.6 8.6 0 0 1 9.9 3.4 8.6 8.6 0 1 0 20.6 14.1Z" />,
  pipette: (
    <>
      <path d="m2.5 21.5 1-4.2 9.2-9.2 3.2 3.2-9.2 9.2-4.2 1Z" />
      <path d="m14.7 3.1 2.1-2.1 5.2 5.2-2.1 2.1" />
      <path d="m13.2 4.6 6.2 6.2" />
    </>
  ),
};

export type IconName = keyof typeof paths;

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 18, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
