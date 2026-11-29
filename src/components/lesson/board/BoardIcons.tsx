import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function IconCursor(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 3l6.5 17 2.5-6.5L20.5 11 5 3z" />
    </svg>
  );
}

export function IconText(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 6h14M12 6v13M9 19h6" />
    </svg>
  );
}

export function IconMore(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconNote(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 4h14a1 1 0 0 1 1 1v9l-5 6H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
      <path d="M15 20v-5a1 1 0 0 1 1-1h4" />
      <path d="M8 9h8M8 13h5" />
    </svg>
  );
}

export function IconPen(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M16.862 3.487a2.121 2.121 0 1 1 3 3L7.5 18.85 3 20l1.15-4.5L16.862 3.487z" />
    </svg>
  );
}

export function IconHighlighter(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M15.5 4.5l4 4-9.5 9.5H6v-4l9.5-9.5z" />
      <path d="M4 20h16" />
    </svg>
  );
}

export function IconLaser(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="7" strokeDasharray="3 3" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
    </svg>
  );
}

export function IconEraser(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7 20h13" />
      <path d="M4.5 15.5l8.8-8.8a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12.5 19.5a2 2 0 0 1-1.4.6H7.6a2 2 0 0 1-1.4-.6l-1.7-1.7a1.6 1.6 0 0 1 0-2.3z" />
      <path d="M11 9l4 4" />
    </svg>
  );
}

export function IconLine(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <line x1="5" y1="19" x2="19" y2="5" />
      <circle cx="5" cy="19" r="1.5" fill="currentColor" />
      <circle cx="19" cy="5" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function IconArrow(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <line x1="5" y1="19" x2="19" y2="5" />
      <polyline points="11 5 19 5 19 13" />
    </svg>
  );
}

export function IconRect(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="4" y="6" width="16" height="12" rx="2" />
    </svg>
  );
}

export function IconTriangle(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 4L20 19H4L12 4z" />
    </svg>
  );
}

export function IconCircle(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconDot(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="9" cy="14" r="3.5" fill="currentColor" />
      <path d="M15 11l2.2-6h.6L20 11M15.8 9.2h3.4" />
    </svg>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </svg>
  );
}

export function IconFill(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.5l5.5 6.5a6.5 6.5 0 1 1-11 0L12 3.5z" />
    </svg>
  );
}

export function IconPin(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 17h16" />
      <path d="M6 17v-3M10 17v-2M14 17v-3M18 17v-2" />
      <path d="M7 9l5-5 5 5" />
      <path d="M12 4v8" />
    </svg>
  );
}

export function IconRuler(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20.5 7.5l-4-4L3.5 16.5l4 4L20.5 7.5z" />
      <path d="M14.5 5.5l2 2M11.5 8.5l1.5 1.5M8.5 11.5l2 2M5.5 14.5l1.5 1.5" />
    </svg>
  );
}

export function IconProtractor(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 18a9 9 0 0 1 18 0H3z" />
      <path d="M12 18v-3M7.5 18l1.2-2.2M16.5 18l-1.2-2.2" />
    </svg>
  );
}

export function IconShade(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <path d="M12 15v2m0 0l-2-1.5m2 1.5l2-1.5" />
    </svg>
  );
}

export function IconGrid(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </svg>
  );
}

export function IconCoords(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 20V4m0 0l-2.5 2.5M12 4l2.5 2.5" />
      <path d="M4 12h16m0 0l-2.5-2.5M20 12l-2.5 2.5" />
    </svg>
  );
}

export function IconChalk(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="14" rx="2" />
      <path d="M7 18v2M17 18v2M8 10h4M8 13h8" />
    </svg>
  );
}

export function IconPlain(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
    </svg>
  );
}

export function IconSplit(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="12" y1="4" x2="12" y2="20" />
    </svg>
  );
}

export function IconFull(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
    </svg>
  );
}

export function IconMagnet(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6 4v7a6 6 0 0 0 12 0V4" />
      <path d="M6 8h3M15 8h3" />
    </svg>
  );
}

export function IconUndo(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M9 14L4 9l5-5" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </svg>
  );
}

export function IconRedo(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M15 14l5-5-5-5" />
      <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
    </svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
      <path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />
    </svg>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 4v11m0 0l-4-4m4 4l4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

export function IconSave(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4z" />
      <path d="M8 4v5h7V4" />
      <rect x="8" y="13" width="8" height="7" rx="1" />
    </svg>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconChevronLeft(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

export function IconChevronRight(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}