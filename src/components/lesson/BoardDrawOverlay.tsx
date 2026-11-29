'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { playSound } from '@/lib/audio/sound';
import {
  BOARD_COLORS,
  BOARD_WIDTHS,
  GRID_STEP,
  createEmptyPage,
  drawBoardBackground,
  drawBoardElement,
  drawCoordHoverCursor,
  getCoordOrigin,
  hitTestElement,
  snapPoint,
  type BoardBg,
  type BoardElement,
  type BoardPage,
  type BoardTool,
  type BoardViewMode,
  type Point,
} from './board/boardTypes';
import BoardGeoTools, {
  snapPointToRulerEdge,
  type RulerState,
} from './board/BoardGeoTools';
import {
  IconArrow,
  IconChalk,
  IconChevronLeft,
  IconChevronRight,
  IconCircle,
  IconClose,
  IconCompass,
  IconCoords,
  IconCursor,
  IconDownload,
  IconEraser,
  IconEye,
  IconEyeOff,
  IconFull,
  IconGlass,
  IconGrid,
  IconHighlighter,
  IconLaser,
  IconLine,
  IconMagnet,
  IconPen,
  IconPlain,
  IconPlus,
  IconProtractor,
  IconRect,
  IconRedo,
  IconRuler,
  IconSave,
  IconShade,
  IconSplit,
  IconTrash,
  IconUndo,
} from './board/BoardIcons';
import type { Material, Topic } from '@/types/db';

interface LaserSample {
  x: number;
  y: number;
  t: number;
}

interface StoredBoardSnapshot {
  pageIdx: number;
  pages: { id: string; bg: BoardBg; elements: BoardElement[] }[];
}

type OpenPopover = 'none' | 'shapes' | 'geo' | 'style' | 'bg';

interface Props {
  onExitBoard: () => void;
  topic?: Topic | null;
  isTeacher?: boolean;
  onMaterialSaved?: (material: Material) => void;
  onLayoutChange?: (mode: BoardViewMode) => void;
}

const SHAPE_TOOLS: { id: BoardTool; label: string; Icon: typeof IconLine }[] = [
  { id: 'line', label: 'Отрезок', Icon: IconLine },
  { id: 'arrow', label: 'Луч', Icon: IconArrow },
  { id: 'rect', label: 'Прямоуг.', Icon: IconRect },
  { id: 'circle', label: 'Круг', Icon: IconCircle },
];

const BG_LIST: { id: BoardBg; label: string; Icon: typeof IconGrid }[] = [
  { id: 'grid', label: 'Клетка', Icon: IconGrid },
  { id: 'coords', label: 'Оси X/Y', Icon: IconCoords },
  { id: 'chalk', label: 'Меловая', Icon: IconChalk },
  { id: 'plain', label: 'Чистый лист', Icon: IconPlain },
];

function getBoardStorageKey(topicId?: string | null): string {
  return `mathhub_board_v1_${topicId || 'global'}`;
}

export default function BoardDrawOverlay({
  onExitBoard,
  topic = null,
  isTeacher = false,
  onMaterialSaved,
  onLayoutChange,
}: Props) {
  const supabase = createClient();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewMode, setViewMode] = useState<BoardViewMode>('glass');
  const [pages, setPages] = useState<BoardPage[]>(() => [createEmptyPage('grid')]);
  const [pageIdx, setPageIdx] = useState(0);

  const [tool, setTool] = useState<BoardTool>('pen');
  const [lastShapeTool, setLastShapeTool] = useState<BoardTool>('line');
  const [color, setColor] = useState<string>('#2563EB');
  const [width, setWidth] = useState<number>(3);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [showMeasurements, setShowMeasurements] = useState<boolean>(true);
  const [shadeOpen, setShadeOpen] = useState<boolean>(false);
  const [shadeTopPct, setShadeTopPct] = useState<number>(52);
  const [chromeHidden, setChromeHidden] = useState<boolean>(false);
  const [openPopover, setOpenPopover] = useState<OpenPopover>('none');

  const [showRuler, setShowRuler] = useState<boolean>(false);
  const [showProtractor, setShowProtractor] = useState<boolean>(false);
  const [showCompass, setShowCompass] = useState<boolean>(false);
  const [ruler, setRuler] = useState<RulerState>({
    x: 64,
    y: 160,
    angle: 0,
    length: 392,
  });

  const [savingToLesson, setSavingToLesson] = useState<boolean>(false);
  const [toast, setToast] = useState<string>('');

  const activeDraftRef = useRef<BoardElement | null>(null);
  const hoverCoordRef = useRef<Point | null>(null);
  const eraseSnapshotRef = useRef<BoardElement[] | null>(null);
  const erasedDuringDragRef = useRef<boolean>(false);
  const laserTrailRef = useRef<LaserSample[]>([]);
  const laserRafRef = useRef<number | null>(null);
  const pointerDownRef = useRef<boolean>(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safePageIdx = Math.min(pageIdx, Math.max(0, pages.length - 1));
  const currentPage = pages[safePageIdx];
  const pagesRef = useRef(pages);
  const safePageIdxRef = useRef(safePageIdx);

  const boardStorageKey = getBoardStorageKey(topic?.id);
  const loadedStorageKeyRef = useRef<string | null>(null);

  useEffect(() => {
    pagesRef.current = pages;
    safePageIdxRef.current = safePageIdx;
  }, [pages, safePageIdx]);

  // Восстановление сохранённых листов доски при открытии или смене темы
  useEffect(() => {
    loadedStorageKeyRef.current = null;
    try {
      const raw = window.localStorage.getItem(boardStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredBoardSnapshot>;
        if (Array.isArray(parsed.pages) && parsed.pages.length > 0) {
          const restored: BoardPage[] = parsed.pages.slice(0, 10).map((p, idx) => ({
            id: typeof p.id === 'string' ? p.id : `page-restored-${idx}`,
            bg:
              p.bg === 'grid' ||
              p.bg === 'coords' ||
              p.bg === 'chalk' ||
              p.bg === 'plain'
                ? p.bg
                : 'grid',
            elements: Array.isArray(p.elements) ? p.elements : [],
            undoStack: [],
            redoStack: [],
          }));
          setPages(restored);
          setPageIdx(
            Math.min(
              Math.max(0, Number(parsed.pageIdx) || 0),
              restored.length - 1
            )
          );
          loadedStorageKeyRef.current = boardStorageKey;
          return;
        }
      }
    } catch {
      // Игнорируем повреждённый кэш или ограничения приватного режима
    }

    setPages([createEmptyPage('grid')]);
    setPageIdx(0);
    loadedStorageKeyRef.current = boardStorageKey;
  }, [boardStorageKey]);

  // Автосохранение листов доски при каждом изменении
  useEffect(() => {
    if (loadedStorageKeyRef.current !== boardStorageKey) return;
    try {
      const snapshot: StoredBoardSnapshot = {
        pageIdx: safePageIdx,
        pages: pages.map((p) => ({
          id: p.id,
          bg: p.bg,
          elements: p.elements,
        })),
      };
      window.localStorage.setItem(boardStorageKey, JSON.stringify(snapshot));
    } catch {
      // Игнорируем переполнение localStorage
    }
  }, [pages, safePageIdx, boardStorageKey]);

  useEffect(() => {
    onLayoutChange?.(viewMode);
  }, [viewMode, onLayoutChange]);

  useEffect(() => {
    if (viewMode !== 'full') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [viewMode]);

  useEffect(() => {
    return () => {
      onLayoutChange?.('glass');
      if (laserRafRef.current) cancelAnimationFrame(laserRafRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [onLayoutChange]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }, []);

  const redrawMain = useCallback(() => {
    const canvas = mainCanvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const page = pagesRef.current[safePageIdxRef.current];
    if (!page) return;

    const isDark = viewMode !== 'glass' && page.bg === 'chalk';
    const coordOrigin =
      viewMode !== 'glass' && page.bg === 'coords'
        ? getCoordOrigin(rect.width, rect.height)
        : null;

    if (viewMode !== 'glass') {
      drawBoardBackground(ctx, rect.width, rect.height, page.bg);
    }

    for (const el of page.elements) {
      drawBoardElement(ctx, el, { coordOrigin, isDark });
    }
  }, [viewMode]);

  const redrawLive = useCallback(() => {
    const canvas = liveCanvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const page = pagesRef.current[safePageIdxRef.current];
    const isDark = viewMode !== 'glass' && page?.bg === 'chalk';
    const coordOrigin =
      viewMode !== 'glass' && page?.bg === 'coords'
        ? getCoordOrigin(rect.width, rect.height)
        : null;

    if (coordOrigin && hoverCoordRef.current && !activeDraftRef.current) {
      drawCoordHoverCursor(ctx, hoverCoordRef.current, coordOrigin);
    }

    if (activeDraftRef.current) {
      drawBoardElement(ctx, activeDraftRef.current, {
        coordOrigin,
        isDark,
        isLiveDraft: true,
      });
    }

    const now = performance.now();
    const lifetimeMs = 1100;
    laserTrailRef.current = laserTrailRef.current.filter(
      (sample) => now - sample.t < lifetimeMs
    );
    const trail = laserTrailRef.current;

    if (trail.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 1; i < trail.length; i++) {
        const prev = trail[i - 1];
        const curr = trail[i];
        const alpha = Math.max(0, 1 - (now - curr.t) / lifetimeMs);
        ctx.strokeStyle = `rgba(244, 63, 94, ${alpha * 0.9})`;
        ctx.lineWidth = 3 + alpha * 6;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }

      const head = trail[trail.length - 1];
      const headAlpha = Math.max(0, 1 - (now - head.t) / lifetimeMs);
      ctx.fillStyle = `rgba(244, 63, 94, ${headAlpha * 0.35})`;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${headAlpha})`;
      ctx.strokeStyle = `rgba(225, 29, 72, ${headAlpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }, [viewMode]);

  const ensureLaserLoop = useCallback(() => {
    if (laserRafRef.current !== null) return;
    const step = () => {
      redrawLive();
      if (laserTrailRef.current.length > 0) {
        laserRafRef.current = requestAnimationFrame(step);
      } else {
        laserRafRef.current = null;
      }
    };
    laserRafRef.current = requestAnimationFrame(step);
  }, [redrawLive]);

  useEffect(() => {
    redrawMain();
    redrawLive();
  }, [pages, safePageIdx, viewMode, redrawMain, redrawLive]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => {
      redrawMain();
      redrawLive();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [redrawMain, redrawLive]);

  function switchViewMode(nextMode: BoardViewMode) {
    playSound('click');
    setViewMode(nextMode);
    setOpenPopover('none');
    hoverCoordRef.current = null;
    if (nextMode !== 'glass' && tool === 'cursor') {
      setTool('pen');
    }
  }

  function toggleRuler() {
    playSound('click');
    setShowRuler((prev) => {
      const next = !prev;
      if (next && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const maxCm = Math.max(
          6,
          Math.min(14, Math.floor((rect.width - 64) / GRID_STEP))
        );
        setRuler({
          x: Math.max(16, Math.round((rect.width - maxCm * GRID_STEP) / 2)),
          y: Math.max(84, Math.round(rect.height * 0.36)),
          angle: 0,
          length: maxCm * GRID_STEP,
        });
      }
      return next;
    });
  }

  function setPageBg(nextBg: BoardBg) {
    playSound('click');
    if (nextBg === 'chalk' && color === '#0F172A') {
      setColor('#FFFFFF');
    } else if (nextBg !== 'chalk' && color === '#FFFFFF') {
      setColor('#0F172A');
    }
    hoverCoordRef.current = null;
    setPages((prev) =>
      prev.map((p, idx) => (idx === safePageIdx ? { ...p, bg: nextBg } : p))
    );
    setOpenPopover('none');
  }

  function addNewPage() {
    playSound('click');
    const nextPage = createEmptyPage(currentPage?.bg || 'grid');
    setPages((prev) => [...prev, nextPage]);
    setPageIdx(pages.length);
  }

  function deleteCurrentPage() {
    if (pages.length <= 1) return;
    playSound('click');
    setPages((prev) => prev.filter((_, idx) => idx !== safePageIdx));
    setPageIdx(Math.max(0, safePageIdx - 1));
  }

  const updateCurrentPageElements = useCallback(
    (updater: (elements: BoardElement[]) => BoardElement[], pushUndo = true) => {
      setPages((prev) =>
        prev.map((page, idx) => {
          if (idx !== safePageIdxRef.current) return page;
          const nextElements = updater(page.elements);
          if (!pushUndo) {
            return { ...page, elements: nextElements };
          }
          return {
            ...page,
            elements: nextElements,
            undoStack: [...page.undoStack.slice(-39), page.elements],
            redoStack: [],
          };
        })
      );
    },
    []
  );

  const handleUndo = useCallback(() => {
    playSound('click');
    setPages((prev) =>
      prev.map((page, idx) => {
        if (idx !== safePageIdxRef.current || page.undoStack.length === 0) return page;
        const previous = page.undoStack[page.undoStack.length - 1];
        return {
          ...page,
          elements: previous,
          undoStack: page.undoStack.slice(0, -1),
          redoStack: [...page.redoStack, page.elements],
        };
      })
    );
  }, []);

  const handleRedo = useCallback(() => {
    playSound('click');
    setPages((prev) =>
      prev.map((page, idx) => {
        if (idx !== safePageIdxRef.current || page.redoStack.length === 0) return page;
        const next = page.redoStack[page.redoStack.length - 1];
        return {
          ...page,
          elements: next,
          undoStack: [...page.undoStack, page.elements],
          redoStack: page.redoStack.slice(0, -1),
        };
      })
    );
  }, []);

  function handleClearPage() {
    if (!currentPage || currentPage.elements.length === 0) return;
    playSound('click');
    updateCurrentPageElements(() => [], true);
    setOpenPopover('none');
  }

  function handleDrawCompassCircle(center: Point, radius: number) {
    playSound('success');
    updateCurrentPageElements(
      (els) => [
        ...els,
        {
          id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'circle',
          color,
          width,
          start: center,
          end: { x: center.x + radius, y: center.y },
          showMeasure: showMeasurements,
        },
      ],
      true
    );
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();

      if (e.key === 'Escape') {
        setOpenPopover('none');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && k === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (k === 'p') setTool('pen');
      else if (k === 'h') setTool('highlighter');
      else if (k === 'l') setTool('laser');
      else if (k === 'e') setTool('eraser');
      else if (k === 'v' && viewMode === 'glass') setTool('cursor');
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, viewMode]);

  function getRelativePoint(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  const shouldSnapShapes =
    snapToGrid &&
    viewMode !== 'glass' &&
    (currentPage?.bg === 'grid' || currentPage?.bg === 'coords');

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    setOpenPopover('none');
    if (viewMode === 'glass' && tool === 'cursor') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerDownRef.current = true;

    const basePt = getRelativePoint(e);
    const rulerSnap =
      showRuler && (tool === 'pen' || tool === 'highlighter' || tool === 'line')
        ? snapPointToRulerEdge(basePt, ruler)
        : { snapped: basePt, onEdge: false };
    const rawPt = rulerSnap.snapped;

    if (tool === 'laser') {
      laserTrailRef.current.push({ x: basePt.x, y: basePt.y, t: performance.now() });
      ensureLaserLoop();
      return;
    }

    if (tool === 'eraser') {
      const cur = pagesRef.current[safePageIdxRef.current];
      eraseSnapshotRef.current = cur ? cur.elements : [];
      erasedDuringDragRef.current = false;
      eraseAtPoint(basePt);
      return;
    }

    if (tool === 'pen' || tool === 'highlighter') {
      activeDraftRef.current = {
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: tool,
        color,
        width,
        points: [rawPt],
      };
      redrawLive();
      return;
    }

    if (
      tool === 'line' ||
      tool === 'arrow' ||
      tool === 'rect' ||
      tool === 'circle'
    ) {
      const finalPt = rulerSnap.onEdge
        ? rawPt
        : snapPoint(rawPt, shouldSnapShapes);
      activeDraftRef.current = {
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: tool,
        color,
        width,
        start: finalPt,
        end: finalPt,
        showMeasure: showMeasurements,
      };
      redrawLive();
    }
  }

  function eraseAtPoint(pt: Point) {
    const cur = pagesRef.current[safePageIdxRef.current];
    if (!cur || cur.elements.length === 0) return;

    const remaining = cur.elements.filter((el) => !hitTestElement(el, pt, 16));
    if (remaining.length !== cur.elements.length) {
      erasedDuringDragRef.current = true;
      updateCurrentPageElements(() => remaining, false);
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const basePt = getRelativePoint(e);

    if (!pointerDownRef.current) {
      if (
        viewMode !== 'glass' &&
        currentPage?.bg === 'coords' &&
        tool !== 'eraser' &&
        tool !== 'laser' &&
        e.pointerType !== 'touch'
      ) {
        hoverCoordRef.current = snapPoint(basePt, snapToGrid);
        redrawLive();
      } else if (hoverCoordRef.current) {
        hoverCoordRef.current = null;
        redrawLive();
      }
      return;
    }

    hoverCoordRef.current = null;
    const rulerSnap =
      showRuler && (tool === 'pen' || tool === 'highlighter' || tool === 'line')
        ? snapPointToRulerEdge(basePt, ruler)
        : { snapped: basePt, onEdge: false };
    const rawPt = rulerSnap.snapped;

    if (tool === 'laser') {
      laserTrailRef.current.push({ x: basePt.x, y: basePt.y, t: performance.now() });
      ensureLaserLoop();
      return;
    }

    if (tool === 'eraser') {
      eraseAtPoint(basePt);
      return;
    }

    const draft = activeDraftRef.current;
    if (!draft) return;

    if ('points' in draft) {
      const last = draft.points[draft.points.length - 1];
      if (!last || Math.hypot(rawPt.x - last.x, rawPt.y - last.y) >= 2) {
        draft.points.push(rawPt);
        redrawLive();
      }
      return;
    }

    draft.end = rulerSnap.onEdge ? rawPt : snapPoint(rawPt, shouldSnapShapes);
    redrawLive();
  }

  function handlePointerLeave() {
    if (hoverCoordRef.current) {
      hoverCoordRef.current = null;
      redrawLive();
    }
  }

  function finishPointer() {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;

    if (tool === 'eraser') {
      if (erasedDuringDragRef.current && eraseSnapshotRef.current) {
        const snapshotBeforeErase = eraseSnapshotRef.current;
        setPages((prev) =>
          prev.map((page, idx) => {
            if (idx !== safePageIdxRef.current) return page;
            return {
              ...page,
              undoStack: [...page.undoStack.slice(-39), snapshotBeforeErase],
              redoStack: [],
            };
          })
        );
      }
      eraseSnapshotRef.current = null;
      erasedDuringDragRef.current = false;
      return;
    }

    const draft = activeDraftRef.current;
    if (!draft) return;
    activeDraftRef.current = null;
    redrawLive();

    if (
      'start' in draft &&
      Math.hypot(draft.end.x - draft.start.x, draft.end.y - draft.start.y) < 3
    ) {
      return;
    }

    updateCurrentPageElements((els) => [...els, draft], true);
  }

  async function renderCurrentPageBlob(): Promise<Blob | null> {
    const container = containerRef.current;
    const page = pagesRef.current[safePageIdxRef.current];
    if (!container || !page) return null;

    const rect = container.getBoundingClientRect();
    const scale = 2;
    const offscreen = document.createElement('canvas');
    offscreen.width = Math.max(2, Math.floor(rect.width * scale));
    offscreen.height = Math.max(2, Math.floor(rect.height * scale));
    const ctx = offscreen.getContext('2d');
    if (!ctx) return null;

    const effectiveBg = viewMode === 'glass' ? 'plain' : page.bg;
    const isDark = effectiveBg === 'chalk';
    const coordOrigin =
      effectiveBg === 'coords' ? getCoordOrigin(rect.width, rect.height) : null;

    ctx.scale(scale, scale);
    drawBoardBackground(ctx, rect.width, rect.height, effectiveBg);
    for (const el of page.elements) {
      drawBoardElement(ctx, el, { coordOrigin, isDark });
    }

    return new Promise((resolve) => {
      offscreen.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  async function handleDownloadPng() {
    playSound('click');
    setOpenPopover('none');
    const blob = await renderCurrentPageBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mathhub-board-p${safePageIdx + 1}.png`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Лист сохранён в PNG');
  }

  async function handleSaveToLesson() {
    if (!isTeacher || !topic) return;
    setSavingToLesson(true);
    setOpenPopover('none');
    try {
      const blob = await renderCurrentPageBlob();
      if (!blob) {
        showToast('Не удалось сформировать изображение');
        return;
      }

      const path = `${topic.id}/board_${Date.now()}.png`;
      const { error: upErr } = await supabase.storage
        .from('lesson-materials')
        .upload(path, blob, { contentType: 'image/png' });

      if (upErr) {
        alert('Ошибка загрузки листа доски: ' + upErr.message);
        return;
      }

      const { data: pub } = supabase.storage
        .from('lesson-materials')
        .getPublicUrl(path);

      const dateLabel = new Date().toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
      });

      const { data: created, error: dbErr } = await supabase
        .from('materials')
        .insert({
          topic_id: topic.id,
          kind: 'presentation',
          title: `Доска урока · Лист ${safePageIdx + 1} (${dateLabel})`,
          description: `Записи учителя с доски по теме «${topic.title}»`,
          url: pub.publicUrl,
          storage_path: path,
          file_name: `board-page-${safePageIdx + 1}.png`,
        })
        .select()
        .single();

      if (dbErr || !created) {
        alert('Ошибка сохранения в материалы урока: ' + dbErr?.message);
        return;
      }

      playSound('celebrate');
      onMaterialSaved?.(created as Material);
      showToast('Лист добавлен в «Материалы к уроку»');
    } finally {
      setSavingToLesson(false);
    }
  }

  function handleShadePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleShadePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pct = ((e.clientY - rect.top) / rect.height) * 100;
    setShadeTopPct(Math.max(8, Math.min(92, pct)));
  }

  const isInteractiveCanvas = viewMode !== 'glass' || tool !== 'cursor';
  const isDarkSurface = viewMode !== 'glass' && currentPage?.bg === 'chalk';

  const containerClass =
    viewMode === 'glass'
      ? 'fixed top-16 inset-x-0 bottom-0 z-40'
      : viewMode === 'split'
        ? 'fixed top-1/2 inset-x-0 bottom-0 md:top-16 md:left-auto md:right-0 md:w-1/2 z-40 border-t md:border-t-0 md:border-l border-slate-300 shadow-2xl'
        : 'fixed top-16 inset-x-0 bottom-0 z-40';

  const canUndo = (currentPage?.undoStack.length ?? 0) > 0;
  const canRedo = (currentPage?.redoStack.length ?? 0) > 0;
  const hasElements = (currentPage?.elements.length ?? 0) > 0;

  const isShapeActive =
    tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'circle';
  const activeShapeMeta =
    SHAPE_TOOLS.find((s) => s.id === (isShapeActive ? tool : lastShapeTool)) ||
    SHAPE_TOOLS[0];
  const ActiveShapeIcon = activeShapeMeta.Icon;

  const activeBgMeta =
    BG_LIST.find((b) => b.id === (currentPage?.bg || 'grid')) || BG_LIST[0];
  const ActiveBgIcon = activeBgMeta.Icon;

  const geoActiveCount =
    (showRuler ? 1 : 0) +
    (showProtractor ? 1 : 0) +
    (showCompass ? 1 : 0) +
    (shadeOpen ? 1 : 0);

  const quickColors = isDarkSurface
    ? ['#FFFFFF', '#FACC15', '#38BDF8', '#FB7185']
    : ['#0F172A', '#2563EB', '#E11D48', '#059669'];

  const sizeLabel = width === 3 ? 'S' : width === 6 ? 'M' : 'L';

  return (
    <div
      ref={containerRef}
      data-surface={isDarkSurface ? 'dark' : 'light'}
      className={`mathboard-ui ${containerClass} ${
        isInteractiveCanvas ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Основной и живой холсты */}
      <canvas
        ref={mainCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
      <canvas
        ref={liveCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        className={`absolute inset-0 w-full h-full touch-none ${
          isInteractiveCanvas
            ? tool === 'eraser'
              ? 'cursor-cell'
              : tool === 'laser'
                ? 'cursor-pointer'
                : 'cursor-crosshair'
            : 'pointer-events-none'
        }`}
      />

      {/* Чертёжные инструменты */}
      <BoardGeoTools
        showRuler={showRuler}
        showProtractor={showProtractor}
        showCompass={showCompass}
        ruler={ruler}
        onRulerChange={setRuler}
        onCloseRuler={() => setShowRuler(false)}
        onCloseProtractor={() => setShowProtractor(false)}
        onCloseCompass={() => setShowCompass(false)}
        onDrawCompassCircle={handleDrawCompassCircle}
      />

      {/* Шторка-занавес */}
      {shadeOpen && (
        <div
          style={{ top: `${shadeTopPct}%`, backgroundColor: 'rgba(15, 23, 42, 0.96)' }}
          className="absolute inset-x-0 bottom-0 z-20 backdrop-blur-md border-t-2 border-indigo-400 shadow-2xl pointer-events-auto flex flex-col"
        >
          <div
            onPointerDown={handleShadePointerDown}
            onPointerMove={handleShadePointerMove}
            style={{ backgroundColor: '#1E293B', color: '#F1F5F9' }}
            className="h-9 cursor-ns-resize touch-none flex items-center justify-between px-4 text-xs font-semibold select-none"
          >
            <div className="flex items-center gap-2">
              <IconShade className="w-4 h-4" />
              <span>Потяните вверх или вниз, чтобы открыть шаг решения</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playSound('click');
                setShadeOpen(false);
              }}
              style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#FFFFFF' }}
              className="w-6 h-6 rounded-lg flex items-center justify-center hover:opacity-80 transition"
              title="Убрать шторку"
            >
              <IconClose className="w-3.5 h-3.5" />
            </button>
          </div>
          <div
            style={{ color: '#94A3B8' }}
            className="flex-1 flex items-center justify-center text-xs font-medium select-none pointer-events-none"
          >
            Скрытая область доски
          </div>
        </div>
      )}

      {/* Тост */}
      {toast && (
        <div
          style={{ backgroundColor: '#0F172A', color: '#FFFFFF' }}
          className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full text-xs font-bold shadow-xl animate-pop pointer-events-none"
        >
          {toast}
        </div>
      )}

      {/* ВЕРХНИЕ ОСТРОВКИ: Режим + Фон + Листы | Сохранение + Выход */}
      {!chromeHidden && (
        <div className="absolute top-3 inset-x-3 z-30 flex items-start justify-between gap-2 pointer-events-none print:hidden select-none">
          <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
            <div className="mb-pill inline-flex items-center p-1 rounded-2xl border backdrop-blur-md">
              {(
                [
                  { id: 'glass', label: 'Поверх', Icon: IconGlass },
                  { id: 'split', label: 'Сплит', Icon: IconSplit },
                  { id: 'full', label: 'Доска', Icon: IconFull },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = viewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    title={label}
                    onClick={() => switchViewMode(id)}
                    className={`h-8 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      active ? 'mb-btn-active' : 'mb-btn'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>

            {viewMode !== 'glass' && (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setOpenPopover((p) => (p === 'bg' ? 'none' : 'bg'));
                    }}
                    title="Фон доски"
                    className="mb-pill h-10 px-3 rounded-2xl border backdrop-blur-md text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <ActiveBgIcon className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">{activeBgMeta.label}</span>
                  </button>

                  {openPopover === 'bg' && (
                    <div className="mb-popover absolute left-0 top-full mt-2 w-44 p-1.5 rounded-2xl border backdrop-blur-xl space-y-0.5 z-40 animate-pop">
                      {BG_LIST.map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setPageBg(id)}
                          className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition ${
                            currentPage?.bg === id ? 'mb-btn-active' : 'mb-btn'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mb-pill h-10 px-1.5 rounded-2xl border backdrop-blur-md inline-flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={safePageIdx === 0}
                    onClick={() => {
                      playSound('click');
                      setPageIdx((i) => Math.max(0, i - 1));
                    }}
                    title="Предыдущий лист"
                    className="mb-btn w-7 h-7 rounded-xl flex items-center justify-center disabled:opacity-30 transition"
                  >
                    <IconChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-1.5 text-xs font-extrabold tabular-nums">
                    {safePageIdx + 1}/{pages.length}
                  </span>
                  <button
                    type="button"
                    disabled={safePageIdx >= pages.length - 1}
                    onClick={() => {
                      playSound('click');
                      setPageIdx((i) => Math.min(pages.length - 1, i + 1));
                    }}
                    title="Следующий лист"
                    className="mb-btn w-7 h-7 rounded-xl flex items-center justify-center disabled:opacity-30 transition"
                  >
                    <IconChevronRight className="w-4 h-4" />
                  </button>
                  {pages.length < 10 && (
                    <button
                      type="button"
                      onClick={addNewPage}
                      title="Новый лист"
                      className="mb-btn w-7 h-7 rounded-xl flex items-center justify-center transition"
                    >
                      <IconPlus className="w-4 h-4" />
                    </button>
                  )}
                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={deleteCurrentPage}
                      title="Удалить текущий лист"
                      className="mb-btn-danger w-7 h-7 rounded-xl flex items-center justify-center transition"
                    >
                      <IconClose className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
            <div className="mb-pill h-10 p-1 rounded-2xl border backdrop-blur-md inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleDownloadPng}
                title="Скачать лист в PNG"
                className="mb-btn h-8 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
              >
                <IconDownload className="w-4 h-4" />
                <span className="hidden lg:inline">PNG</span>
              </button>

              {isTeacher && topic && (
                <button
                  type="button"
                  disabled={savingToLesson}
                  onClick={handleSaveToLesson}
                  title="Сохранить лист в материалы урока"
                  className="mb-btn-save h-8 px-3 rounded-xl disabled:opacity-50 text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                >
                  <IconSave className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {savingToLesson ? 'Сохраняем...' : 'В урок'}
                  </span>
                </button>
              )}

              <div className="mb-divider w-px h-5 mx-0.5" />

              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setOpenPopover('none');
                  setChromeHidden(true);
                }}
                title="Скрыть панели доски"
                className="mb-btn w-8 h-8 rounded-xl flex items-center justify-center transition"
              >
                <IconEyeOff className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onExitBoard}
                title="Выйти из режима доски"
                className="mb-btn-danger w-8 h-8 rounded-xl flex items-center justify-center transition"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Кнопка возврата панелей */}
      {chromeHidden && (
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setChromeHidden(false);
          }}
          className="mb-pill absolute bottom-4 right-4 z-30 h-10 px-3.5 rounded-2xl border backdrop-blur-md text-xs font-bold flex items-center gap-2 pointer-events-auto transition print:hidden"
        >
          <IconEye className="w-4 h-4" />
          <span>Показать панель</span>
        </button>
      )}

      {/* НИЖНИЙ УМНЫЙ ДОК С ПОДПИСЯМИ */}
      {!chromeHidden && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[97vw] pointer-events-auto print:hidden select-none">
          <div className="relative">
            {/* POPOVER: Фигуры + Сетка + Авторазмеры */}
            {openPopover === 'shapes' && (
              <div className="mb-popover absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 p-2 rounded-2xl border backdrop-blur-xl flex flex-wrap sm:flex-nowrap items-center justify-center gap-1 animate-pop">
                {SHAPE_TOOLS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setTool(id);
                      setLastShapeTool(id);
                      setOpenPopover('none');
                    }}
                    className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                      tool === id ? 'mb-btn-active' : 'mb-btn'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}

                <div className="mb-divider w-px h-6 mx-0.5 hidden sm:block" />

                {viewMode !== 'glass' && (
                  <button
                    type="button"
                    title="Прилипание вершин к узлам сетки"
                    onClick={() => {
                      playSound('click');
                      setSnapToGrid((v) => !v);
                    }}
                    className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                      snapToGrid ? 'mb-btn-active' : 'mb-btn'
                    }`}
                  >
                    <IconMagnet className="w-4 h-4" />
                    <span>Сетка</span>
                  </button>
                )}

                <button
                  type="button"
                  title="Автоматически подписывать длины (см), площадь и координаты на фигурах"
                  onClick={() => {
                    playSound('click');
                    setShowMeasurements((v) => !v);
                  }}
                  className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    showMeasurements ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <span className="font-mono text-[11px] font-extrabold">см</span>
                  <span>Размеры</span>
                </button>
              </div>
            )}

            {/* POPOVER: Чертёжные приборы + Шторка */}
            {openPopover === 'geo' && (
              <div className="mb-popover absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 p-2 rounded-2xl border backdrop-blur-xl flex flex-wrap sm:flex-nowrap items-center justify-center gap-1 animate-pop">
                <button
                  type="button"
                  onClick={() => {
                    toggleRuler();
                    setOpenPopover('none');
                  }}
                  className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    showRuler ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconRuler className="w-4 h-4" />
                  <span>Линейка</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setShowProtractor((v) => !v);
                    setOpenPopover('none');
                  }}
                  className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    showProtractor ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconProtractor className="w-4 h-4" />
                  <span>Транспортир</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setShowCompass((v) => !v);
                    setOpenPopover('none');
                  }}
                  className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    showCompass ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconCompass className="w-4 h-4" />
                  <span>Циркуль</span>
                </button>

                <div className="mb-divider w-px h-6 mx-0.5 hidden sm:block" />

                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setShadeOpen((v) => !v);
                    setOpenPopover('none');
                  }}
                  className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    shadeOpen ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconShade className="w-4 h-4" />
                  <span>Шторка</span>
                </button>
              </div>
            )}

            {/* POPOVER: Все цвета + Толщина линии */}
            {openPopover === 'style' && (
              <div className="mb-popover absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 p-3 rounded-2xl border backdrop-blur-xl space-y-3 w-[280px] animate-pop">
                <div className="flex items-center justify-between gap-1.5">
                  {BOARD_COLORS.map((c) => {
                    const active = color === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        title={c.label}
                        onClick={() => {
                          playSound('click');
                          setColor(c.value);
                          if (
                            tool === 'cursor' ||
                            tool === 'eraser' ||
                            tool === 'laser'
                          ) {
                            setTool('pen');
                          }
                        }}
                        className={`w-7 h-7 rounded-full border-2 transition ${
                          active
                            ? 'scale-115 ring-2 ring-indigo-500'
                            : 'hover:scale-105'
                        }`}
                        style={{
                          backgroundColor: c.value,
                          borderColor: active
                            ? '#FFFFFF'
                            : c.value === '#FFFFFF'
                              ? '#94A3B8'
                              : 'rgba(148,163,184,0.5)',
                        }}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="mb-btn-muted text-[11px] font-bold">
                    Толщина линии
                  </span>
                  <div className="flex items-center gap-1">
                    {BOARD_WIDTHS.map((w) => {
                      const active = width === w.value;
                      return (
                        <button
                          key={w.value}
                          type="button"
                          onClick={() => {
                            playSound('click');
                            setWidth(w.value);
                          }}
                          className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-[11px] font-bold transition ${
                            active ? 'mb-btn-active' : 'mb-btn'
                          }`}
                        >
                          <span
                            className="rounded-full bg-current"
                            style={{
                              width: Math.max(4, w.value),
                              height: Math.max(4, w.value),
                            }}
                          />
                          <span>{w.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ЕДИНЫЙ ПАРЯЩИЙ ДОК */}
            <div className="mb-pill p-1.5 rounded-2xl border backdrop-blur-md flex items-center gap-1">
              {viewMode === 'glass' && (
                <button
                  type="button"
                  title="Клики и прокрутка урока (V)"
                  onClick={() => {
                    playSound('click');
                    setTool('cursor');
                    setOpenPopover('none');
                  }}
                  className={`h-12 px-2 sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                    tool === 'cursor' ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconCursor className="w-[18px] h-[18px]" />
                  <span className="hidden md:block text-[9px] font-bold leading-none">
                    Курсор
                  </span>
                </button>
              )}

              <button
                type="button"
                title="Ручка (P)"
                onClick={() => {
                  playSound('click');
                  setTool('pen');
                  setOpenPopover('none');
                }}
                className={`relative h-12 px-2 sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                  tool === 'pen' ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <IconPen className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  Ручка
                </span>
                <span
                  className="w-3.5 h-[3px] rounded-full md:hidden"
                  style={{ backgroundColor: color }}
                />
              </button>

              <button
                type="button"
                title="Выделитель (H)"
                onClick={() => {
                  playSound('click');
                  setTool('highlighter');
                  setOpenPopover('none');
                }}
                className={`h-12 px-2 sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                  tool === 'highlighter' ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <IconHighlighter className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  Маркер
                </span>
              </button>

              <button
                type="button"
                title="Лазерная указка (L)"
                onClick={() => {
                  playSound('click');
                  setTool('laser');
                  setOpenPopover('none');
                }}
                className={`h-12 px-2 sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                  tool === 'laser' ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <IconLaser className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  Лазер
                </span>
              </button>

              <button
                type="button"
                title="Фигуры и авто-размеры"
                onClick={() => {
                  playSound('click');
                  setOpenPopover((p) => (p === 'shapes' ? 'none' : 'shapes'));
                }}
                className={`relative h-12 px-2 sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                  isShapeActive || openPopover === 'shapes'
                    ? 'mb-btn-active'
                    : 'mb-btn'
                }`}
              >
                <ActiveShapeIcon className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  {isShapeActive ? activeShapeMeta.label : 'Фигуры'}
                </span>
              </button>

              <button
                type="button"
                title="Ластик (E)"
                onClick={() => {
                  playSound('click');
                  setTool('eraser');
                  setOpenPopover('none');
                }}
                className={`h-12 px-2 sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                  tool === 'eraser' ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <IconEraser className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  Ластик
                </span>
              </button>

              <div className="mb-divider w-px h-7 mx-0.5" />

              <button
                type="button"
                title="Линейка, транспортир, циркуль и шторка"
                onClick={() => {
                  playSound('click');
                  setOpenPopover((p) => (p === 'geo' ? 'none' : 'geo'));
                }}
                className={`relative h-12 px-2 sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                  openPopover === 'geo' || geoActiveCount > 0
                    ? 'mb-btn-active'
                    : 'mb-btn'
                }`}
              >
                <IconRuler className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  Приборы
                </span>
                {geoActiveCount > 0 && openPopover !== 'geo' && (
                  <span
                    style={{ backgroundColor: '#F59E0B', color: '#0F172A' }}
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center"
                  >
                    {geoActiveCount}
                  </span>
                )}
              </button>

              <div className="mb-divider w-px h-7 mx-0.5" />

              <div className="hidden sm:flex items-center gap-1.5 px-1">
                {quickColors.map((c) => {
                  const active = color === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        playSound('click');
                        setColor(c);
                        if (
                          tool === 'cursor' ||
                          tool === 'eraser' ||
                          tool === 'laser'
                        ) {
                          setTool('pen');
                        }
                      }}
                      className={`w-6 h-6 rounded-full border-2 transition ${
                        active ? 'scale-115 ring-2 ring-indigo-500' : 'hover:scale-105'
                      }`}
                      style={{
                        backgroundColor: c,
                        borderColor: active
                          ? '#FFFFFF'
                          : c === '#FFFFFF'
                            ? '#94A3B8'
                            : 'rgba(148,163,184,0.55)',
                      }}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                title="Все цвета и толщина линии"
                onClick={() => {
                  playSound('click');
                  setOpenPopover((p) => (p === 'style' ? 'none' : 'style'));
                }}
                className={`h-12 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-extrabold transition ${
                  openPopover === 'style' ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <span
                  className="rounded-full transition-all border border-black/15"
                  style={{
                    backgroundColor: openPopover === 'style' ? 'currentColor' : color,
                    width: width === 3 ? 7 : width === 6 ? 11 : 15,
                    height: width === 3 ? 7 : width === 6 ? 11 : 15,
                  }}
                />
                <span className="tabular-nums">{sizeLabel}</span>
              </button>

              <div className="mb-divider w-px h-7 mx-0.5" />

              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                title="Отменить (Ctrl+Z)"
                className="mb-btn w-9 h-10 rounded-xl flex items-center justify-center disabled:opacity-30 transition"
              >
                <IconUndo className="w-[17px] h-[17px]" />
              </button>

              <button
                type="button"
                disabled={!canRedo}
                onClick={handleRedo}
                title="Вернуть (Ctrl+Y)"
                className="mb-btn hidden sm:flex w-9 h-10 rounded-xl items-center justify-center disabled:opacity-30 transition"
              >
                <IconRedo className="w-[17px] h-[17px]" />
              </button>

              <button
                type="button"
                disabled={!hasElements}
                onClick={handleClearPage}
                title="Очистить текущий лист"
                className="mb-btn-danger w-9 h-10 rounded-xl flex items-center justify-center disabled:opacity-30 transition"
              >
                <IconTrash className="w-[17px] h-[17px]" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}