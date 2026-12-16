import { SVGProps } from "react";

/**
 * Stroke icons on a 24px grid, 1.6px stroke, round caps and joins,
 * currentColor. Drawn inline: no icon font, no network.
 */
const paths = {
  home: (
    <>
      <path d="M4 10.5L12 4l8 6.5V20H4z" />
      <path d="M9.5 20v-5.5h5V20" />
    </>
  ),
  ladder: <path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10" />,
  puzzle: (
    <>
      <path d="M4 4h16v16H4z" />
      <path d="M4 12h16M12 4v16" />
      <path d="M4 4h8v8H4z" fill="currentColor" stroke="none" opacity=".28" />
      <path
        d="M12 12h8v8h-8z"
        fill="currentColor"
        stroke="none"
        opacity=".28"
      />
    </>
  ),
  learn: (
    <>
      <path d="M3.5 5.5c3-1 5.8-.6 8.5 1.3 2.7-1.9 5.5-2.3 8.5-1.3V19c-3-1-5.8-.6-8.5 1.3C9.3 18.4 6.5 18 3.5 19z" />
      <path d="M12 6.8v13.4" />
    </>
  ),
  analysis: (
    <>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <path d="M7 15l3.5-4 3 2.5L19 7" />
    </>
  ),
  explorer: (
    <>
      <circle cx="6" cy="5.5" r="1.8" />
      <circle cx="6" cy="18.5" r="1.8" />
      <circle cx="18" cy="12" r="1.8" />
      <path d="M6 7.3v9.4" />
      <path d="M6 9.5c0 2.5 2 2.5 5 2.5h5.2" />
    </>
  ),
  games: (
    <>
      <path d="M5 4.5h14v15H5z" />
      <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </>
  ),
  moon: <path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  chevronDown: <path d="M5 9l7 7 7-7" />,
  first: <path d="M6 5v14M18 5l-8 7 8 7" />,
  last: <path d="M18 5v14M6 5l8 7-8 7" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="1.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  flame: (
    <path d="M12 21c-4 0-6.5-2.7-6.5-6.2 0-3.3 2.4-5 3.6-7.8.6 1.6 1.6 2.6 2.6 3 .2-3 1.4-5.6 3.3-7 .3 3.4 4.5 6 4.5 11.4 0 3.6-3 6.6-7.5 6.6z" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  flip: (
    <>
      <path d="M7 4v16M7 4L4 7M7 4l3 3" />
      <path d="M17 20V4M17 20l-3-3M17 20l3-3" />
    </>
  ),
  cpu: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
      <path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" />
    </>
  ),
  bulb: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
    </>
  ),
  undo: (
    <>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="18.5" cy="12" r="1.3" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r=".9" fill="currentColor" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  share: (
    <>
      <path d="M12 15V4M8 8l4-4 4 4" />
      <path d="M5 13v7h14v-7" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V4M7.5 8.5L12 4l4.5 4.5" />
      <path d="M4.5 15.5V20h15v-4.5" />
    </>
  ),
  hint: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.7" />
      <circle cx="12" cy="17" r=".5" fill="currentColor" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.8" r=".5" fill="currentColor" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7" />
      <path d="M6.5 7l.8 12.5h9.4L17.5 7" />
      <path d="M10.2 10.5v6M13.8 10.5v6" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="1.5" />
      <path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5 5" />
    </>
  ),
  star: (
    <path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.2 5.8L12 16.4l-5.2 2.9L8 13.5l-4.3-4 5.8-.7z" />
  ),
  book: (
    <path d="M4 5.5c3-1 5.5-.6 8 1.2 2.5-1.8 5-2.2 8-1.2V19c-3-1-5.5-.6-8 1.2-2.5-1.8-5-2.2-8-1.2z" />
  ),
  offline: (
    <>
      <path d="M3.5 9.5a12.5 12.5 0 0 1 4-2.6M12 6.5c3.2 0 6.2 1.2 8.5 3" />
      <path d="M6.5 13a8 8 0 0 1 3-1.8M14.7 11.4c1.1.4 2 1 2.8 1.6" />
      <path d="M10 16.4a3 3 0 0 1 4 0" />
      <path d="M4 4l16 16" />
    </>
  ),
  pawn: (
    <>
      <circle cx="12" cy="7" r="2.8" />
      <path d="M9.5 10.5h5M10 10.5c0 3-1.2 5-2.5 7h9c-1.3-2-2.5-4-2.5-7" />
      <path d="M6.5 20.5h11" />
    </>
  ),
  swords: (
    <>
      <path d="M4 4l9 9M4 4v3.5M4 4h3.5" />
      <path d="M20 4l-9 9M20 4v3.5M20 4h-3.5" />
      <path d="M8.5 15.5l-3 3M15.5 15.5l3 3M7 14l3 3M17 14l-3 3" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7.5" ry="2.8" />
      <path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6" />
      <path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" />
    </>
  ),
  sync: (
    <>
      <path d="M19.5 9A8 8 0 0 0 5.2 7.8M4.5 15a8 8 0 0 0 14.3 1.2" />
      <path d="M19.8 4.5V9h-4.5M4.2 19.5V15h4.5" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.4 0 2-.9 2-1.9 0-1.4-1.2-1.6-1.2-2.9 0-1 .8-1.7 1.8-1.7h2.2a3.7 3.7 0 0 0 3.7-3.7C20.5 6.6 16.7 3.5 12 3.5z" />
      <circle cx="7.8" cy="11" r="1" fill="currentColor" stroke="none" />
      <circle cx="10.5" cy="7.3" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="7.6" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  keyboard: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="1.5" />
      <path d="M7 10h.01M10.3 10h.01M13.6 10h.01M17 10h.01M8 14h8" />
    </>
  ),
  bolt: <path d="M13.5 3L5.5 13.5h6l-1 7.5 8-10.5h-6z" />,
  bullet: (
    <>
      <path d="M5 15.5l7.5-7.5a4.2 4.2 0 0 1 6 6L11 21.5" />
      <path d="M5 15.5l3.5 3.5" />
      <path d="M3 21l3-3" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="1.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  trophy: (
    <>
      <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z" />
      <path d="M7.5 6H4.5c0 3 1.2 4.5 3.3 4.8M16.5 6h3c0 3-1.2 4.5-3.3 4.8" />
      <path d="M12 14v3.5M8.5 20.5h7M9.5 17.5h5v3h-5z" />
    </>
  ),
  flag: (
    <>
      <path d="M6 21V4" />
      <path d="M6 4.5h11l-2.5 4 2.5 4H6" />
    </>
  ),
} as const;

export type UiIconName = keyof typeof paths;

export const UI_ICON_NAMES = Object.keys(paths) as UiIconName[];

export interface UiIconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: UiIconName;
  /** Rendered size in px. Default 18. */
  size?: number;
  strokeWidth?: number;
  /** Accessible label. Without it the icon is decorative (aria-hidden). */
  title?: string;
}

export function UiIcon({
  name,
  size = 18,
  strokeWidth = 1.6,
  title,
  ...rest
}: UiIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      focusable="false"
      style={{ flex: "none", display: "block" }}
      {...rest}
    >
      {title && <title>{title}</title>}
      {paths[name]}
    </svg>
  );
}
