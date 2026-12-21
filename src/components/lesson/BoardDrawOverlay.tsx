'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { playSound } from '@/lib/audio/sound';
import { showToast as showGlobalToast } from '@/lib/ui/feedbackStore';
import {
  BOARD_COLORS,
  BOARD_WIDTHS,
  DEFAULT_CAMERA,
  GRID_STEP,
  createEmptyPage,
  drawBoardBackground,
  drawBoardElement,
  drawSnapIndicator,
  elementIntersectsRect,
  findSnapPoint,
  getElementHandles,
  getElementPrimaryAnchor,
  getElementSummary,
  getNextPointLabel,
  hitTestElement,
  screenToWorld,
  translateElement,
  updateElementHandle,
  worldToScreen,
  type BoardBg,
  type BoardCamera,
  type BoardElement,
  type BoardPage,
  type BoardTool,
  type BoardViewMode,
  type Point,
  type SnapResult,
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
  IconCoords,
  IconCopy,
  IconCursor,
  IconDot,
  IconDownload,
  IconEraser,
  IconFill,
  IconFull,
  IconGrid,
  IconHighlighter,
  IconLaser,
  IconLine,
  IconMagnet,
  IconMore,
  IconNote,
  IconPen,
  IconPin,
  IconPlain,
  IconPlus,
  IconProtractor,
  IconRect,
  IconRedo,
  IconRuler,
  IconSave,
  IconShade,
  IconSplit,
  IconText,
  IconTrash,
  IconTriangle,
  IconUndo,
} from './board/BoardIcons';
import { getBoardStorageKey } from '@/lib/storage/userStorage';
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

interface TextEditorState {
  mode: 'create' | 'edit';
  elementId?: string;
  pos: Point;
  text: string;
  fontSize: number;
  isCard: boolean;
}

type OpenPopover = 'none' | 'brush' | 'shapes' | 'bg' | 'more' | 'selColor';
type BrushTool = 'pen' | 'highlighter' | 'laser';
type ShapeTool = 'line' | 'arrow' | 'rect' | 'triangle' | 'circle' | 'point';

interface Props {
  onExitBoard: () => void;
  topic?: Topic | null;
  userId?: string | null;
  isTeacher?: boolean;
  onMaterialSaved?: (material: Material) => void;
  onLayoutChange?: (mode: BoardViewMode) => void;
}

const BRUSH_TOOLS: { id: BrushTool; label: string; Icon: typeof IconPen }[] = [
  { id: 'pen', label: 'Ручка', Icon: IconPen },
  { id: 'highlighter', label: 'Маркер', Icon: IconHighlighter },
  { id: 'laser', label: 'Лазер', Icon: IconLaser },
];

const SHAPE_TOOLS: { id: ShapeTool; label: string; Icon: typeof IconLine }[] = [
  { id: 'line', label: 'Отрезок', Icon: IconLine },
  { id: 'arrow', label: 'Луч', Icon: IconArrow },
  { id: 'rect', label: 'Прямоуг.', Icon: IconRect },
  { id: 'triangle', label: 'Треуг.', Icon: IconTriangle },
  { id: 'circle', label: 'Круг', Icon: IconCircle },
  { id: 'point', label: 'Точка A', Icon: IconDot },
];

const BG_LIST: { id: BoardBg; label: string; Icon: typeof IconGrid }[] = [
  { id: 'grid', label: 'Клетка', Icon: IconGrid },
  { id: 'coords', label: 'Оси X/Y', Icon: IconCoords },
  { id: 'chalk', label: 'Меловая', Icon: IconChalk },
  { id: 'plain', label: 'Чистый лист', Icon: IconPlain },
];

const MATH_QUICK_SYMBOLS = [
  '/',
  '×',
  '÷',
  '−',
  '±',
  '=',
  '≠',
  '≤',
  '≥',
  '°',
  '²',
  '³',
  'π',
  '√',
  '(',
  ')',
];

function clampZoom(z: number): number {
  return Math.max(0.5, Math.min(2.5, Math.round(z * 100) / 100));
}

function isValidElement(el: unknown): el is BoardElement {
  if (!el || typeof el !== 'object') return false;
  const kind = (el as { kind?: unknown }).kind;
  return (
    kind === 'pen' ||
    kind === 'highlighter' ||
    kind === 'line' ||
    kind === 'arrow' ||
    kind === 'rect' ||
    kind === 'triangle' ||
    kind === 'circle' ||
    kind === 'point' ||
    kind === 'text'
  );
}

function loadStoredBoard(storageKey: string): {
  pages: BoardPage[];
  pageIdx: number;
} {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(storageKey);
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
            elements: Array.isArray(p.elements)
              ? p.elements.filter(isValidElement)
              : [],
            undoStack: [],
            redoStack: [],
          }));
          return {
            pages: restored,
            pageIdx: Math.min(
              Math.max(0, Number(parsed.pageIdx) || 0),
              restored.length - 1
            ),
          };
        }
      }
    } catch {
      // Игнорируем ограничения приватного режима
    }
  }
  return { pages: [createEmptyPage('grid')], pageIdx: 0 };
}

export default function BoardDrawOverlay({
  onExitBoard,
  topic = null,
  userId = null,
  isTeacher = false,
  onMaterialSaved,
  onLayoutChange,
}: Props) {
  const supabase = useMemo(() => createClient(), []);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const boardStorageKey = getBoardStorageKey(topic?.id, userId);
  const [initialBoard] = useState(() => loadStoredBoard(boardStorageKey));

  // Доска сразу открывается на весь экран (100%), доступен быстрый переход в «Сплит»
  const [viewMode, setViewMode] = useState<'full' | 'split'>('full');
  const [pages, setPages] = useState<BoardPage[]>(initialBoard.pages);
  const [pageIdx, setPageIdx] = useState(initialBoard.pageIdx);
  const [camera, setCamera] = useState<BoardCamera>(DEFAULT_CAMERA);

  const [tool, setTool] = useState<BoardTool>('pen');
  const [lastBrushTool, setLastBrushTool] = useState<BrushTool>('pen');
  const [lastShapeTool, setLastShapeTool] = useState<ShapeTool>('line');
  const [color, setColor] = useState<string>('#2563EB');
  const [width, setWidth] = useState<number>(3);
  const [fillShapes, setFillShapes] = useState<boolean>(false);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [openPopover, setOpenPopover] = useState<OpenPopover>('none');
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [textModal, setTextModal] = useState<TextEditorState | null>(null);
  const [liveMeasure, setLiveMeasure] = useState<string>('');
  const [isInteracting, setIsInteracting] = useState<boolean>(false);
  const [spacePressed, setSpacePressed] = useState<boolean>(false);

  // Приборы и шторка
  const [showRuler, setShowRuler] = useState<boolean>(false);
  const [showProtractor, setShowProtractor] = useState<boolean>(false);
  const [shadeOpen, setShadeOpen] = useState<boolean>(false);
  const [shadeTopPct, setShadeTopPct] = useState<number>(52);
  const [ruler, setRuler] = useState<RulerState>({
    x: 40,
    y: 160,
    angle: 0,
    length: 336,
  });

  const [savingToLesson, setSavingToLesson] = useState<boolean>(false);
  const [toast, setToast] = useState<string>('');

  // Живые рефы для высокочастотных событий Canvas
  const activeDraftRef = useRef<BoardElement | null>(null);
  const draftOriginRef = useRef<Point | null>(null);
  const snapIndicatorRef = useRef<SnapResult | null>(null);
  const marqueeRef = useRef<{ start: Point; end: Point } | null>(null);
  const eraseSnapshotRef = useRef<BoardElement[] | null>(null);
  const erasedDuringDragRef = useRef<boolean>(false);

  const moveDragRef = useRef<{
    startWorld: Point;
    primaryOrigAnchor: Point;
    origElements: Map<string, BoardElement>;
    origList: BoardElement[];
    moved: boolean;
  } | null>(null);

  const handleDragRef = useRef<{
    elementId: string;
    handleId: string;
    origElement: BoardElement;
    origList: BoardElement[];
    moved: boolean;
  } | null>(null);

  const panDragRef = useRef<{
    startScreen: Point;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const pointersRef = useRef(new Map<number, Point>());
  const pinchRef = useRef<{
    startDist: number;
    startCenter: Point;
    startCamera: BoardCamera;
  } | null>(null);

  const laserTrailRef = useRef<LaserSample[]>([]);
  const laserRafRef = useRef<number | null>(null);
  const pointerDownRef = useRef<boolean>(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safePageIdx = Math.min(pageIdx, Math.max(0, pages.length - 1));
  const currentPage = pages[safePageIdx];

  const pagesRef = useRef(pages);
  const safePageIdxRef = useRef(safePageIdx);
  const storageKeyRef = useRef(boardStorageKey);
  const cameraRef = useRef(camera);
  const selectedIdsRef = useRef(selectedIds);
  const spacePressedRef = useRef(spacePressed);

  useEffect(() => {
    pagesRef.current = pages;
    safePageIdxRef.current = safePageIdx;
  }, [pages, safePageIdx]);

  useEffect(() => {
    storageKeyRef.current = boardStorageKey;
  }, [boardStorageKey]);

  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);

  useEffect(() => {
    spacePressedRef.current = spacePressed;
  }, [spacePressed]);

  const [prevPopover, setPrevPopover] = useState<OpenPopover>(openPopover);
  if (prevPopover !== openPopover) {
    setPrevPopover(openPopover);
    if (openPopover !== 'more' && confirmClear) {
      setConfirmClear(false);
    }
  }

  const [prevStorageKey, setPrevStorageKey] = useState(boardStorageKey);
  if (prevStorageKey !== boardStorageKey) {
    setPrevStorageKey(boardStorageKey);
    const nextBoard = loadStoredBoard(boardStorageKey);
    setPages(nextBoard.pages);
    setPageIdx(nextBoard.pageIdx);
    setSelectedIds([]);
    setTextModal(null);
    setCamera(DEFAULT_CAMERA);
  }

  // Автосохранение листов с debounce (не блокирует 60 FPS во время перетаскивания/ластика)
  useEffect(() => {
    const timer = setTimeout(() => {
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
    }, 400);

    return () => clearTimeout(timer);
  }, [pages, safePageIdx, boardStorageKey]);

  // Финальное сохранение при закрытии доски или уходе со страницы
  useEffect(() => {
    const flushBoard = () => {
      try {
        const snapshot: StoredBoardSnapshot = {
          pageIdx: safePageIdxRef.current,
          pages: pagesRef.current.map((p) => ({
            id: p.id,
            bg: p.bg,
            elements: p.elements,
          })),
        };
        window.localStorage.setItem(
          storageKeyRef.current,
          JSON.stringify(snapshot)
        );
      } catch {
        // Игнорируем переполнение localStorage
      }
    };

    window.addEventListener('pagehide', flushBoard);
    return () => {
      window.removeEventListener('pagehide', flushBoard);
      flushBoard();
    };
  }, []);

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
    toastTimerRef.current = setTimeout(() => setToast(''), 2300);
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

    const cam = cameraRef.current;
    const isDark = page.bg === 'chalk';
    const isCoords = page.bg === 'coords';
    const selSet = new Set(selectedIdsRef.current);
    const singleSelected = selSet.size === 1;

    drawBoardBackground(ctx, rect.width, rect.height, page.bg, cam);

    for (const el of page.elements) {
      const isSel = selSet.has(el.id);
      drawBoardElement(ctx, el, {
        width: rect.width,
        height: rect.height,
        camera: cam,
        isCoords,
        isDark,
        isSelected: isSel,
        showHandles: isSel && singleSelected,
      });
    }
  }, []);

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
    const cam = cameraRef.current;
    const isDark = page?.bg === 'chalk';
    const isCoords = page?.bg === 'coords';

    if (activeDraftRef.current) {
      drawBoardElement(ctx, activeDraftRef.current, {
        width: rect.width,
        height: rect.height,
        camera: cam,
        isCoords,
        isDark,
      });
    }

    if (snapIndicatorRef.current) {
      drawSnapIndicator(ctx, snapIndicatorRef.current, rect.width, rect.height, cam);
    }

    // Рамка группового выделения
    if (marqueeRef.current) {
      const s1 = worldToScreen(marqueeRef.current.start, rect.width, rect.height, cam);
      const s2 = worldToScreen(marqueeRef.current.end, rect.width, rect.height, cam);
      const x = Math.min(s1.x, s2.x);
      const y = Math.min(s1.y, s2.y);
      const w = Math.abs(s2.x - s1.x);
      const h = Math.abs(s2.y - s1.y);

      ctx.save();
      ctx.fillStyle = 'rgba(99, 102, 241, 0.12)';
      ctx.strokeStyle = '#6366F1';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    // Хвост лазерной указки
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
  }, []);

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
  }, [pages, safePageIdx, viewMode, camera, selectedIds, redrawMain, redrawLive]);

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

  // Масштабирование колёсиком мыши / тачпадом вокруг курсора
  useEffect(() => {
    const canvas = liveCanvasRef.current;
    if (!canvas) return;

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const rect = canvas!.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      setCamera((prev) => {
        if (e.ctrlKey || Math.abs(e.deltaY) >= 4) {
          const factor = e.deltaY < 0 ? 1.1 : 0.91;
          const nextZoom = clampZoom(prev.zoom * factor);
          if (nextZoom === prev.zoom) return prev;
          const wx = (sx - rect.width / 2 - prev.panX) / prev.zoom;
          const wy = (sy - rect.height / 2 - prev.panY) / prev.zoom;
          return {
            zoom: nextZoom,
            panX: sx - rect.width / 2 - wx * nextZoom,
            panY: sy - rect.height / 2 - wy * nextZoom,
          };
        }
        return {
          ...prev,
          panX: prev.panX - e.deltaX,
          panY: prev.panY - e.deltaY,
        };
      });
    }

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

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
    setSelectedIds([]);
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
    setSelectedIds([]);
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

  const handleDeleteSelected = useCallback(() => {
    const ids = new Set(selectedIdsRef.current);
    if (ids.size === 0) return;
    playSound('click');
    updateCurrentPageElements(
      (els) => els.filter((el) => !ids.has(el.id)),
      true
    );
    setSelectedIds([]);
    setOpenPopover('none');
  }, [updateCurrentPageElements]);

  const handleDuplicateSelected = useCallback(() => {
    const ids = new Set(selectedIdsRef.current);
    if (ids.size === 0) return;
    const cur = pagesRef.current[safePageIdxRef.current];
    if (!cur) return;

    const clones: BoardElement[] = [];
    for (const el of cur.elements) {
      if (!ids.has(el.id)) continue;
      const moved = translateElement(el, GRID_STEP, GRID_STEP);
      clones.push({
        ...moved,
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      });
    }

    if (clones.length === 0) return;
    playSound('success');
    updateCurrentPageElements((els) => [...els, ...clones], true);
    setSelectedIds(clones.map((c) => c.id));
    showToast('Продублировано');
  }, [updateCurrentPageElements, showToast]);

  // Горячие клавиши + Пробел для сдвига холста
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      const k = e.key.toLowerCase();

      if (e.key === 'Escape') {
        setOpenPopover('none');
        setSelectedIds([]);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIdsRef.current.length > 0) {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && k === 'd' && selectedIdsRef.current.length > 0) {
        e.preventDefault();
        handleDuplicateSelected();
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
      if (k === 'v') setTool('select');
      else if (k === 'p') {
        setTool('pen');
        setLastBrushTool('pen');
      } else if (k === 'h') {
        setTool('highlighter');
        setLastBrushTool('highlighter');
      } else if (k === 'l') {
        setTool('laser');
        setLastBrushTool('laser');
      } else if (k === 't') setTool('text');
      else if (k === 'e') setTool('eraser');
    }

    function onKeyUp(e: KeyboardEvent) {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleUndo, handleRedo, handleDeleteSelected, handleDuplicateSelected]);

  function toggleRuler() {
    playSound('click');
    setShowRuler((prev) => {
      const next = !prev;
      if (next && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const maxCm = Math.max(
          5,
          Math.min(13, Math.floor((rect.width - 56) / GRID_STEP))
        );
        const len = maxCm * GRID_STEP;
        setRuler({
          x: Math.max(12, Math.round((rect.width - len) / 2)),
          y: Math.max(76, Math.round(rect.height * 0.38)),
          angle: 0,
          length: len,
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
    setPages((prev) =>
      prev.map((p, idx) => (idx === safePageIdx ? { ...p, bg: nextBg } : p))
    );
    setOpenPopover('none');
  }

  function addNewPage() {
    playSound('click');
    setSelectedIds([]);
    setCamera(DEFAULT_CAMERA);
    const nextPage = createEmptyPage(currentPage?.bg || 'grid');
    setPages((prev) => [...prev, nextPage]);
    setPageIdx(pages.length);
  }

  function deleteCurrentPage() {
    if (pages.length <= 1) return;
    playSound('click');
    setSelectedIds([]);
    setPages((prev) => prev.filter((_, idx) => idx !== safePageIdx));
    setPageIdx(Math.max(0, safePageIdx - 1));
    setOpenPopover('none');
  }

  function handleClearPage() {
    if (!currentPage || currentPage.elements.length === 0) return;
    if (!confirmClear) {
      playSound('click');
      setConfirmClear(true);
      return;
    }
    playSound('click');
    updateCurrentPageElements(() => [], true);
    setSelectedIds([]);
    setConfirmClear(false);
    setOpenPopover('none');
    showToast('Лист очищен');
  }

  function handleInsertLessonTask() {
    if (!topic) return;
    playSound('success');
    const rect = containerRef.current?.getBoundingClientRect();
    const cardW = rect ? Math.min(340, Math.max(220, rect.width - 48)) : 320;
    const cam = cameraRef.current;

    const topCenterWorld = rect
      ? screenToWorld(
          { x: rect.width / 2 - (cardW * cam.zoom) / 2, y: 74 },
          rect.width,
          rect.height,
          cam
        )
      : { x: -160, y: -140 };

    const header = `📌 ${topic.order_index}. ${topic.title}`;
    const body = topic.value_example?.trim()
      ? `${header}\n${topic.value_example.trim()}`
      : header;

    const created: BoardElement = {
      id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'text',
      color,
      fontSize: 15,
      pos: topCenterWorld,
      text: body,
      isCard: true,
      maxWidth: cardW,
    };

    updateCurrentPageElements((els) => [...els, created], true);
    setSelectedIds([created.id]);
    setTool('select');
    setOpenPopover('none');
    showToast('Задача добавлена на доску');
  }

  function handleToggleMeasureSelected() {
    const ids = new Set(selectedIds);
    if (ids.size === 0) return;
    playSound('click');
    updateCurrentPageElements(
      (els) =>
        els.map((el) => {
          if (!ids.has(el.id)) return el;
          if (
            el.kind === 'line' ||
            el.kind === 'arrow' ||
            el.kind === 'rect' ||
            el.kind === 'triangle' ||
            el.kind === 'circle'
          ) {
            return { ...el, showMeasure: !el.showMeasure };
          }
          if (el.kind === 'point') {
            return { ...el, showCoords: el.showCoords === false };
          }
          return el;
        }),
      true
    );
  }

  function handleToggleFillSelected() {
    const ids = new Set(selectedIds);
    if (ids.size === 0) return;
    playSound('click');
    updateCurrentPageElements(
      (els) =>
        els.map((el) => {
          if (!ids.has(el.id)) return el;
          if (el.kind === 'rect' || el.kind === 'triangle' || el.kind === 'circle') {
            return { ...el, filled: !el.filled };
          }
          return el;
        }),
      true
    );
  }

  function handleRecolorSelected(nextColor: string) {
    const ids = new Set(selectedIds);
    if (ids.size === 0) return;
    playSound('click');
    setColor(nextColor);
    updateCurrentPageElements(
      (els) =>
        els.map((el) => (ids.has(el.id) ? { ...el, color: nextColor } : el)),
      true
    );
    setOpenPopover('none');
  }

  function handleSaveTextModal() {
    if (!textModal) return;
    const clean = textModal.text.trim();
    if (!clean) {
      setTextModal(null);
      return;
    }

    playSound('success');
    if (textModal.mode === 'edit' && textModal.elementId) {
      const targetId = textModal.elementId;
      updateCurrentPageElements(
        (els) =>
          els.map((el) =>
            el.id === targetId && el.kind === 'text'
              ? {
                  ...el,
                  text: clean,
                  fontSize: textModal.fontSize,
                  isCard: textModal.isCard,
                  color,
                }
              : el
          ),
        true
      );
      setSelectedIds([targetId]);
    } else {
      const created: BoardElement = {
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'text',
        color,
        fontSize: textModal.fontSize,
        pos: textModal.pos,
        text: clean,
        isCard: textModal.isCard,
      };
      updateCurrentPageElements((els) => [...els, created], true);
      setSelectedIds([created.id]);
    }

    setTextModal(null);
    setTool('select');
  }

  function getScreenAndWorld(e: React.PointerEvent<HTMLCanvasElement>): {
    screenPt: Point;
    worldPt: Point;
    rect: DOMRect;
  } {
    const rect = e.currentTarget.getBoundingClientRect();
    const screenPt = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    return {
      screenPt,
      worldPt: screenToWorld(screenPt, rect.width, rect.height, cameraRef.current),
      rect,
    };
  }

  function findTopmostHit(worldPt: Point): BoardElement | null {
    const cur = pagesRef.current[safePageIdxRef.current];
    if (!cur) return null;
    const zoom = cameraRef.current.zoom;
    for (let i = cur.elements.length - 1; i >= 0; i--) {
      if (hitTestElement(cur.elements[i], worldPt, zoom)) {
        return cur.elements[i];
      }
    }
    return null;
  }

  function eraseAtWorldPoint(worldPt: Point) {
    const cur = pagesRef.current[safePageIdxRef.current];
    if (!cur || cur.elements.length === 0) return;
    const zoom = cameraRef.current.zoom;

    const remaining = cur.elements.filter((el) => !hitTestElement(el, worldPt, zoom));
    if (remaining.length !== cur.elements.length) {
      erasedDuringDragRef.current = true;
      updateCurrentPageElements(() => remaining, false);
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.button === 2) return;
    setOpenPopover('none');
    const { screenPt, worldPt, rect } = getScreenAndWorld(e);

    // Трекинг мультитача (2 пальца → зум + панорамирование)
    pointersRef.current.set(e.pointerId, screenPt);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
      activeDraftRef.current = null;
      marqueeRef.current = null;
      moveDragRef.current = null;
      handleDragRef.current = null;
      snapIndicatorRef.current = null;
      setLiveMeasure('');
      redrawLive();

      const [p1, p2] = Array.from(pointersRef.current.values());
      pinchRef.current = {
        startDist: Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        startCenter: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
        startCamera: { ...cameraRef.current },
      };
      setIsInteracting(true);
      return;
    }

    // Панорамирование по средней кнопке мыши или с зажатым Пробелом
    if (e.button === 1 || spacePressedRef.current) {
      pointerDownRef.current = true;
      setIsInteracting(true);
      panDragRef.current = {
        startScreen: screenPt,
        origPanX: cameraRef.current.panX,
        origPanY: cameraRef.current.panY,
      };
      return;
    }

    const curPage = pagesRef.current[safePageIdxRef.current];
    const elements = curPage?.elements || [];
    const bg = curPage?.bg || 'grid';
    const cam = cameraRef.current;

    // 1. ТЕКСТ И ФОРМУЛА
    if (tool === 'text') {
      const hit = findTopmostHit(worldPt);
      if (hit && hit.kind === 'text') {
        setTextModal({
          mode: 'edit',
          elementId: hit.id,
          pos: hit.pos,
          text: hit.text,
          fontSize: hit.fontSize,
          isCard: Boolean(hit.isCard),
        });
      } else {
        const snap = findSnapPoint(worldPt, elements, {
          snapEnabled,
          bg,
          zoom: cam.zoom,
        });
        setTextModal({
          mode: 'create',
          pos: snap.point,
          text: '',
          fontSize: 22,
          isCard: false,
        });
      }
      return;
    }

    // 2. ТОЧКА С АВТОПОДПИСЬЮ (A, B, C...)
    if (tool === 'point') {
      const snap = findSnapPoint(worldPt, elements, {
        snapEnabled,
        bg,
        zoom: cam.zoom,
      });
      const label = getNextPointLabel(elements);
      const created: BoardElement = {
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'point',
        color,
        pos: snap.point,
        label,
        showCoords: bg === 'coords',
      };
      playSound('success');
      updateCurrentPageElements((els) => [...els, created], true);
      setSelectedIds([created.id]);
      return;
    }

    // 3. ВЫБОР, ПЕРЕМЕЩЕНИЕ С МАГНИТОМ, РУЧКИ ВЕРШИН И РАМКА ВЫДЕЛЕНИЯ
    if (tool === 'select') {
      pointerDownRef.current = true;

      // Сначала проверяем попадание в ручку редактирования (если выделена 1 фигура)
      if (selectedIdsRef.current.length === 1) {
        const selEl = elements.find((el) => el.id === selectedIdsRef.current[0]);
        if (selEl) {
          const handles = getElementHandles(selEl);
          for (const h of handles) {
            const hs = worldToScreen(h.worldPt, rect.width, rect.height, cam);
            if (Math.hypot(screenPt.x - hs.x, screenPt.y - hs.y) <= 14) {
              setIsInteracting(true);
              handleDragRef.current = {
                elementId: selEl.id,
                handleId: h.id,
                origElement: selEl,
                origList: elements,
                moved: false,
              };
              return;
            }
          }
        }
      }

      const hit = findTopmostHit(worldPt);
      if (hit) {
        const alreadySelected = selectedIdsRef.current.includes(hit.id);
        const nextSelIds = alreadySelected ? selectedIdsRef.current : [hit.id];
        if (!alreadySelected) setSelectedIds(nextSelIds);

        const origMap = new Map<string, BoardElement>();
        for (const el of elements) {
          if (nextSelIds.includes(el.id)) origMap.set(el.id, el);
        }

        setIsInteracting(true);
        moveDragRef.current = {
          startWorld: worldPt,
          primaryOrigAnchor: getElementPrimaryAnchor(hit),
          origElements: origMap,
          origList: elements,
          moved: false,
        };
        return;
      }

      // Пустое место → начинаем рамку группового выделения
      setSelectedIds([]);
      setIsInteracting(true);
      marqueeRef.current = { start: worldPt, end: worldPt };
      redrawLive();
      return;
    }

    // 4. РИСОВАНИЕ, ФИГУРЫ, ЛАЗЕР, ЛАСТИК
    setSelectedIds([]);
    pointerDownRef.current = true;
    setIsInteracting(true);

    const rulerSnap =
      showRuler && (tool === 'pen' || tool === 'highlighter' || tool === 'line')
        ? snapPointToRulerEdge(screenPt, ruler)
        : { snapped: screenPt, onEdge: false };
    const worldFromRuler = rulerSnap.onEdge
      ? screenToWorld(rulerSnap.snapped, rect.width, rect.height, cam)
      : worldPt;

    if (tool === 'laser') {
      laserTrailRef.current.push({
        x: screenPt.x,
        y: screenPt.y,
        t: performance.now(),
      });
      ensureLaserLoop();
      return;
    }

    if (tool === 'eraser') {
      eraseSnapshotRef.current = elements;
      erasedDuringDragRef.current = false;
      eraseAtWorldPoint(worldPt);
      return;
    }

    if (tool === 'pen' || tool === 'highlighter') {
      activeDraftRef.current = {
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: tool,
        color,
        width,
        points: [worldFromRuler],
      };
      redrawLive();
      return;
    }

    // Фигуры с магнитом
    const snap = rulerSnap.onEdge
      ? { point: worldFromRuler, kind: 'none' as const }
      : findSnapPoint(worldPt, elements, { snapEnabled, bg, zoom: cam.zoom });
    snapIndicatorRef.current = snap;

    const id = `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (tool === 'line' || tool === 'arrow') {
      activeDraftRef.current = {
        id,
        kind: tool,
        color,
        width,
        start: snap.point,
        end: snap.point,
        showMeasure: false,
      };
    } else if (tool === 'rect') {
      activeDraftRef.current = {
        id,
        kind: 'rect',
        color,
        width,
        start: snap.point,
        end: snap.point,
        filled: fillShapes,
        showMeasure: false,
      };
    } else if (tool === 'triangle') {
      draftOriginRef.current = snap.point;
      activeDraftRef.current = {
        id,
        kind: 'triangle',
        color,
        width,
        p1: snap.point,
        p2: snap.point,
        p3: snap.point,
        filled: fillShapes,
        showMeasure: false,
      };
    } else if (tool === 'circle') {
      activeDraftRef.current = {
        id,
        kind: 'circle',
        color,
        width,
        center: snap.point,
        radius: 0,
        filled: fillShapes,
        showMeasure: false,
      };
    }

    redrawLive();
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const { screenPt, worldPt, rect } = getScreenAndWorld(e);

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, screenPt);
    }

    // Двухпальцевый зум и панорамирование
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const center = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };

      const base = pinchRef.current;
      const nextZoom = clampZoom(base.startCamera.zoom * (dist / base.startDist));
      const anchorWorldX =
        (base.startCenter.x - rect.width / 2 - base.startCamera.panX) /
        base.startCamera.zoom;
      const anchorWorldY =
        (base.startCenter.y - rect.height / 2 - base.startCamera.panY) /
        base.startCamera.zoom;

      setCamera({
        zoom: nextZoom,
        panX: center.x - rect.width / 2 - anchorWorldX * nextZoom,
        panY: center.y - rect.height / 2 - anchorWorldY * nextZoom,
      });
      return;
    }

    if (!pointerDownRef.current) return;

    // Сдвиг холста мышкой
    if (panDragRef.current) {
      const p = panDragRef.current;
      setCamera((prev) => ({
        ...prev,
        panX: p.origPanX + (screenPt.x - p.startScreen.x),
        panY: p.origPanY + (screenPt.y - p.startScreen.y),
      }));
      return;
    }

    const curPage = pagesRef.current[safePageIdxRef.current];
    const elements = curPage?.elements || [];
    const bg = curPage?.bg || 'grid';
    const cam = cameraRef.current;
    const isCoords = bg === 'coords';

    // 1. Перетаскивание вершины/ручки с магнитом
    if (handleDragRef.current) {
      const hd = handleDragRef.current;
      const orig = hd.origElement;
      const angleAnchor =
        orig.kind === 'line' || orig.kind === 'arrow'
          ? hd.handleId === 'start'
            ? orig.end
            : orig.start
          : null;

      const snap = findSnapPoint(worldPt, hd.origList, {
        snapEnabled,
        bg,
        zoom: cam.zoom,
        excludeIds: new Set([hd.elementId]),
        angleAnchor,
      });
      snapIndicatorRef.current = snap;

      const updated = updateElementHandle(orig, hd.handleId, snap.point);
      hd.moved = true;
      updateCurrentPageElements(
        (els) => els.map((el) => (el.id === hd.elementId ? updated : el)),
        false
      );
      setLiveMeasure(getElementSummary(updated, isCoords) || '');
      redrawLive();
      return;
    }

    // 2. Перемещение выделенных объектов с умным магнитом!
    if (moveDragRef.current) {
      const md = moveDragRef.current;
      const rawDx = worldPt.x - md.startWorld.x;
      const rawDy = worldPt.y - md.startWorld.y;

      if (!md.moved && Math.hypot(rawDx, rawDy) < 2 / cam.zoom) return;
      md.moved = true;

      const desiredAnchor = {
        x: md.primaryOrigAnchor.x + rawDx,
        y: md.primaryOrigAnchor.y + rawDy,
      };
      const excludeIds = new Set(md.origElements.keys());
      const snap = findSnapPoint(desiredAnchor, md.origList, {
        snapEnabled,
        bg,
        zoom: cam.zoom,
        excludeIds,
      });
      snapIndicatorRef.current = snap;

      const snappedDx = snap.point.x - md.primaryOrigAnchor.x;
      const snappedDy = snap.point.y - md.primaryOrigAnchor.y;

      updateCurrentPageElements(
        (els) =>
          els.map((el) => {
            const orig = md.origElements.get(el.id);
            return orig ? translateElement(orig, snappedDx, snappedDy) : el;
          }),
        false
      );
      redrawLive();
      return;
    }

    // 3. Рамка группового выделения
    if (marqueeRef.current) {
      marqueeRef.current.end = worldPt;
      redrawLive();
      return;
    }

    if (tool === 'laser') {
      laserTrailRef.current.push({
        x: screenPt.x,
        y: screenPt.y,
        t: performance.now(),
      });
      ensureLaserLoop();
      return;
    }

    if (tool === 'eraser') {
      eraseAtWorldPoint(worldPt);
      return;
    }

    const draft = activeDraftRef.current;
    if (!draft) return;

    const rulerSnap =
      showRuler && (tool === 'pen' || tool === 'highlighter' || tool === 'line')
        ? snapPointToRulerEdge(screenPt, ruler)
        : { snapped: screenPt, onEdge: false };
    const worldFromRuler = rulerSnap.onEdge
      ? screenToWorld(rulerSnap.snapped, rect.width, rect.height, cam)
      : worldPt;

    if (draft.kind === 'pen' || draft.kind === 'highlighter') {
      const last = draft.points[draft.points.length - 1];
      if (!last || Math.hypot(worldFromRuler.x - last.x, worldFromRuler.y - last.y) >= 2 / cam.zoom) {
        draft.points.push(worldFromRuler);
        redrawLive();
      }
      return;
    }

    // Тянем геометрическую фигуру с магнитом + живой чип размеров сверху
    const angleAnchor =
      draft.kind === 'line' || draft.kind === 'arrow' ? draft.start : null;
    const snap = rulerSnap.onEdge
      ? { point: worldFromRuler, kind: 'none' as const }
      : findSnapPoint(worldPt, elements, {
          snapEnabled,
          bg,
          zoom: cam.zoom,
          angleAnchor,
        });
    snapIndicatorRef.current = snap;

    if (draft.kind === 'line' || draft.kind === 'arrow' || draft.kind === 'rect') {
      draft.end = snap.point;
    } else if (draft.kind === 'triangle') {
      const origin = draftOriginRef.current || draft.p1;
      draft.p1 = { x: (origin.x + snap.point.x) / 2, y: origin.y };
      draft.p2 = { x: origin.x, y: snap.point.y };
      draft.p3 = { x: snap.point.x, y: snap.point.y };
    } else if (draft.kind === 'circle') {
      draft.radius = Math.hypot(
        snap.point.x - draft.center.x,
        snap.point.y - draft.center.y
      );
    }

    setLiveMeasure(getElementSummary(draft, isCoords) || '');
    redrawLive();
  }

  function finishPointer(e: React.PointerEvent<HTMLCanvasElement>) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    if (!pointerDownRef.current) {
      if (pointersRef.current.size === 0) setIsInteracting(false);
      return;
    }
    pointerDownRef.current = false;
    setIsInteracting(false);
    setLiveMeasure('');
    snapIndicatorRef.current = null;

    if (panDragRef.current) {
      panDragRef.current = null;
      return;
    }

    if (handleDragRef.current) {
      const hd = handleDragRef.current;
      handleDragRef.current = null;
      if (hd.moved) {
        setPages((prev) =>
          prev.map((page, idx) =>
            idx === safePageIdxRef.current
              ? {
                  ...page,
                  undoStack: [...page.undoStack.slice(-39), hd.origList],
                  redoStack: [],
                }
              : page
          )
        );
      }
      redrawLive();
      return;
    }

    if (moveDragRef.current) {
      const md = moveDragRef.current;
      moveDragRef.current = null;
      if (md.moved) {
        setPages((prev) =>
          prev.map((page, idx) =>
            idx === safePageIdxRef.current
              ? {
                  ...page,
                  undoStack: [...page.undoStack.slice(-39), md.origList],
                  redoStack: [],
                }
              : page
          )
        );
      }
      redrawLive();
      return;
    }

    if (marqueeRef.current) {
      const mq = marqueeRef.current;
      marqueeRef.current = null;
      const box = {
        minX: Math.min(mq.start.x, mq.end.x),
        minY: Math.min(mq.start.y, mq.end.y),
        maxX: Math.max(mq.start.x, mq.end.x),
        maxY: Math.max(mq.start.y, mq.end.y),
      };
      if (box.maxX - box.minX > 4 || box.maxY - box.minY > 4) {
        const cur = pagesRef.current[safePageIdxRef.current];
        const hits = (cur?.elements || [])
          .filter((el) => elementIntersectsRect(el, box))
          .map((el) => el.id);
        setSelectedIds(hits);
      }
      redrawLive();
      return;
    }

    if (tool === 'eraser') {
      if (erasedDuringDragRef.current && eraseSnapshotRef.current) {
        const snapBefore = eraseSnapshotRef.current;
        setPages((prev) =>
          prev.map((page, idx) =>
            idx === safePageIdxRef.current
              ? {
                  ...page,
                  undoStack: [...page.undoStack.slice(-39), snapBefore],
                  redoStack: [],
                }
              : page
          )
        );
      }
      eraseSnapshotRef.current = null;
      erasedDuringDragRef.current = false;
      redrawLive();
      return;
    }

    const draft = activeDraftRef.current;
    if (!draft) {
      redrawLive();
      return;
    }
    activeDraftRef.current = null;
    draftOriginRef.current = null;
    redrawLive();

    // Игнорируем случайные микро-клики для фигур
    if (
      (draft.kind === 'line' || draft.kind === 'arrow' || draft.kind === 'rect') &&
      Math.hypot(draft.end.x - draft.start.x, draft.end.y - draft.start.y) < 4
    ) {
      return;
    }
    if (draft.kind === 'circle' && draft.radius < 4) return;
    if (
      draft.kind === 'triangle' &&
      (Math.abs(draft.p3.x - draft.p2.x) < 6 || Math.abs(draft.p2.y - draft.p1.y) < 6)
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

    const cam = cameraRef.current;
    const isDark = page.bg === 'chalk';
    const isCoords = page.bg === 'coords';

    ctx.scale(scale, scale);
    drawBoardBackground(ctx, rect.width, rect.height, page.bg, cam);
    for (const el of page.elements) {
      drawBoardElement(ctx, el, {
        width: rect.width,
        height: rect.height,
        camera: cam,
        isCoords,
        isDark,
      });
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
        showGlobalToast('Ошибка загрузки листа доски: ' + upErr.message, 'error');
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
        await supabase.storage.from('lesson-materials').remove([path]);
        showGlobalToast(
          'Ошибка сохранения в материалы урока: ' +
            (dbErr?.message || 'неизвестная ошибка'),
          'error'
        );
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
    if (e.buttons === 0 && e.pointerType !== 'touch') return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pct = ((e.clientY - rect.top) / rect.height) * 100;
    setShadeTopPct(Math.max(8, Math.min(92, pct)));
  }

  const isDarkSurface = currentPage?.bg === 'chalk';
  const isCoordsBg = currentPage?.bg === 'coords';
  const canUndo = (currentPage?.undoStack.length ?? 0) > 0;
  const canRedo = (currentPage?.redoStack.length ?? 0) > 0;
  const hasElements = (currentPage?.elements.length ?? 0) > 0;
  const isCameraMoved =
    camera.zoom !== 1 || Math.abs(camera.panX) > 2 || Math.abs(camera.panY) > 2;

  const isBrushActive =
    tool === 'pen' || tool === 'highlighter' || tool === 'laser';
  const activeBrushMeta =
    BRUSH_TOOLS.find((b) => b.id === (isBrushActive ? tool : lastBrushTool)) ||
    BRUSH_TOOLS[0];
  const ActiveBrushIcon = activeBrushMeta.Icon;

  const isShapeActive =
    tool === 'line' ||
    tool === 'arrow' ||
    tool === 'rect' ||
    tool === 'triangle' ||
    tool === 'circle' ||
    tool === 'point';
  const activeShapeMeta =
    SHAPE_TOOLS.find((s) => s.id === (isShapeActive ? tool : lastShapeTool)) ||
    SHAPE_TOOLS[0];
  const ActiveShapeIcon = activeShapeMeta.Icon;

  const activeBgMeta =
    BG_LIST.find((b) => b.id === (currentPage?.bg || 'grid')) || BG_LIST[0];
  const ActiveBgIcon = activeBgMeta.Icon;

  // Данные для режима «Подмена дока → Инспектор выбранной фигуры»
  const selectedElements = (currentPage?.elements || []).filter((el) =>
    selectedIds.includes(el.id)
  );
  const singleSelected =
    selectedElements.length === 1 ? selectedElements[0] : null;
  const showInspectorDock =
    selectedElements.length > 0 && openPopover !== 'brush' && openPopover !== 'shapes';

  const canPinMeasure = selectedElements.some(
    (el) =>
      el.kind === 'line' ||
      el.kind === 'arrow' ||
      el.kind === 'rect' ||
      el.kind === 'triangle' ||
      el.kind === 'circle' ||
      (el.kind === 'point' && isCoordsBg)
  );
  const isMeasurePinned = selectedElements.some((el) =>
    el.kind === 'point'
      ? el.showCoords !== false
      : 'showMeasure' in el && Boolean(el.showMeasure)
  );
  const canFillSelected = selectedElements.some(
    (el) => el.kind === 'rect' || el.kind === 'triangle' || el.kind === 'circle'
  );
  const isFillOnSelected = selectedElements.some(
    (el) => 'filled' in el && Boolean(el.filled)
  );

  const inspectorSummary = singleSelected
    ? getElementSummary(singleSelected, isCoordsBg) || 'Выбрано: 1'
    : `Выбрано: ${selectedElements.length}`;

  // Полная доска закрывает весь экран (100% высоты поверх шапки); Сплит — половина
  const containerClass =
    viewMode === 'full'
      ? 'fixed inset-0 z-50'
      : 'fixed top-1/2 inset-x-0 bottom-0 md:top-16 md:left-auto md:right-0 md:w-1/2 z-40 border-t md:border-t-0 md:border-l border-slate-300 shadow-2xl';

  const chromeFadeClass = isInteracting
    ? 'opacity-20 pointer-events-none'
    : 'opacity-100 pointer-events-auto';

  return (
    <div
      ref={containerRef}
      data-surface={isDarkSurface ? 'dark' : 'light'}
      className={`mathboard-ui ${containerClass} overflow-hidden`}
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
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        className={`absolute inset-0 w-full h-full touch-none ${
          spacePressed
            ? 'cursor-grab active:cursor-grabbing'
            : tool === 'select'
              ? 'cursor-default'
              : tool === 'eraser'
                ? 'cursor-cell'
                : tool === 'laser'
                  ? 'cursor-pointer'
                  : tool === 'text'
                    ? 'cursor-text'
                    : 'cursor-crosshair'
        }`}
      />

      {/* Адаптивные Линейка и Транспортир */}
      <BoardGeoTools
        showRuler={showRuler}
        showProtractor={showProtractor}
        zoom={camera.zoom}
        ruler={ruler}
        onRulerChange={setRuler}
        onCloseRuler={() => setShowRuler(false)}
        onCloseProtractor={() => setShowProtractor(false)}
      />

      {/* Шторка-занавес */}
      {shadeOpen && (
        <div
          style={{
            top: `${shadeTopPct}%`,
            backgroundColor: 'rgba(15, 23, 42, 0.96)',
          }}
          className="absolute inset-x-0 bottom-0 z-20 backdrop-blur-md border-t-2 border-indigo-400 shadow-2xl pointer-events-auto flex flex-col"
        >
          <div
            onPointerDown={handleShadePointerDown}
            onPointerMove={handleShadePointerMove}
            style={{ backgroundColor: '#1E293B', color: '#F1F5F9' }}
            className="h-9 cursor-ns-resize touch-none flex items-center justify-between px-4 text-xs font-semibold select-none"
          >
            <div className="flex items-center gap-2 truncate">
              <IconShade className="w-4 h-4 shrink-0" />
              <span className="truncate">Потяните шторку вверх или вниз</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playSound('click');
                setShadeOpen(false);
              }}
              style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#FFFFFF' }}
              className="w-6 h-6 rounded-lg flex items-center justify-center hover:opacity-80 transition shrink-0"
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

      {/* ЖИВОЙ ЧИП РАЗМЕРОВ (появляется только в момент рисования/ресайза) */}
      {liveMeasure && (
        <div
          style={{ backgroundColor: '#0F172A', color: '#FFFFFF' }}
          className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full font-mono text-xs font-extrabold shadow-lg pointer-events-none whitespace-nowrap"
        >
          {liveMeasure}
        </div>
      )}

      {/* Тост */}
      {toast && !liveMeasure && (
        <div
          style={{ backgroundColor: '#0F172A', color: '#FFFFFF' }}
          className="absolute top-14 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1 rounded-full text-xs font-bold shadow-lg animate-pop pointer-events-none whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* УЛЬТРА-КОМПАКТНАЯ ВЕРХНЯЯ КАПСУЛА (38px, помещается на 360px) */}
      <div
        className={`absolute top-2.5 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-12px)] transition-opacity duration-150 print:hidden select-none ${chromeFadeClass}`}
      >
        <div className="relative">
          <div className="mb-pill h-10 p-1 rounded-2xl border backdrop-blur-md inline-flex items-center gap-0.5">
            {/* Переключатель Доска ↔ Сплит */}
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setViewMode((m) => (m === 'full' ? 'split' : 'full'));
                setOpenPopover('none');
              }}
              title={viewMode === 'full' ? 'Открыть рядом с уроком (Сплит)' : 'Развернуть на весь экран'}
              className="mb-btn h-8 px-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
            >
              {viewMode === 'full' ? (
                <IconSplit className="w-4 h-4 shrink-0" />
              ) : (
                <IconFull className="w-4 h-4 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {viewMode === 'full' ? 'Сплит' : 'Весь экран'}
              </span>
            </button>

            <div className="mb-divider w-px h-5 mx-0.5" />

            {/* Листы */}
            <button
              type="button"
              disabled={safePageIdx === 0}
              onClick={() => {
                playSound('click');
                setSelectedIds([]);
                setPageIdx((i) => Math.max(0, i - 1));
              }}
              title="Предыдущий лист"
              className="mb-btn w-7 h-8 rounded-xl flex items-center justify-center disabled:opacity-30 transition"
            >
              <IconChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-0.5 text-xs font-extrabold tabular-nums">
              {safePageIdx + 1}/{pages.length}
            </span>
            <button
              type="button"
              disabled={safePageIdx >= pages.length - 1}
              onClick={() => {
                playSound('click');
                setSelectedIds([]);
                setPageIdx((i) => Math.min(pages.length - 1, i + 1));
              }}
              title="Следующий лист"
              className="mb-btn w-7 h-8 rounded-xl flex items-center justify-center disabled:opacity-30 transition"
            >
              <IconChevronRight className="w-4 h-4" />
            </button>
            {pages.length < 10 && (
              <button
                type="button"
                onClick={addNewPage}
                title="Новый лист"
                className="mb-btn w-7 h-8 rounded-xl flex items-center justify-center transition"
              >
                <IconPlus className="w-4 h-4" />
              </button>
            )}

            <div className="mb-divider w-px h-5 mx-0.5" />

            {/* МАГНИТ — всегда под рукой */}
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setSnapEnabled((v) => !v);
                showToast(!snapEnabled ? 'Магнит включён (сетка, углы, вершины)' : 'Магнит выключен');
              }}
              title="Умный магнит: сетка, вершины фигур и углы 15°"
              className={`h-8 px-2 rounded-xl text-xs font-bold flex items-center gap-1 transition ${
                snapEnabled ? 'mb-btn-active' : 'mb-btn'
              }`}
            >
              <IconMagnet className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">Магнит</span>
            </button>

            {/* Фон */}
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setOpenPopover((p) => (p === 'bg' ? 'none' : 'bg'));
              }}
              title={`Фон: ${activeBgMeta.label}`}
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
                openPopover === 'bg' ? 'mb-btn-active' : 'mb-btn'
              }`}
            >
              <ActiveBgIcon className="w-4 h-4" />
            </button>

            {/* Индикатор зума (только если изменили масштаб или сдвинули) */}
            {isCameraMoved && (
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setCamera(DEFAULT_CAMERA);
                }}
                title="Вернуться в центр (100%)"
                className="mb-btn h-8 px-1.5 rounded-xl font-mono text-[11px] font-extrabold tabular-nums"
              >
                {Math.round(camera.zoom * 100)}%
              </button>
            )}

            {/* Меню ⋯ (приборы, задача, экспорт, очистка) */}
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setOpenPopover((p) => (p === 'more' ? 'none' : 'more'));
              }}
              title="Приборы, задача и сохранение"
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
                openPopover === 'more' ? 'mb-btn-active' : 'mb-btn'
              }`}
            >
              <IconMore className="w-4 h-4" />
            </button>

            <div className="mb-divider w-px h-5 mx-0.5" />

            {/* Единственная кнопка выхода из доски */}
            <button
              type="button"
              onClick={onExitBoard}
              title="Закрыть доску"
              className="mb-btn-danger w-8 h-8 rounded-xl flex items-center justify-center transition"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>

          {/* POPOVER: Фон */}
          {openPopover === 'bg' && (
            <div className="mb-popover absolute right-12 top-full mt-2 w-44 p-1.5 rounded-2xl border backdrop-blur-xl space-y-0.5 z-40 animate-pop">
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

          {/* POPOVER: Меню ⋯ */}
          {openPopover === 'more' && (
            <div className="mb-popover absolute right-0 top-full mt-2 w-60 p-1.5 rounded-2xl border backdrop-blur-xl space-y-0.5 z-40 animate-pop">
              {/* Приборы */}
              <div className="grid grid-cols-3 gap-1 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    toggleRuler();
                    setOpenPopover('none');
                  }}
                  className={`h-9 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 transition ${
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
                  className={`h-9 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 transition ${
                    showProtractor ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconProtractor className="w-4 h-4" />
                  <span>Трансп.</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setShadeOpen((v) => !v);
                    setOpenPopover('none');
                  }}
                  className={`h-9 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 transition ${
                    shadeOpen ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconShade className="w-4 h-4" />
                  <span>Шторка</span>
                </button>
              </div>

              <div className="mb-divider h-px my-1" />

              {topic && (
                <button
                  type="button"
                  onClick={handleInsertLessonTask}
                  className="mb-btn w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition text-left"
                >
                  <IconNote className="w-4 h-4 shrink-0" />
                  <span>Вставить задачу из урока</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadPng}
                className="mb-btn w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition text-left"
              >
                <IconDownload className="w-4 h-4 shrink-0" />
                <span>Скачать лист в PNG</span>
              </button>

              {isTeacher && topic && (
                <button
                  type="button"
                  disabled={savingToLesson}
                  onClick={handleSaveToLesson}
                  className="mb-btn w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition text-left disabled:opacity-50"
                >
                  <IconSave className="w-4 h-4 shrink-0" />
                  <span>
                    {savingToLesson ? 'Сохраняем...' : 'Сохранить в материалы'}
                  </span>
                </button>
              )}

              {canRedo && (
                <button
                  type="button"
                  onClick={() => {
                    handleRedo();
                    setOpenPopover('none');
                  }}
                  className="mb-btn w-full sm:hidden px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition text-left"
                >
                  <IconRedo className="w-4 h-4 shrink-0" />
                  <span>Вернуть (Redo)</span>
                </button>
              )}

              <div className="mb-divider h-px my-1" />

              {pages.length > 1 && (
                <button
                  type="button"
                  onClick={deleteCurrentPage}
                  className="mb-btn-danger w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition text-left"
                >
                  <IconClose className="w-4 h-4 shrink-0" />
                  <span>Удалить текущий лист</span>
                </button>
              )}

              <button
                type="button"
                disabled={!hasElements}
                onClick={handleClearPage}
                className="mb-btn-danger w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 disabled:opacity-35 transition text-left"
              >
                <IconTrash className="w-4 h-4 shrink-0" />
                <span>
                  {confirmClear ? 'Нажми ещё раз — очистить!' : 'Очистить лист'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* МОДАЛКА ТЕКСТА И ФОРМУЛ (с поддержкой настоящих дробей 3/4) */}
      {textModal && (
        <div
          onClick={() => setTextModal(null)}
          className="absolute inset-0 z-40 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center p-3 pointer-events-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mb-popover w-full max-w-md rounded-2xl border p-4 space-y-3 animate-pop"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wide">
                  {textModal.mode === 'edit' ? '✏️ Изменить запись' : 'T Текст и формула'}
                </div>
                <div className="mb-btn-muted text-[10px] font-semibold">
                  Дроби вроде 3/4 рисуются с горизонтальной чертой
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTextModal(null)}
                className="mb-btn w-7 h-7 rounded-lg flex items-center justify-center"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <textarea
              autoFocus
              rows={3}
              value={textModal.text}
              onChange={(e) =>
                setTextModal((prev) =>
                  prev ? { ...prev, text: e.target.value } : null
                )
              }
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveTextModal();
                }
              }}
              placeholder="Например: 3/4 + 1/2 = 1 1/4"
              style={{
                backgroundColor: isDarkSurface ? '#0A221B' : '#F8FAFC',
                color: isDarkSurface ? '#F8FAFC' : '#0F172A',
                borderColor: isDarkSurface ? 'rgba(255,255,255,0.2)' : '#CBD5E1',
              }}
              className="w-full p-3 text-sm font-mono font-bold rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <div className="flex flex-wrap gap-1">
              {MATH_QUICK_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setTextModal((prev) =>
                      prev ? { ...prev, text: prev.text + sym } : null
                    );
                  }}
                  className="mb-btn h-7 min-w-[28px] px-1.5 rounded-lg border border-current/15 font-mono text-xs font-extrabold"
                >
                  {sym}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1">
                {([16, 22, 30] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() =>
                      setTextModal((prev) =>
                        prev ? { ...prev, fontSize: sz } : null
                      )
                    }
                    className={`h-8 px-2.5 rounded-lg text-xs font-extrabold transition ${
                      textModal.fontSize === sz ? 'mb-btn-active' : 'mb-btn'
                    }`}
                  >
                    {sz === 16 ? 'S' : sz === 22 ? 'M' : 'L'}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setTextModal((prev) =>
                      prev ? { ...prev, isCard: !prev.isCard } : null
                    )
                  }
                  className={`h-8 px-2.5 rounded-lg text-xs font-bold transition ${
                    textModal.isCard ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  📌 Стикер
                </button>
              </div>

              <button
                type="button"
                onClick={handleSaveTextModal}
                className="mb-btn-save h-8 px-4 rounded-xl text-xs font-extrabold transition"
              >
                ✓ Поставить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* НИЖНИЙ ДОК (СТРОГО ОДИН ЭТАЖ: либо 6 инструментов, либо Инспектор выбранной фигуры) */}
      <div
        className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-12px)] transition-opacity duration-150 print:hidden select-none ${chromeFadeClass}`}
      >
        <div className="relative flex flex-col items-center">
          {/* POPOVER: Перекраска выбранных объектов */}
          {openPopover === 'selColor' && showInspectorDock && (
            <div className="mb-popover absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-2.5 rounded-2xl border backdrop-blur-xl flex items-center gap-2 animate-pop">
              {BOARD_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() => handleRecolorSelected(c.value)}
                  className="w-7 h-7 rounded-full border-2 hover:scale-110 transition"
                  style={{
                    backgroundColor: c.value,
                    borderColor:
                      c.value === '#FFFFFF' ? '#94A3B8' : 'rgba(148,163,184,0.5)',
                  }}
                />
              ))}
            </div>
          )}

          {/* POPOVER: Кисть (Ручка / Маркер / Лазер + Цвет + Толщина) */}
          {openPopover === 'brush' && (
            <div className="mb-popover absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 p-3 rounded-2xl border backdrop-blur-xl space-y-3 w-[min(300px,calc(100vw-24px))] animate-pop">
              <div className="grid grid-cols-3 gap-1">
                {BRUSH_TOOLS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setTool(id);
                      setLastBrushTool(id);
                    }}
                    className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      tool === id ? 'mb-btn-active' : 'mb-btn'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-1">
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
                        if (!isBrushActive) setTool(lastBrushTool);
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
                  Толщина
                </span>
                <div className="flex items-center gap-1">
                  {BOARD_WIDTHS.map((w) => (
                    <button
                      key={w.value}
                      type="button"
                      onClick={() => {
                        playSound('click');
                        setWidth(w.value);
                      }}
                      className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-[11px] font-bold transition ${
                        width === w.value ? 'mb-btn-active' : 'mb-btn'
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
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* POPOVER: Фигуры (6 инструментов + Заливка) */}
          {openPopover === 'shapes' && (
            <div className="mb-popover absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 p-2.5 rounded-2xl border backdrop-blur-xl space-y-2 w-[min(320px,calc(100vw-24px))] animate-pop">
              <div className="grid grid-cols-3 gap-1">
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
                    className={`h-9 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      tool === id ? 'mb-btn-active' : 'mb-btn'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>

              <div className="mb-divider h-px" />

              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setFillShapes((v) => !v);
                }}
                className={`w-full h-8 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  fillShapes ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <IconFill className="w-4 h-4" />
                <span>{fillShapes ? 'Заливка фигур: ВКЛ' : 'Заливка фигур: ВЫКЛ'}</span>
              </button>
            </div>
          )}

          {/* ПОДМЕНА ДОКА: ИНСПЕКТОР ВЫДЕЛЕННОЙ ФИГУРЫ vs 6 ИНСТРУМЕНТОВ */}
          {showInspectorDock ? (
            <div className="mb-pill h-12 px-1.5 rounded-2xl border backdrop-blur-md flex items-center gap-1 max-w-[calc(100vw-12px)] animate-pop">
              <span className="px-2 font-mono text-[11px] sm:text-xs font-extrabold truncate max-w-[140px] sm:max-w-[260px]">
                {inspectorSummary}
              </span>

              <div className="mb-divider w-px h-6 shrink-0" />

              {canPinMeasure && (
                <button
                  type="button"
                  onClick={handleToggleMeasureSelected}
                  title={
                    isMeasurePinned
                      ? 'Убрать подпись размеров с холста'
                      : 'Закрепить размеры сторон на холсте'
                  }
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                    isMeasurePinned ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconPin className="w-4 h-4" />
                </button>
              )}

              {canFillSelected && (
                <button
                  type="button"
                  onClick={handleToggleFillSelected}
                  title="Включить/выключить заливку"
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                    isFillOnSelected ? 'mb-btn-active' : 'mb-btn'
                  }`}
                >
                  <IconFill className="w-4 h-4" />
                </button>
              )}

              {singleSelected?.kind === 'text' && (
                <button
                  type="button"
                  onClick={() =>
                    setTextModal({
                      mode: 'edit',
                      elementId: singleSelected.id,
                      pos: singleSelected.pos,
                      text: singleSelected.text,
                      fontSize: singleSelected.fontSize,
                      isCard: Boolean(singleSelected.isCard),
                    })
                  }
                  title="Редактировать текст"
                  className="mb-btn w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                >
                  <IconText className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setOpenPopover((p) => (p === 'selColor' ? 'none' : 'selColor'))
                }
                title="Изменить цвет"
                className="mb-btn w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              >
                <span
                  className="w-5 h-5 rounded-full border-2 border-slate-400/60"
                  style={{
                    backgroundColor: singleSelected?.color || color,
                  }}
                />
              </button>

              <button
                type="button"
                onClick={handleDuplicateSelected}
                title="Дублировать (Ctrl+D)"
                className="mb-btn w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              >
                <IconCopy className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleDeleteSelected}
                title="Удалить (Del)"
                className="mb-btn-danger w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              >
                <IconTrash className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setOpenPopover('none');
                }}
                title="Снять выделение"
                className="mb-btn w-8 h-9 rounded-xl flex items-center justify-center shrink-0"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="mb-pill p-1 sm:p-1.5 rounded-2xl border backdrop-blur-md flex items-center gap-0.5 sm:gap-1">
              {/* 1. Выбор / Перемещение / Ручки вершин */}
              <button
                type="button"
                title="Выбор, перенос с магнитом и изменение углов (V)"
                onClick={() => {
                  playSound('click');
                  setTool('select');
                  setOpenPopover('none');
                }}
                className={`h-11 w-11 sm:w-auto sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
                  tool === 'select' ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <IconCursor className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  Выбор
                </span>
              </button>

              {/* 2. Объединённая кисть */}
              <button
                type="button"
                title={`${activeBrushMeta.label} — нажми ещё раз для цвета и толщины (P)`}
                onClick={() => {
                  playSound('click');
                  if (!isBrushActive) {
                    setTool(lastBrushTool);
                    setOpenPopover('none');
                  } else {
                    setOpenPopover((p) => (p === 'brush' ? 'none' : 'brush'));
                  }
                }}
                className={`relative h-11 w-11 sm:w-auto sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
                  isBrushActive || openPopover === 'brush'
                    ? 'mb-btn-active'
                    : 'mb-btn'
                }`}
              >
                <ActiveBrushIcon className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  {activeBrushMeta.label}
                </span>
                <span
                  className="w-4 h-[3px] rounded-full"
                  style={{
                    backgroundColor:
                      isBrushActive && color === '#4F46E5' ? '#FFFFFF' : color,
                  }}
                />
              </button>

              {/* 3. Геометрические фигуры + Точка */}
              <button
                type="button"
                title="Фигуры и Точка A"
                onClick={() => {
                  playSound('click');
                  setOpenPopover((p) => (p === 'shapes' ? 'none' : 'shapes'));
                }}
                className={`h-11 w-11 sm:w-auto sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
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

              {/* 4. Текст и формулы */}
              <button
                type="button"
                title="Текст и формулы с дробями (T)"
                onClick={() => {
                  playSound('click');
                  setTool('text');
                  setOpenPopover('none');
                }}
                className={`h-11 w-11 sm:w-auto sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
                  tool === 'text' ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <IconText className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  Текст
                </span>
              </button>

              {/* 5. Ластик */}
              <button
                type="button"
                title="Ластик (E)"
                onClick={() => {
                  playSound('click');
                  setTool('eraser');
                  setOpenPopover('none');
                }}
                className={`h-11 w-11 sm:w-auto sm:px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
                  tool === 'eraser' ? 'mb-btn-active' : 'mb-btn'
                }`}
              >
                <IconEraser className="w-[18px] h-[18px]" />
                <span className="hidden md:block text-[9px] font-bold leading-none">
                  Ластик
                </span>
              </button>

              <div className="mb-divider w-px h-6 mx-0.5" />

              {/* 6. Отмена (+ Вернуть на широких экранах) */}
              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                title="Отменить (Ctrl+Z)"
                className="mb-btn w-10 h-11 rounded-xl flex items-center justify-center disabled:opacity-30 transition"
              >
                <IconUndo className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                disabled={!canRedo}
                onClick={handleRedo}
                title="Вернуть (Ctrl+Y)"
                className="mb-btn hidden sm:flex w-10 h-11 rounded-xl items-center justify-center disabled:opacity-30 transition"
              >
                <IconRedo className="w-[18px] h-[18px]" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}