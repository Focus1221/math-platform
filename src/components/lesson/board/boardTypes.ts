export interface Point {
  x: number;
  y: number;
}

export interface BoardCamera {
  panX: number;
  panY: number;
  zoom: number;
}

export type BoardViewMode = 'glass' | 'split' | 'full';
export type BoardBg = 'grid' | 'coords' | 'chalk' | 'plain';

export type BoardTool =
  | 'select'
  | 'pen'
  | 'highlighter'
  | 'laser'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'triangle'
  | 'circle'
  | 'point'
  | 'text'
  | 'eraser';

export type BoardElement =
  | {
      id: string;
      kind: 'pen';
      color: string;
      width: number;
      points: Point[];
    }
  | {
      id: string;
      kind: 'highlighter';
      color: string;
      width: number;
      points: Point[];
    }
  | {
      id: string;
      kind: 'line';
      color: string;
      width: number;
      start: Point;
      end: Point;
      showMeasure?: boolean;
    }
  | {
      id: string;
      kind: 'arrow';
      color: string;
      width: number;
      start: Point;
      end: Point;
      showMeasure?: boolean;
    }
  | {
      id: string;
      kind: 'rect';
      color: string;
      width: number;
      start: Point;
      end: Point;
      filled?: boolean;
      showMeasure?: boolean;
    }
  | {
      id: string;
      kind: 'triangle';
      color: string;
      width: number;
      p1: Point;
      p2: Point;
      p3: Point;
      filled?: boolean;
      showMeasure?: boolean;
    }
  | {
      id: string;
      kind: 'circle';
      color: string;
      width: number;
      center: Point;
      radius: number;
      filled?: boolean;
      showMeasure?: boolean;
    }
  | {
      id: string;
      kind: 'point';
      color: string;
      pos: Point;
      label: string;
      showCoords?: boolean;
    }
  | {
      id: string;
      kind: 'text';
      color: string;
      fontSize: number;
      pos: Point;
      text: string;
      isCard?: boolean;
      maxWidth?: number;
    };

export interface BoardPage {
  id: string;
  bg: BoardBg;
  elements: BoardElement[];
  undoStack: BoardElement[][];
  redoStack: BoardElement[][];
}

export interface BoardHandle {
  id: string;
  worldPt: Point;
}

export interface SnapResult {
  point: Point;
  kind: 'none' | 'grid' | 'anchor' | 'angle';
}

export interface DrawElementOptions {
  width: number;
  height: number;
  camera: BoardCamera;
  isCoords?: boolean;
  isDark?: boolean;
  isSelected?: boolean;
  showHandles?: boolean;
}

export const GRID_STEP = 28;
export const DEFAULT_CAMERA: BoardCamera = { panX: 0, panY: 0, zoom: 1 };

export const BOARD_COLORS = [
  { value: '#0F172A', label: 'Графит' },
  { value: '#FFFFFF', label: 'Белый мел' },
  { value: '#2563EB', label: 'Синий' },
  { value: '#E11D48', label: 'Красный' },
  { value: '#059669', label: 'Зелёный' },
  { value: '#EA580C', label: 'Оранжевый' },
  { value: '#FACC15', label: 'Жёлтый мел' },
];

export const BOARD_WIDTHS = [
  { value: 3, label: 'S' },
  { value: 6, label: 'M' },
  { value: 11, label: 'L' },
];

export function worldToScreen(
  pt: Point,
  width: number,
  height: number,
  cam: BoardCamera
): Point {
  return {
    x: width / 2 + cam.panX + pt.x * cam.zoom,
    y: height / 2 + cam.panY + pt.y * cam.zoom,
  };
}

export function screenToWorld(
  pt: Point,
  width: number,
  height: number,
  cam: BoardCamera
): Point {
  return {
    x: (pt.x - width / 2 - cam.panX) / cam.zoom,
    y: (pt.y - height / 2 - cam.panY) / cam.zoom,
  };
}

export function createEmptyPage(bg: BoardBg = 'grid'): BoardPage {
  return {
    id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    bg,
    elements: [],
    undoStack: [],
    redoStack: [],
  };
}

export function formatMathNum(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  if (Object.is(rounded, -0) || Math.abs(rounded) < 0.05) return '0';
  return String(rounded).replace('.', ',');
}

export function formatAreaNum(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  if (Object.is(rounded, -0) || Math.abs(rounded) < 0.005) return '0';
  return String(Number(rounded.toFixed(2))).replace('.', ',');
}

export function formatWorldCoordPair(worldPt: Point): string {
  const cx = worldPt.x / GRID_STEP;
  const cy = -worldPt.y / GRID_STEP;
  return `(${formatMathNum(cx)}; ${formatMathNum(cy)})`;
}

export function getNextPointLabel(elements: BoardElement[]): string {
  const used = new Set(
    elements
      .filter((el): el is Extract<BoardElement, { kind: 'point' }> => el.kind === 'point')
      .map((el) => el.label.toUpperCase())
  );
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < letters.length; i++) {
    if (!used.has(letters[i])) return letters[i];
  }
  return `P${used.size + 1}`;
}

function clipRayToRect(
  origin: Point,
  ux: number,
  uy: number,
  width: number,
  height: number,
  margin = 0
): { t0: number; t1: number } | null {
  const minX = margin;
  const maxX = width - margin;
  const minY = margin;
  const maxY = height - margin;

  let tMin = 0;
  let tMax = Infinity;

  if (Math.abs(ux) < 1e-9) {
    if (origin.x < minX || origin.x > maxX) return null;
  } else {
    let tx1 = (minX - origin.x) / ux;
    let tx2 = (maxX - origin.x) / ux;
    if (tx1 > tx2) [tx1, tx2] = [tx2, tx1];
    tMin = Math.max(tMin, tx1);
    tMax = Math.min(tMax, tx2);
  }

  if (Math.abs(uy) < 1e-9) {
    if (origin.y < minY || origin.y > maxY) return null;
  } else {
    let ty1 = (minY - origin.y) / uy;
    let ty2 = (maxY - origin.y) / uy;
    if (ty1 > ty2) [ty1, ty2] = [ty2, ty1];
    tMin = Math.max(tMin, ty1);
    tMax = Math.min(tMax, ty2);
  }

  if (tMax < tMin || !Number.isFinite(tMax)) return null;
  return { t0: tMin, t1: tMax };
}

export function collectAnchorPoints(
  elements: BoardElement[],
  excludeIds: Set<string> = new Set()
): Point[] {
  const anchors: Point[] = [];
  for (const el of elements) {
    if (excludeIds.has(el.id)) continue;
    switch (el.kind) {
      case 'line':
        anchors.push(el.start, el.end, {
          x: (el.start.x + el.end.x) / 2,
          y: (el.start.y + el.end.y) / 2,
        });
        break;
      case 'arrow':
        anchors.push(el.start);
        break;
      case 'rect':
        anchors.push(
          el.start,
          el.end,
          { x: el.start.x, y: el.end.y },
          { x: el.end.x, y: el.start.y },
          {
            x: (el.start.x + el.end.x) / 2,
            y: (el.start.y + el.end.y) / 2,
          }
        );
        break;
      case 'triangle':
        anchors.push(el.p1, el.p2, el.p3);
        break;
      case 'circle':
        anchors.push(el.center);
        break;
      case 'point':
        anchors.push(el.pos);
        break;
      default:
        break;
    }
  }
  return anchors;
}

export function findSnapPoint(
  rawWorld: Point,
  elements: BoardElement[],
  opts: {
    snapEnabled: boolean;
    bg: BoardBg;
    zoom: number;
    excludeIds?: Set<string>;
    angleAnchor?: Point | null;
  }
): SnapResult {
  if (!opts.snapEnabled) {
    return { point: rawWorld, kind: 'none' };
  }

  // 1. Приоритет: прилипание к вершинам и центрам других фигур
  const anchors = collectAnchorPoints(elements, opts.excludeIds);
  const anchorThreshold = 14 / opts.zoom;
  let bestAnchor: Point | null = null;
  let bestDist = anchorThreshold;

  for (const a of anchors) {
    const d = Math.hypot(rawWorld.x - a.x, rawWorld.y - a.y);
    if (d < bestDist) {
      bestDist = d;
      bestAnchor = a;
    }
  }

  if (bestAnchor) {
    return { point: bestAnchor, kind: 'anchor' };
  }

  // 2. Прилипание к углу (кратным 15°) для отрезков и лучей
  if (opts.angleAnchor) {
    const dx = rawWorld.x - opts.angleAnchor.x;
    const dy = rawWorld.y - opts.angleAnchor.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 12 / opts.zoom) {
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const nearest15 = Math.round(deg / 15) * 15;
      const diff = Math.abs(deg - nearest15);

      if (diff <= 5.5) {
        const isAxis = Math.abs(nearest15) % 90 === 0;
        const rad = (nearest15 * Math.PI) / 180;
        let targetDist = dist;

        if ((opts.bg === 'grid' || opts.bg === 'coords') && isAxis) {
          targetDist = Math.round(dist / GRID_STEP) * GRID_STEP;
        }

        return {
          point: {
            x: opts.angleAnchor.x + Math.cos(rad) * targetDist,
            y: opts.angleAnchor.y + Math.sin(rad) * targetDist,
          },
          kind: 'angle',
        };
      }
    }
  }

  // 3. Прилипание к узлам сетки
  if (opts.bg === 'grid' || opts.bg === 'coords') {
    return {
      point: {
        x: Math.round(rawWorld.x / GRID_STEP) * GRID_STEP,
        y: Math.round(rawWorld.y / GRID_STEP) * GRID_STEP,
      },
      kind: 'grid',
    };
  }

  return { point: rawWorld, kind: 'none' };
}

export function getElementPrimaryAnchor(el: BoardElement): Point {
  switch (el.kind) {
    case 'pen':
    case 'highlighter':
      return el.points[0] || { x: 0, y: 0 };
    case 'line':
    case 'arrow':
    case 'rect':
      return el.start;
    case 'triangle':
      return el.p1;
    case 'circle':
      return el.center;
    case 'point':
    case 'text':
      return el.pos;
  }
}

export function translateElement(
  el: BoardElement,
  dx: number,
  dy: number
): BoardElement {
  switch (el.kind) {
    case 'pen':
      return {
        ...el,
        points: el.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
      };
    case 'highlighter':
      return {
        ...el,
        points: el.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
      };
    case 'line':
      return {
        ...el,
        start: { x: el.start.x + dx, y: el.start.y + dy },
        end: { x: el.end.x + dx, y: el.end.y + dy },
      };
    case 'arrow':
      return {
        ...el,
        start: { x: el.start.x + dx, y: el.start.y + dy },
        end: { x: el.end.x + dx, y: el.end.y + dy },
      };
    case 'rect':
      return {
        ...el,
        start: { x: el.start.x + dx, y: el.start.y + dy },
        end: { x: el.end.x + dx, y: el.end.y + dy },
      };
    case 'triangle':
      return {
        ...el,
        p1: { x: el.p1.x + dx, y: el.p1.y + dy },
        p2: { x: el.p2.x + dx, y: el.p2.y + dy },
        p3: { x: el.p3.x + dx, y: el.p3.y + dy },
      };
    case 'circle':
      return {
        ...el,
        center: { x: el.center.x + dx, y: el.center.y + dy },
      };
    case 'point':
      return {
        ...el,
        pos: { x: el.pos.x + dx, y: el.pos.y + dy },
      };
    case 'text':
      return {
        ...el,
        pos: { x: el.pos.x + dx, y: el.pos.y + dy },
      };
  }
}

export function getElementHandles(el: BoardElement): BoardHandle[] {
  switch (el.kind) {
    case 'line':
    case 'arrow':
      return [
        { id: 'start', worldPt: el.start },
        { id: 'end', worldPt: el.end },
      ];
    case 'rect':
      return [
        { id: 'nw', worldPt: { x: el.start.x, y: el.start.y } },
        { id: 'ne', worldPt: { x: el.end.x, y: el.start.y } },
        { id: 'se', worldPt: { x: el.end.x, y: el.end.y } },
        { id: 'sw', worldPt: { x: el.start.x, y: el.end.y } },
      ];
    case 'triangle':
      return [
        { id: 'p1', worldPt: el.p1 },
        { id: 'p2', worldPt: el.p2 },
        { id: 'p3', worldPt: el.p3 },
      ];
    case 'circle':
      return [
        { id: 'center', worldPt: el.center },
        {
          id: 'radius',
          worldPt: { x: el.center.x + el.radius, y: el.center.y },
        },
      ];
    default:
      return [];
  }
}

export function updateElementHandle(
  el: BoardElement,
  handleId: string,
  nextWorldPt: Point
): BoardElement {
  switch (el.kind) {
    case 'line':
      return handleId === 'start'
        ? { ...el, start: nextWorldPt }
        : { ...el, end: nextWorldPt };
    case 'arrow':
      return handleId === 'start'
        ? { ...el, start: nextWorldPt }
        : { ...el, end: nextWorldPt };
    case 'rect':
      if (handleId === 'nw') return { ...el, start: nextWorldPt };
      if (handleId === 'se') return { ...el, end: nextWorldPt };
      if (handleId === 'ne') {
        return {
          ...el,
          start: { x: el.start.x, y: nextWorldPt.y },
          end: { x: nextWorldPt.x, y: el.end.y },
        };
      }
      if (handleId === 'sw') {
        return {
          ...el,
          start: { x: nextWorldPt.x, y: el.start.y },
          end: { x: el.end.x, y: nextWorldPt.y },
        };
      }
      return el;
    case 'triangle':
      if (handleId === 'p1') return { ...el, p1: nextWorldPt };
      if (handleId === 'p2') return { ...el, p2: nextWorldPt };
      return { ...el, p3: nextWorldPt };
    case 'circle':
      if (handleId === 'center') return { ...el, center: nextWorldPt };
      return {
        ...el,
        radius: Math.max(
          8,
          Math.hypot(nextWorldPt.x - el.center.x, nextWorldPt.y - el.center.y)
        ),
      };
    default:
      return el;
  }
}

export function getElementSummary(
  el: BoardElement,
  isCoords: boolean
): string | null {
  switch (el.kind) {
    case 'line': {
      const dx = el.end.x - el.start.x;
      const dy = el.end.y - el.start.y;
      const cm = Math.hypot(dx, dy) / GRID_STEP;
      const deg = Math.round(((Math.atan2(-dy, dx) * 180) / Math.PI + 360) % 360);
      if (isCoords) {
        return `L = ${formatMathNum(cm)} см · ${formatWorldCoordPair(el.start)} → ${formatWorldCoordPair(el.end)}`;
      }
      return `Отрезок · L = ${formatMathNum(cm)} см · ${deg}°`;
    }
    case 'arrow': {
      const dx = el.end.x - el.start.x;
      const dy = el.end.y - el.start.y;
      const deg = Math.round(((Math.atan2(-dy, dx) * 180) / Math.PI + 360) % 360);
      if (isCoords) {
        return `Луч · начало ${formatWorldCoordPair(el.start)} · ${deg}°`;
      }
      return `Луч · ∞ · угол ${deg}°`;
    }
    case 'rect': {
      const wCm = Math.abs(el.end.x - el.start.x) / GRID_STEP;
      const hCm = Math.abs(el.end.y - el.start.y) / GRID_STEP;
      const p = (wCm + hCm) * 2;
      const s = wCm * hCm;
      return `${formatMathNum(wCm)} × ${formatMathNum(hCm)} см · P = ${formatMathNum(p)} · S = ${formatAreaNum(s)}`;
    }
    case 'triangle': {
      const a = Math.hypot(el.p2.x - el.p1.x, el.p2.y - el.p1.y) / GRID_STEP;
      const b = Math.hypot(el.p3.x - el.p2.x, el.p3.y - el.p2.y) / GRID_STEP;
      const c = Math.hypot(el.p1.x - el.p3.x, el.p1.y - el.p3.y) / GRID_STEP;
      const p = a + b + c;
      const area =
        Math.abs(
          (el.p1.x * (el.p2.y - el.p3.y) +
            el.p2.x * (el.p3.y - el.p1.y) +
            el.p3.x * (el.p1.y - el.p2.y)) /
            2
        ) /
        (GRID_STEP * GRID_STEP);
      return `P = ${formatMathNum(p)} см · S = ${formatAreaNum(area)} см²`;
    }
    case 'circle': {
      const rCm = el.radius / GRID_STEP;
      return `R = ${formatMathNum(rCm)} см · D = ${formatMathNum(rCm * 2)} см`;
    }
    case 'point':
      return isCoords
        ? `Точка ${el.label}${formatWorldCoordPair(el.pos)}`
        : `Точка ${el.label}`;
    case 'text':
      return el.isCard ? 'Стикер' : 'Текст';
    default:
      return null;
  }
}

export function getElementBoundsWorld(el: BoardElement): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  switch (el.kind) {
    case 'pen':
    case 'highlighter': {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of el.points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
      return { minX, minY, maxX, maxY };
    }
    case 'line':
    case 'arrow':
    case 'rect':
      return {
        minX: Math.min(el.start.x, el.end.x),
        minY: Math.min(el.start.y, el.end.y),
        maxX: Math.max(el.start.x, el.end.x),
        maxY: Math.max(el.start.y, el.end.y),
      };
    case 'triangle':
      return {
        minX: Math.min(el.p1.x, el.p2.x, el.p3.x),
        minY: Math.min(el.p1.y, el.p2.y, el.p3.y),
        maxX: Math.max(el.p1.x, el.p2.x, el.p3.x),
        maxY: Math.max(el.p1.y, el.p2.y, el.p3.y),
      };
    case 'circle':
      return {
        minX: el.center.x - el.radius,
        minY: el.center.y - el.radius,
        maxX: el.center.x + el.radius,
        maxY: el.center.y + el.radius,
      };
    case 'point':
      return {
        minX: el.pos.x - 10,
        minY: el.pos.y - 10,
        maxX: el.pos.x + 10,
        maxY: el.pos.y + 10,
      };
    case 'text': {
      const box = getTextElementBox(el);
      return {
        minX: el.pos.x,
        minY: el.pos.y,
        maxX: el.pos.x + box.w,
        maxY: el.pos.y + box.h,
      };
    }
  }
}

export function elementIntersectsRect(
  el: BoardElement,
  rect: { minX: number; minY: number; maxX: number; maxY: number }
): boolean {
  if (el.kind === 'arrow') {
    const dx = el.end.x - el.start.x;
    const dy = el.end.y - el.start.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) {
      return (
        el.start.x >= rect.minX &&
        el.start.x <= rect.maxX &&
        el.start.y >= rect.minY &&
        el.start.y <= rect.maxY
      );
    }
    const clipped = clipRayToRect(
      { x: el.start.x - rect.minX, y: el.start.y - rect.minY },
      dx / dist,
      dy / dist,
      rect.maxX - rect.minX,
      rect.maxY - rect.minY,
      0
    );
    return clipped !== null;
  }

  const b = getElementBoundsWorld(el);
  return (
    b.minX <= rect.maxX &&
    b.maxX >= rect.minX &&
    b.minY <= rect.maxY &&
    b.maxY >= rect.minY
  );
}

/* ============================================================================
   ОТРИСОВКА ФОНА, ПЛАШЕК, ДРОБЕЙ В ТЕКСТЕ И ФИГУР
   ============================================================================ */
function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawMeasurePill(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  isDark = false,
  accent = false
): void {
  ctx.save();
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  const metrics = ctx.measureText(text);
  const padX = 7;
  const h = 20;
  const w = Math.ceil(metrics.width + padX * 2);
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h / 2);

  fillRoundedRect(ctx, x, y, w, h, 7);
  if (accent) {
    ctx.fillStyle = isDark ? '#34D399' : '#4F46E5';
    ctx.fill();
    ctx.fillStyle = isDark ? '#052E16' : '#FFFFFF';
  } else {
    ctx.fillStyle = isDark ? 'rgba(9, 31, 25, 0.94)' : 'rgba(255, 255, 255, 0.96)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = isDark ? 'rgba(250, 204, 21, 0.6)' : '#CBD5E1';
    ctx.stroke();
    ctx.fillStyle = isDark ? '#FEF08A' : '#0F172A';
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
}

export function drawSnapIndicator(
  ctx: CanvasRenderingContext2D,
  snap: SnapResult,
  width: number,
  height: number,
  cam: BoardCamera
): void {
  if (snap.kind === 'none') return;
  const sp = worldToScreen(snap.point, width, height, cam);
  ctx.save();
  const color =
    snap.kind === 'anchor'
      ? '#10B981'
      : snap.kind === 'angle'
        ? '#F59E0B'
        : '#6366F1';
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.arc(sp.x, sp.y, snap.kind === 'anchor' ? 8 : 5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBoardBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bg: BoardBg,
  cam: BoardCamera
): void {
  if (bg === 'plain') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const origin = worldToScreen({ x: 0, y: 0 }, width, height, cam);
  const stepPx = GRID_STEP * cam.zoom;

  const drawGrid = (strokeColor: string) => {
    if (stepPx < 8) return;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;
    ctx.beginPath();

    const startX = ((origin.x % stepPx) + stepPx) % stepPx;
    for (let x = startX; x < width; x += stepPx) {
      const rx = Math.round(x) + 0.5;
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, height);
    }

    const startY = ((origin.y % stepPx) + stepPx) % stepPx;
    for (let y = startY; y < height; y += stepPx) {
      const ry = Math.round(y) + 0.5;
      ctx.moveTo(0, ry);
      ctx.lineTo(width, ry);
    }
    ctx.stroke();
  };

  if (bg === 'chalk') {
    ctx.fillStyle = '#0D2B22';
    ctx.fillRect(0, 0, width, height);
    drawGrid('rgba(255, 255, 255, 0.08)');
    return;
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  drawGrid(bg === 'coords' ? '#E2E8F0' : '#DBEAFE');

  if (bg === 'coords') {
    const ox = origin.x;
    const oy = origin.y;

    ctx.strokeStyle = '#1E293B';
    ctx.fillStyle = '#1E293B';
    ctx.lineWidth = 2;

    if (oy >= -20 && oy <= height + 20) {
      ctx.beginPath();
      ctx.moveTo(10, oy);
      ctx.lineTo(width - 14, oy);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(width - 8, oy);
      ctx.lineTo(width - 20, oy - 6);
      ctx.lineTo(width - 20, oy + 6);
      ctx.closePath();
      ctx.fill();
    }

    if (ox >= -20 && ox <= width + 20) {
      ctx.beginPath();
      ctx.moveTo(ox, height - 10);
      ctx.lineTo(ox, 14);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ox, 8);
      ctx.lineTo(ox - 6, 20);
      ctx.lineTo(ox + 6, 20);
      ctx.closePath();
      ctx.fill();
    }

    ctx.font = '700 11px ui-monospace, monospace';
    ctx.fillStyle = '#334155';
    const labelEvery = stepPx < 22 ? 2 : 1;

    if (oy >= -10 && oy <= height + 10) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const minU = Math.ceil((20 - ox) / stepPx);
      const maxU = Math.floor((width - 28 - ox) / stepPx);
      for (let u = minU; u <= maxU; u++) {
        if (u === 0) continue;
        const x = ox + u * stepPx;
        ctx.beginPath();
        ctx.moveTo(x, oy - 4);
        ctx.lineTo(x, oy + 4);
        ctx.stroke();
        if (u % labelEvery === 0) {
          ctx.fillText(String(u), x, oy + 7);
        }
      }
    }

    if (ox >= -10 && ox <= width + 10) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const minU = Math.ceil((oy - (height - 20)) / stepPx);
      const maxU = Math.floor((oy - 28) / stepPx);
      for (let u = minU; u <= maxU; u++) {
        if (u === 0) continue;
        const y = oy - u * stepPx;
        ctx.beginPath();
        ctx.moveTo(ox - 4, y);
        ctx.lineTo(ox + 4, y);
        ctx.stroke();
        if (u % labelEvery === 0) {
          ctx.fillText(String(u), ox - 8, y);
        }
      }
    }

    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillStyle = '#0F172A';
    if (ox >= 12 && ox <= width - 12 && oy >= 12 && oy <= height - 12) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('0', ox - 7, oy + 6);
    }
    if (oy >= 10 && oy <= height - 22) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('x', width - 14, oy + 10);
    }
    if (ox >= 10 && ox <= width - 22) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('y', ox + 10, 12);
    }
  }
}

/* Поддержка красивых двухэтажных дробей в тексте (например, 3/4, x/2) */
const FRAC_REGEX = /([0-9a-zA-Zа-яА-ЯёЁ]+)\/([0-9a-zA-Zа-яА-ЯёЁ]+)/g;

interface MathTextToken {
  kind: 'text' | 'frac';
  value: string;
  num?: string;
  den?: string;
}

function tokenizeMathLine(line: string): MathTextToken[] {
  const tokens: MathTextToken[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  FRAC_REGEX.lastIndex = 0;

  while ((match = FRAC_REGEX.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ kind: 'text', value: line.slice(lastIdx, match.index) });
    }
    tokens.push({
      kind: 'frac',
      value: match[0],
      num: match[1],
      den: match[2],
    });
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < line.length) {
    tokens.push({ kind: 'text', value: line.slice(lastIdx) });
  }

  return tokens.length > 0 ? tokens : [{ kind: 'text', value: '' }];
}

function hasFractionInLine(line: string): boolean {
  FRAC_REGEX.lastIndex = 0;
  return FRAC_REGEX.test(line);
}

function wrapLines(text: string, maxChars: number): string[] {
  const result: string[] = [];
  for (const rawLine of text.split('\n')) {
    if (rawLine.length <= maxChars) {
      result.push(rawLine);
      continue;
    }
    const words = rawLine.split(' ');
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ' ' + word;
      } else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result.length > 0 ? result : [''];
}

export function getTextElementBox(
  el: Extract<BoardElement, { kind: 'text' }>
): {
  lines: string[];
  lineHeights: number[];
  w: number;
  h: number;
  padX: number;
  padY: number;
} {
  const padX = el.isCard ? 14 : 8;
  const padY = el.isCard ? 11 : 6;
  const maxWidth = el.maxWidth || (el.isCard ? 340 : 440);
  const approxCharW = el.fontSize * 0.6;
  const maxChars = Math.max(12, Math.floor((maxWidth - padX * 2) / approxCharW));
  const lines = wrapLines(el.text, maxChars);

  const lineHeights = lines.map((line) =>
    Math.round(el.fontSize * (hasFractionInLine(line) ? 1.85 : 1.38))
  );
  const longest = Math.max(...lines.map((l) => l.length), 3);
  const w = Math.min(maxWidth, Math.max(64, Math.ceil(longest * approxCharW) + padX * 2));
  const h = lineHeights.reduce((sum, lh) => sum + lh, 0) + padY * 2;

  return { lines, lineHeights, w, h, padX, padY };
}

function drawMathLine(
  ctx: CanvasRenderingContext2D,
  line: string,
  startX: number,
  centerY: number,
  fontSize: number,
  weight: string,
  color: string
) {
  const tokens = tokenizeMathLine(line);
  let cursorX = startX;
  const fracFont = Math.max(9, Math.round(fontSize * 0.72));

  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  for (const tok of tokens) {
    if (tok.kind === 'text') {
      ctx.font = `${weight} ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tok.value, cursorX, centerY);
      cursorX += ctx.measureText(tok.value).width;
    } else if (tok.num && tok.den) {
      ctx.font = `800 ${fracFont}px ui-monospace, SFMono-Regular, monospace`;
      const numW = ctx.measureText(tok.num).width;
      const denW = ctx.measureText(tok.den).width;
      const barW = Math.max(numW, denW) + 6;
      const midX = cursorX + barW / 2;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(tok.num, midX, centerY - 2);

      ctx.lineWidth = Math.max(1.4, fontSize * 0.08);
      ctx.beginPath();
      ctx.moveTo(cursorX + 1, centerY);
      ctx.lineTo(cursorX + barW - 1, centerY);
      ctx.stroke();

      ctx.textBaseline = 'top';
      ctx.fillText(tok.den, midX, centerY + 2);

      cursorX += barW + 2;
    }
  }
}

export function drawBoardElement(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  opts: DrawElementOptions
): void {
  const {
    width,
    height,
    camera,
    isCoords = false,
    isDark = false,
    isSelected = false,
    showHandles = false,
  } = opts;

  const toScr = (p: Point) => worldToScreen(p, width, height, camera);
  const ink = isDark && el.color === '#0F172A' ? '#F8FAFC' : el.color;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.kind === 'text') {
    const pt = toScr(el.pos);
    const box = getTextElementBox(el);
    const sw = box.w * camera.zoom;
    const sh = box.h * camera.zoom;
    const fontPx = Math.max(10, el.fontSize * camera.zoom);

    if (el.isCard) {
      fillRoundedRect(ctx, pt.x, pt.y, sw, sh, 14 * camera.zoom);
      ctx.fillStyle = isDark
        ? 'rgba(15, 47, 38, 0.95)'
        : 'rgba(255, 251, 235, 0.97)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isDark ? 'rgba(250, 204, 21, 0.6)' : '#F59E0B';
      ctx.stroke();
    } else if (isSelected) {
      fillRoundedRect(ctx, pt.x - 4, pt.y - 4, sw + 8, sh + 8, 10);
      ctx.fillStyle = 'rgba(99, 102, 241, 0.08)';
      ctx.fill();
    }

    const textColor = el.isCard
      ? isDark
        ? '#FEF3C7'
        : '#451A03'
      : ink;
    const weight = el.isCard ? '700' : '800';

    let yCursor = pt.y + box.padY * camera.zoom;
    box.lines.forEach((line, idx) => {
      const lh = box.lineHeights[idx] * camera.zoom;
      drawMathLine(
        ctx,
        line,
        pt.x + box.padX * camera.zoom,
        yCursor + lh / 2,
        fontPx,
        weight,
        textColor
      );
      yCursor += lh;
    });

    if (isSelected) {
      ctx.strokeStyle = '#6366F1';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(pt.x - 4, pt.y - 4, sw + 8, sh + 8);
    }

    ctx.restore();
    return;
  }

  if (el.kind === 'point') {
    const sp = toScr(el.pos);
    const r = Math.max(5, 6 * Math.sqrt(camera.zoom));

    ctx.fillStyle = ink;
    ctx.strokeStyle = isDark ? '#0D2B22' : '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const text =
      isCoords && el.showCoords !== false
        ? `${el.label}${formatWorldCoordPair(el.pos)}`
        : el.label;

    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(text, sp.x + r + 5, sp.y - 3);

    if (isSelected) {
      ctx.strokeStyle = '#6366F1';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  if (el.kind === 'pen' || el.kind === 'highlighter') {
    const pts = el.points;
    if (pts.length === 0) {
      ctx.restore();
      return;
    }

    const isHighlighter = el.kind === 'highlighter';
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = Math.max(1.5, (isHighlighter ? el.width * 3.2 : el.width) * camera.zoom);
    ctx.globalAlpha = isHighlighter ? 0.34 : 1;

    const first = toScr(pts[0]);
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(first.x, first.y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < pts.length - 1; i++) {
        const p1 = toScr(pts[i]);
        const p2 = toScr(pts[i + 1]);
        ctx.quadraticCurveTo(p1.x, p1.y, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
      }
      const last = toScr(pts[pts.length - 1]);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }

    if (isSelected) {
      ctx.globalAlpha = 1;
      const b = getElementBoundsWorld(el);
      const tl = toScr({ x: b.minX, y: b.minY });
      const br = toScr({ x: b.maxX, y: b.maxY });
      ctx.strokeStyle = '#6366F1';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(tl.x - 6, tl.y - 6, br.x - tl.x + 12, br.y - tl.y + 12);
    }

    ctx.restore();
    return;
  }

  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(1.6, el.width * camera.zoom);
  const endpointR = Math.max(4.5, el.width * 1.15 * Math.sqrt(camera.zoom));

  // ОТРЕЗОК — с чёткими точками на обоих концах (●────●)
  if (el.kind === 'line') {
    const start = toScr(el.start);
    const end = toScr(el.end);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const distScreen = Math.hypot(dx, dy);

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    // Концевые точки отрезка
    ctx.fillStyle = ink;
    ctx.strokeStyle = isDark ? '#0D2B22' : '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(start.x, start.y, endpointR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (distScreen > 2) {
      ctx.beginPath();
      ctx.arc(end.x, end.y, endpointR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (el.showMeasure && distScreen > 18) {
      const worldLenCm =
        Math.hypot(el.end.x - el.start.x, el.end.y - el.start.y) / GRID_STEP;
      const midX = (start.x + end.x) / 2;
      const midY = (start.y + end.y) / 2;
      const nx = -dy / distScreen;
      const ny = dx / distScreen;
      drawMeasurePill(
        ctx,
        `${formatMathNum(worldLenCm)} см`,
        midX + nx * 18,
        midY + ny * 18,
        isDark
      );
    }
  } else if (el.kind === 'arrow') {
    // ЛУЧ — точка начала и бесконечная линия до края доски со стрелкой (●─────────→)
    const start = toScr(el.start);
    const end = toScr(el.end);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const distScreen = Math.hypot(dx, dy);

    if (distScreen > 3) {
      const ux = dx / distScreen;
      const uy = dy / distScreen;
      const clipped = clipRayToRect(start, ux, uy, width, height, 6);

      if (clipped) {
        const p0 = { x: start.x + ux * clipped.t0, y: start.y + uy * clipped.t0 };
        const p1 = { x: start.x + ux * clipped.t1, y: start.y + uy * clipped.t1 };

        // Подсветка выделенного луча вдоль самой линии
        if (isSelected) {
          ctx.save();
          ctx.strokeStyle = 'rgba(99, 102, 241, 0.35)';
          ctx.lineWidth = Math.max(8, el.width * camera.zoom + 6);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.restore();
        }

        // Линия луча до края экрана
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(1.6, el.width * camera.zoom);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        // Стрелка на краю экрана, показывающая уход в бесконечность
        const angle = Math.atan2(uy, ux);
        const headLen = Math.max(13, el.width * 3.2 * Math.sqrt(camera.zoom));
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(
          p1.x - headLen * Math.cos(angle - Math.PI / 6),
          p1.y - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          p1.x - headLen * Math.cos(angle + Math.PI / 6),
          p1.y - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
      }

      if (el.showMeasure) {
        const deg = Math.round(((Math.atan2(-dy, dx) * 180) / Math.PI + 360) % 360);
        const nx = -uy;
        const ny = ux;
        const label = isCoords
          ? `${formatWorldCoordPair(el.start)} · ${deg}°`
          : `${deg}°`;
        drawMeasurePill(
          ctx,
          label,
          start.x + ux * 52 + nx * 18,
          start.y + uy * 52 + ny * 18,
          isDark
        );
      }
    }

    // Точка начала луча
    ctx.fillStyle = ink;
    ctx.strokeStyle = isDark ? '#0D2B22' : '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(start.x, start.y, endpointR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (el.kind === 'rect') {
    const start = toScr(el.start);
    const end = toScr(el.end);
    const x = Math.min(start.x, end.x);
    const y = Math.min(start.y, end.y);
    const w = Math.abs(end.x - start.x);
    const h = Math.abs(end.y - start.y);

    if (el.filled) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = ink;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
    ctx.strokeRect(x, y, w, h);

    if (el.showMeasure && w > 20 && h > 20) {
      const wCm = Math.abs(el.end.x - el.start.x) / GRID_STEP;
      const hCm = Math.abs(el.end.y - el.start.y) / GRID_STEP;
      drawMeasurePill(ctx, `${formatMathNum(wCm)} см`, x + w / 2, y - 14, isDark);
      drawMeasurePill(ctx, `${formatMathNum(hCm)} см`, x + w + 26, y + h / 2, isDark);
    }
  } else if (el.kind === 'triangle') {
    const s1 = toScr(el.p1);
    const s2 = toScr(el.p2);
    const s3 = toScr(el.p3);

    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.lineTo(s3.x, s3.y);
    ctx.closePath();

    if (el.filled) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();

    if (el.showMeasure) {
      const edges: [Point, Point, Point, Point][] = [
        [el.p1, el.p2, s1, s2],
        [el.p2, el.p3, s2, s3],
        [el.p3, el.p1, s3, s1],
      ];
      for (const [wA, wB, scrA, scrB] of edges) {
        const scrDist = Math.hypot(scrB.x - scrA.x, scrB.y - scrA.y);
        if (scrDist < 24) continue;
        const lenCm = Math.hypot(wB.x - wA.x, wB.y - wA.y) / GRID_STEP;
        drawMeasurePill(
          ctx,
          `${formatMathNum(lenCm)} см`,
          (scrA.x + scrB.x) / 2,
          (scrA.y + scrB.y) / 2,
          isDark
        );
      }
    }
  } else if (el.kind === 'circle') {
    const sc = toScr(el.center);
    const sr = el.radius * camera.zoom;

    ctx.beginPath();
    ctx.arc(sc.x, sc.y, sr, 0, Math.PI * 2);
    if (el.filled) {
      ctx.save();
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();

    if (sr > 12) {
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, Math.max(2.5, el.width * 0.65 * camera.zoom), 0, Math.PI * 2);
      ctx.fill();
    }

    if (el.showMeasure && sr > 18) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y);
      ctx.lineTo(sc.x + sr, sc.y);
      ctx.stroke();
      ctx.restore();

      const rCm = el.radius / GRID_STEP;
      drawMeasurePill(ctx, `R = ${formatMathNum(rCm)} см`, sc.x + sr / 2, sc.y - 15, isDark);
    }
  }

  // Пунктирная рамка выделения и живые ручки редактирования
  if (isSelected) {
    if (el.kind !== 'arrow') {
      const b = getElementBoundsWorld(el);
      const tl = toScr({ x: b.minX, y: b.minY });
      const br = toScr({ x: b.maxX, y: b.maxY });

      ctx.strokeStyle = '#6366F1';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(tl.x - 7, tl.y - 7, br.x - tl.x + 14, br.y - tl.y + 14);
      ctx.setLineDash([]);
    }

    if (showHandles) {
      const handles = getElementHandles(el);
      for (const h of handles) {
        const hp = toScr(h.worldPt);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#4F46E5';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function distToRay(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function pointInTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
  const sign = (p1: Point, p2: Point, p3: Point) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const d1 = sign(p, a, b);
  const d2 = sign(p, b, c);
  const d3 = sign(p, c, a);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

export function hitTestElement(
  el: BoardElement,
  worldPt: Point,
  zoom = 1
): boolean {
  const baseRadius = 14 / zoom;

  switch (el.kind) {
    case 'text': {
      const box = getTextElementBox(el);
      return (
        worldPt.x >= el.pos.x - 6 / zoom &&
        worldPt.x <= el.pos.x + box.w + 6 / zoom &&
        worldPt.y >= el.pos.y - 6 / zoom &&
        worldPt.y <= el.pos.y + box.h + 6 / zoom
      );
    }
    case 'point':
      return Math.hypot(worldPt.x - el.pos.x, worldPt.y - el.pos.y) <= 16 / zoom;

    case 'pen':
    case 'highlighter': {
      const pts = el.points;
      if (pts.length === 0) return false;
      const r = Math.max(baseRadius, el.width * (el.kind === 'highlighter' ? 2.2 : 1.5));
      if (pts.length === 1) {
        return Math.hypot(worldPt.x - pts[0].x, worldPt.y - pts[0].y) <= r;
      }
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(worldPt, pts[i], pts[i + 1]) <= r) return true;
      }
      return false;
    }

    case 'line':
      return (
        distToSegment(worldPt, el.start, el.end) <=
        Math.max(baseRadius, el.width * 1.6)
      );

    case 'arrow':
      return (
        distToRay(worldPt, el.start, el.end) <=
        Math.max(baseRadius, el.width * 1.6)
      );

    case 'rect': {
      const x1 = Math.min(el.start.x, el.end.x);
      const x2 = Math.max(el.start.x, el.end.x);
      const y1 = Math.min(el.start.y, el.end.y);
      const y2 = Math.max(el.start.y, el.end.y);
      if (
        el.filled &&
        worldPt.x >= x1 &&
        worldPt.x <= x2 &&
        worldPt.y >= y1 &&
        worldPt.y <= y2
      ) {
        return true;
      }
      const thr = Math.max(baseRadius, el.width * 1.6);
      const tl = { x: x1, y: y1 };
      const tr = { x: x2, y: y1 };
      const br = { x: x2, y: y2 };
      const bl = { x: x1, y: y2 };
      return (
        distToSegment(worldPt, tl, tr) <= thr ||
        distToSegment(worldPt, tr, br) <= thr ||
        distToSegment(worldPt, br, bl) <= thr ||
        distToSegment(worldPt, bl, tl) <= thr
      );
    }

    case 'triangle': {
      if (el.filled && pointInTriangle(worldPt, el.p1, el.p2, el.p3)) {
        return true;
      }
      const thr = Math.max(baseRadius, el.width * 1.6);
      return (
        distToSegment(worldPt, el.p1, el.p2) <= thr ||
        distToSegment(worldPt, el.p2, el.p3) <= thr ||
        distToSegment(worldPt, el.p3, el.p1) <= thr
      );
    }

    case 'circle': {
      const d = Math.hypot(worldPt.x - el.center.x, worldPt.y - el.center.y);
      if (el.filled && d <= el.radius) return true;
      const thr = Math.max(baseRadius, el.width * 1.6);
      return Math.abs(d - el.radius) <= thr || d <= 12 / zoom;
    }
  }
}