import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MapPin,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Move,
} from 'lucide-react';
import { ISLAND_MAP_IMAGE } from '../../config/islandFactionsData';

interface IslandMapViewProps {
  subtitle?: string;
}

const MIN_SCALE = 1;
const MAX_SCALE = 6;
const ZOOM_STEP = 0.5;

export function IslandMapView({
  subtitle = 'КАРТА // ОЛЕНИЙ ОСТРОВ (DEER ISLE)',
}: IslandMapViewProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const scaleRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const clampOffset = useCallback(
    (x: number, y: number, targetScale: number) => {
      const el = viewportRef.current;
      if (!el || targetScale <= 1) {
        return { x: 0, y: 0 };
      }
      const rect = el.getBoundingClientRect();
      const maxX = (rect.width * (targetScale - 1)) / 2;
      const maxY = (rect.height * (targetScale - 1)) / 2;
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    []
  );

  const applyZoom = useCallback(
    (nextScaleRaw: number, focalClientX?: number, focalClientY?: number) => {
      const prevScale = scaleRef.current;
      const prevOffset = offsetRef.current;
      const nextScale = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, Math.round(nextScaleRaw * 100) / 100)
      );

      let nextOffset = { x: 0, y: 0 };
      if (nextScale > 1) {
        const el = viewportRef.current;
        if (!el || focalClientX === undefined || focalClientY === undefined) {
          nextOffset = clampOffset(
            (prevOffset.x * nextScale) / prevScale,
            (prevOffset.y * nextScale) / prevScale,
            nextScale
          );
        } else {
          const rect = el.getBoundingClientRect();
          const cx = focalClientX - (rect.left + rect.width / 2);
          const cy = focalClientY - (rect.top + rect.height / 2);

          const ratio = nextScale / prevScale;
          const newX = cx - (cx - prevOffset.x) * ratio;
          const newY = cy - (cy - prevOffset.y) * ratio;
          nextOffset = clampOffset(newX, newY, nextScale);
        }
      }

      scaleRef.current = nextScale;
      offsetRef.current = nextOffset;
      setScale(nextScale);
      setOffset(nextOffset);
    },
    [clampOffset]
  );

  const resetView = useCallback(() => {
    scaleRef.current = 1;
    offsetRef.current = { x: 0, y: 0 };
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
      applyZoom(scaleRef.current * factor, e.clientX, e.clientY);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [applyZoom, isFullscreen]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      // Начало щипка двумя пальцами
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist, scale: scaleRef.current };
      dragStartRef.current = null;
      setIsDragging(true);
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (activePointersRef.current.size === 1 && scaleRef.current > 1) {
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setIsDragging(true);
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        origX: offsetRef.current.x,
        origY: offsetRef.current.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchStartRef.current.dist > 10) {
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const targetScale =
          pinchStartRef.current.scale * (dist / pinchStartRef.current.dist);
        applyZoom(targetScale, midX, midY);
      }
      return;
    }

    if (
      activePointersRef.current.size === 1 &&
      isDragging &&
      dragStartRef.current &&
      scaleRef.current > 1
    ) {
      const dx = e.clientX - dragStartRef.current.clientX;
      const dy = e.clientY - dragStartRef.current.clientY;
      const clamped = clampOffset(
        dragStartRef.current.origX + dx,
        dragStartRef.current.origY + dy,
        scaleRef.current
      );
      offsetRef.current = clamped;
      setOffset(clamped);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      setIsDragging(false);
      dragStartRef.current = null;
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (scale >= 3.5) {
      resetView();
    } else {
      applyZoom(Math.min(MAX_SCALE, scale + 1.25), e.clientX, e.clientY);
    }
  };

  const renderMapFrame = (fullscreenMode: boolean) => (
    <div
      className={
        fullscreenMode
          ? 'flex h-full w-full flex-col overflow-hidden rounded-md border border-slate-700 bg-[#05080b] shadow-2xl'
          : 'overflow-hidden rounded-md border border-slate-800 bg-[#070b0f]'
      }
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-black/60 px-3 py-2.5 sm:px-3.5">
        <div className="font-mono-tech flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 sm:text-xs">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="truncate">{subtitle}</span>
        </div>

        {/* Zoom Controls (Touch-friendly) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyZoom(scale - ZOOM_STEP)}
            disabled={scale <= MIN_SCALE}
            title="Отдалить"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-slate-700 bg-[#0b1117] text-slate-200 transition-colors hover:border-emerald-500/60 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40 sm:h-7 sm:w-7"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>

          <span className="font-mono-tech min-w-[50px] rounded border border-slate-800 bg-black/60 px-1.5 py-1 text-center text-[11px] font-bold text-emerald-300">
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            onClick={() => applyZoom(scale + ZOOM_STEP)}
            disabled={scale >= MAX_SCALE}
            title="Приблизить"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-slate-700 bg-[#0b1117] text-slate-200 transition-colors hover:border-emerald-500/60 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40 sm:h-7 sm:w-7"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={resetView}
            disabled={scale === 1 && offset.x === 0 && offset.y === 0}
            title="Сбросить масштаб (100%)"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-slate-700 bg-[#0b1117] px-2 font-mono-tech text-[10px] text-slate-300 transition-colors hover:border-emerald-500/60 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40 sm:h-7"
          >
            <RotateCcw className="h-3 w-3" />
            <span>1:1</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetView();
              setIsFullscreen((v) => !v);
            }}
            title={fullscreenMode ? 'Свернуть карту' : 'Развернуть карту на весь экран'}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 font-mono-tech text-[10px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 sm:h-7"
          >
            {fullscreenMode ? (
              <>
                <Minimize2 className="h-3 w-3" />
                <span>Свернуть</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3 w-3" />
                <span className="hidden sm:inline">На весь экран</span>
                <span className="sm:hidden">Экран</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Zoomable / Pannable Map Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        className={`relative w-full overflow-hidden bg-[#5c789c]/15 select-none ${
          fullscreenMode ? 'flex-1 touch-none' : 'aspect-square max-h-[620px]'
        } ${
          scale > 1
            ? `touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`
            : fullscreenMode
              ? 'cursor-zoom-in'
              : 'touch-pan-y cursor-zoom-in'
        }`}
      >
        <div
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transformOrigin: 'center center',
            transition: isDragging ? 'none' : 'transform 120ms ease-out',
          }}
          className="flex h-full w-full items-center justify-center"
        >
          <img
            src={resolveSrc(ISLAND_MAP_IMAGE)}
            alt="Карта Оленьего острова (Deer Isle)"
            draggable={false}
            className="h-full w-full object-contain"
          />
        </div>

        {/* Bottom Interactive Hint */}
        <div className="pointer-events-none absolute right-2 bottom-2 left-2 flex flex-wrap items-center justify-between gap-2 sm:right-2.5 sm:bottom-2.5 sm:left-2.5">
          <div className="font-mono-tech inline-flex items-center gap-1.5 rounded border border-slate-700/80 bg-black/80 px-2 py-1 text-[9px] text-slate-300 backdrop-blur-sm sm:px-2.5 sm:text-[10px]">
            <Move className="h-3 w-3 shrink-0 text-emerald-400" />
            <span className="hidden sm:inline">
              Колёсико или «+ / −» для приближения • Двойной клик • Зажмите ЛКМ для сдвига
            </span>
            <span className="sm:hidden">
              Щипок двумя пальцами или «+ / −» • Двойной тап
            </span>
          </div>
          {scale > 1 && (
            <div className="font-mono-tech rounded border border-emerald-500/40 bg-black/85 px-2 py-1 text-[10px] text-emerald-300 backdrop-blur-sm">
              x{scale.toFixed(2)}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <>
        <div className="rounded-md border border-slate-800 bg-[#070b0f] p-8 text-center font-mono-tech text-xs text-slate-400">
          Карта открыта в полноэкранном режиме (нажмите Esc или «Свернуть» для возврата).
        </div>
        <div className="fixed inset-0 z-50 bg-black/95 p-2 backdrop-blur-sm sm:p-6">
          {renderMapFrame(true)}
        </div>
      </>
    );
  }

  return renderMapFrame(false);
}
