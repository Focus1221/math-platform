'use client';

import { useEffect, useRef, useState } from 'react';
import { GRID_STEP, type Point } from './boardTypes';

export interface RulerState {
  x: number;
  y: number;
  angle: number;
  length: number;
}

interface ProtractorState {
  cx: number;
  cy: number;
  angle: number;
}

interface Props {
  showRuler: boolean;
  showProtractor: boolean;
  zoom: number;
  ruler: RulerState;
  onRulerChange: (next: RulerState) => void;
  onCloseRuler: () => void;
  onCloseProtractor: () => void;
}

const RULER_HEIGHT = 52;

export function snapPointToRulerEdge(
  pt: Point,
  ruler: RulerState,
  threshold = 24
): { snapped: Point; onEdge: boolean } {
  const rad = (ruler.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const dx = pt.x - ruler.x;
  const dy = pt.y - ruler.y;

  const along = dx * cos + dy * sin;
  const perp = -dx * sin + dy * cos;

  if (along >= -14 && along <= ruler.length + 14 && Math.abs(perp) <= threshold) {
    const clampedAlong = Math.max(0, Math.min(ruler.length, along));
    return {
      snapped: {
        x: ruler.x + clampedAlong * cos,
        y: ruler.y + clampedAlong * sin,
      },
      onEdge: true,
    };
  }

  return { snapped: pt, onEdge: false };
}

function snapAngle(deg: number): number {
  const normalized = ((deg % 360) + 360) % 360;
  const step = 15;
  const nearest = Math.round(normalized / step) * step;
  if (Math.abs(normalized - nearest) <= 2.5) {
    return nearest % 360;
  }
  return Math.round(normalized);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export default function BoardGeoTools({
  showRuler,
  showProtractor,
  zoom,
  ruler,
  onRulerChange,
  onCloseRuler,
  onCloseProtractor,
}: Props) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ w: 400, h: 520 });
  const [customProtractor, setCustomProtractor] = useState<ProtractorState | null>(
    null
  );

  const showRulerRef = useRef(showRuler);
  const rulerRef = useRef(ruler);
  const onRulerChangeRef = useRef(onRulerChange);

  useEffect(() => {
    showRulerRef.current = showRuler;
    rulerRef.current = ruler;
    onRulerChangeRef.current = onRulerChange;
  }, [showRuler, ruler, onRulerChange]);

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const w = rect.width;
      const h = rect.height;
      setBox((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));

      if (showRulerRef.current) {
        const cur = rulerRef.current;
        const maxLen = Math.max(140, Math.floor(w - 32));
        const nextLen = Math.min(cur.length, maxLen);
        const nextX = clamp(cur.x, -nextLen * 0.5, Math.max(12, w - 48));
        const nextY = clamp(cur.y, 48, Math.max(48, h - 60));

        if (nextLen !== cur.length || nextX !== cur.x || nextY !== cur.y) {
          onRulerChangeRef.current({
            ...cur,
            x: nextX,
            y: nextY,
            length: nextLen,
          });
        }
      }
    };

    const obs = new ResizeObserver(updateSize);
    obs.observe(el);
    const rafId = requestAnimationFrame(updateSize);
    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
    };
  }, []);

  const protractorR = Math.max(82, Math.min(132, Math.floor((box.w - 44) / 2)));

  const defaultProtractor: ProtractorState = {
    cx: Math.round(box.w / 2),
    cy: Math.round(
      clamp(box.h * 0.56, protractorR + 58, Math.max(protractorR + 58, box.h - 90))
    ),
    angle: 0,
  };

  const protractor: ProtractorState = customProtractor
    ? {
        cx: clamp(customProtractor.cx, 40, Math.max(40, box.w - 40)),
        cy: clamp(customProtractor.cy, 60, Math.max(60, box.h - 40)),
        angle: customProtractor.angle,
      }
    : defaultProtractor;

  const dragRef = useRef<{
    kind: 'ruler-move' | 'ruler-rotate' | 'protractor-move' | 'protractor-rotate';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origAngle: number;
    startPointerAngle: number;
  } | null>(null);

  function getPointerAngleFromPivot(
    clientX: number,
    clientY: number,
    pivotX: number,
    pivotY: number
  ): number {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    return (Math.atan2(py - pivotY, px - pivotX) * 180) / Math.PI;
  }

  function handlePointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;

    if (d.kind === 'ruler-move') {
      onRulerChange({
        ...ruler,
        x: clamp(d.origX + dx, -ruler.length * 0.5, box.w - 40),
        y: clamp(d.origY + dy, 48, box.h - 60),
      });
    } else if (d.kind === 'ruler-rotate') {
      const currAngle = getPointerAngleFromPivot(e.clientX, e.clientY, ruler.x, ruler.y);
      onRulerChange({
        ...ruler,
        angle: snapAngle(d.origAngle + (currAngle - d.startPointerAngle)),
      });
    } else if (d.kind === 'protractor-move') {
      setCustomProtractor({
        cx: clamp(d.origX + dx, 40, Math.max(40, box.w - 40)),
        cy: clamp(d.origY + dy, 60, Math.max(60, box.h - 40)),
        angle: d.origAngle,
      });
    } else if (d.kind === 'protractor-rotate') {
      const currAngle = getPointerAngleFromPivot(
        e.clientX,
        e.clientY,
        d.origX,
        d.origY
      );
      setCustomProtractor({
        cx: d.origX,
        cy: d.origY,
        angle: snapAngle(d.origAngle + (currAngle - d.startPointerAngle)),
      });
    }
  }

  function endDrag(e: React.PointerEvent) {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
  }

  const cmPx = GRID_STEP * zoom;
  const tickCount = Math.floor((ruler.length / cmPx) * 2);

  return (
    <div
      ref={overlayRef}
      className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {/* 1. ЛИНЕЙКА */}
      {showRuler && (
        <div
          style={{
            left: ruler.x,
            top: ruler.y,
            width: ruler.length,
            height: RULER_HEIGHT,
            transform: `rotate(${ruler.angle}deg)`,
            transformOrigin: '0 0',
            backgroundColor: 'rgba(254, 243, 199, 0.92)',
            borderColor: '#D97706',
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = {
              kind: 'ruler-move',
              startX: e.clientX,
              startY: e.clientY,
              origX: ruler.x,
              origY: ruler.y,
              origAngle: ruler.angle,
              startPointerAngle: 0,
            };
          }}
          className="absolute pointer-events-auto cursor-move rounded-b-xl border-2 backdrop-blur-xs shadow-lg touch-none"
        >
          <svg
            width={ruler.length}
            height={RULER_HEIGHT}
            className="block pointer-events-none"
          >
            <line
              x1={0}
              y1={1.5}
              x2={ruler.length}
              y2={1.5}
              stroke="#EA580C"
              strokeWidth={3}
            />
            {Array.from({ length: tickCount + 1 }, (_, i) => {
              const x = (i * cmPx) / 2;
              const isMajor = i % 2 === 0;
              return (
                <g key={i}>
                  <line
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={isMajor ? 15 : 8}
                    stroke="#78350F"
                    strokeWidth={isMajor ? 1.5 : 0.9}
                  />
                  {isMajor && i > 0 && x < ruler.length - 16 && (
                    <text
                      x={x}
                      y={27}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={800}
                      fill="#78350F"
                    >
                      {i / 2}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          <div
            style={{ color: '#78350F' }}
            className="absolute bottom-1 left-2.5 flex items-center gap-1.5 text-[10px] font-extrabold pointer-events-none"
          >
            <span>{ruler.angle}°</span>
          </div>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onCloseRuler();
            }}
            title="Убрать линейку"
            style={{ backgroundColor: '#FDE68A', color: '#78350F' }}
            className="absolute bottom-1 right-7 w-5 h-5 rounded-md hover:opacity-80 text-[10px] font-extrabold flex items-center justify-center"
          >
            ✕
          </button>

          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                kind: 'ruler-rotate',
                startX: e.clientX,
                startY: e.clientY,
                origX: ruler.x,
                origY: ruler.y,
                origAngle: ruler.angle,
                startPointerAngle: getPointerAngleFromPivot(
                  e.clientX,
                  e.clientY,
                  ruler.x,
                  ruler.y
                ),
              };
            }}
            title="Повернуть линейку"
            style={{ backgroundColor: '#D97706', color: '#FFFFFF' }}
            className="absolute -right-3.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full shadow-md border-2 border-white flex items-center justify-center text-xs font-extrabold cursor-grab active:cursor-grabbing"
          >
            ↻
          </div>
        </div>
      )}

      {/* 2. ТРАНСПОРТИР */}
      {showProtractor && (
        <div
          style={{
            left: protractor.cx - protractorR,
            top: protractor.cy - protractorR,
            width: protractorR * 2,
            height: protractorR + 24,
            transform: `rotate(${protractor.angle}deg)`,
            transformOrigin: `${protractorR}px ${protractorR}px`,
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = {
              kind: 'protractor-move',
              startX: e.clientX,
              startY: e.clientY,
              origX: protractor.cx,
              origY: protractor.cy,
              origAngle: protractor.angle,
              startPointerAngle: 0,
            };
          }}
          className="absolute pointer-events-auto cursor-move touch-none"
        >
          <svg
            width={protractorR * 2}
            height={protractorR + 24}
            viewBox={`0 0 ${protractorR * 2} ${protractorR + 24}`}
            className="drop-shadow-lg"
          >
            <path
              d={`M 4 ${protractorR} A ${protractorR - 4} ${protractorR - 4} 0 0 1 ${protractorR * 2 - 4} ${protractorR} L ${protractorR * 2 - 4} ${protractorR + 14} L 4 ${protractorR + 14} Z`}
              fill="rgba(224, 242, 254, 0.86)"
              stroke="#0284C7"
              strokeWidth={2}
            />
            <circle cx={protractorR} cy={protractorR} r={4} fill="#0284C7" />
            <line
              x1={8}
              y1={protractorR}
              x2={protractorR * 2 - 8}
              y2={protractorR}
              stroke="#0284C7"
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />

            {Array.from({ length: 37 }, (_, i) => i * 5).map((deg) => {
              const rad = (-deg * Math.PI) / 180;
              const isMajor = deg % 10 === 0;
              const outer = protractorR - 5;
              const inner = isMajor ? outer - 12 : outer - 7;
              return (
                <g key={deg}>
                  <line
                    x1={protractorR + inner * Math.cos(rad)}
                    y1={protractorR + inner * Math.sin(rad)}
                    x2={protractorR + outer * Math.cos(rad)}
                    y2={protractorR + outer * Math.sin(rad)}
                    stroke="#0369A1"
                    strokeWidth={isMajor ? 1.4 : 0.85}
                  />
                  {deg % 30 === 0 && (
                    <text
                      x={protractorR + (outer - 22) * Math.cos(rad)}
                      y={protractorR + (outer - 22) * Math.sin(rad) + 3.5}
                      textAnchor="middle"
                      fontSize={protractorR < 105 ? 8.5 : 10}
                      fontWeight={800}
                      fill="#0C4A6E"
                    >
                      {deg}°
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setCustomProtractor(null);
              onCloseProtractor();
            }}
            title="Убрать транспортир"
            style={{ backgroundColor: '#0284C7', color: '#FFFFFF' }}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md text-[10px] font-extrabold"
          >
            ✕
          </button>

          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                kind: 'protractor-rotate',
                startX: e.clientX,
                startY: e.clientY,
                origX: protractor.cx,
                origY: protractor.cy,
                origAngle: protractor.angle,
                startPointerAngle: getPointerAngleFromPivot(
                  e.clientX,
                  e.clientY,
                  protractor.cx,
                  protractor.cy
                ),
              };
            }}
            title="Повернуть транспортир"
            style={{ backgroundColor: '#0284C7', color: '#FFFFFF' }}
            className="absolute -right-2.5 bottom-3 w-7 h-7 rounded-full shadow-md border-2 border-white flex items-center justify-center text-xs font-extrabold cursor-grab active:cursor-grabbing"
          >
            ↻
          </div>
        </div>
      )}
    </div>
  );
}