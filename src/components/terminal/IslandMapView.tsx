import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MapPin,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Move,
  PlusCircle,
  Trash2,
  Package,
  AlertTriangle,
  Biohazard,
  Radio,
  X,
  Atom,
} from 'lucide-react';
import {
  ISLAND_MAP_IMAGE,
  IslandPointOfInterest,
} from '../../config/islandFactionsData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  adminCreateMapMarker,
  adminDeleteMapMarker,
  DynamicMapMarker,
  fetchMapMarkers,
  MapMarkerType,
} from '../../services/playerAuthService';

interface IslandMapViewProps {
  subtitle?: string;
}

const MIN_SCALE = 1;
const MAX_SCALE = 6;
const ZOOM_STEP = 0.5;

const MARKER_META: Record<
  MapMarkerType,
  { label: string; badgeCls: string; pinCls: string }
> = {
  supply: {
    label: 'Груз / Снабжение',
    badgeCls: 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200',
    pinCls: 'border-emerald-300 bg-emerald-600 text-white shadow-[0_0_12px_rgba(16,185,129,0.85)]',
  },
  danger: {
    label: 'Угроза / Опасность',
    badgeCls: 'border-red-500/60 bg-red-500/20 text-red-200',
    pinCls: 'border-red-300 bg-red-600 text-white shadow-[0_0_12px_rgba(239,68,68,0.85)]',
  },
  quarantine: {
    label: 'Карантин / Блокпост',
    badgeCls: 'border-amber-500/60 bg-amber-500/20 text-amber-200',
    pinCls: 'border-amber-200 bg-amber-500 text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.85)]',
  },
  radio: {
    label: 'Радиосигнал / Маяк',
    badgeCls: 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200',
    pinCls: 'border-cyan-200 bg-cyan-500 text-slate-950 shadow-[0_0_12px_rgba(6,182,212,0.85)]',
  },
};

export function IslandMapView({
  subtitle = 'КАРТА // ОЛЕНИЙ ОСТРОВ (DEER ISLE)',
}: IslandMapViewProps) {
  const { profile, effectiveIsAdmin, loreBundle } = usePlayerAuth();
  const ISLAND_POINTS = loreBundle.islandPoints;
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Dynamic RP markers
  const [markers, setMarkers] = useState<DynamicMapMarker[]>([]);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [showPoiLayer, setShowPoiLayer] = useState(true);
  const [selectedPoiId, setSelectedPoiId] = useState<string | null>(null);
  const [placingMode, setPlacingMode] = useState(false);
  const [draftCoord, setDraftCoord] = useState<{ x: number; y: number } | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftType, setDraftType] = useState<MapMarkerType>('supply');
  const [markerError, setMarkerError] = useState('');
  const [savingMarker, setSavingMarker] = useState(false);
  const [hoverCoord, setHoverCoord] = useState<{
    x: number;
    y: number;
    sector: string;
  } | null>(null);

  const scaleRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mapBoxRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const loadMarkers = useCallback(async () => {
    const res = await fetchMapMarkers();
    setMarkers(res.markers);
  }, []);

  useEffect(() => {
    void loadMarkers();
  }, [loadMarkers]);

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
    if (placingMode) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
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
    if (placingMode) return;
    if (scale >= 3.5) {
      resetView();
    } else {
      applyZoom(Math.min(MAX_SCALE, scale + 1.25), e.clientX, e.clientY);
    }
  };

  const handleMapClickForMarker = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placingMode || !effectiveIsAdmin || !mapBoxRef.current) return;
    const rect = mapBoxRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) return;
    setDraftCoord({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    setMarkerError('');
  };

  const handleMapMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!mapBoxRef.current) return;
    const rect = mapBoxRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) {
      setHoverCoord(null);
      return;
    }
    const colIdx = Math.min(9, Math.max(0, Math.floor(x / 10)));
    const rowIdx = Math.min(9, Math.max(0, Math.floor(y / 10))) + 1;
    const letter = String.fromCharCode(65 + colIdx);
    setHoverCoord({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      sector: `${letter}-${rowIdx}`,
    });
  };

  const handleCreateMarker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftCoord || !draftTitle.trim()) return;
    setSavingMarker(true);
    setMarkerError('');
    const res = await adminCreateMapMarker({
      x: draftCoord.x,
      y: draftCoord.y,
      title: draftTitle,
      note: draftNote,
      markerType: draftType,
      createdBy: profile?.username ?? 'Админ',
    });
    setSavingMarker(false);
    if (res.error) {
      setMarkerError(
        `Ошибка сохранения метки (проверьте migration_v5_rp_suite.sql): ${res.error}`
      );
      return;
    }
    setDraftCoord(null);
    setDraftTitle('');
    setDraftNote('');
    setPlacingMode(false);
    void loadMarkers();
  };

  const handleDeleteMarker = async (id: string) => {
    const res = await adminDeleteMapMarker(id);
    if (res.error) {
      setMarkerError(res.error);
      return;
    }
    setMarkers((prev) => prev.filter((m) => m.id !== id));
    if (selectedMarkerId === id) setSelectedMarkerId(null);
  };

  const renderMarkerIcon = (type: MapMarkerType) => {
    switch (type) {
      case 'supply':
        return <Package className="h-3 w-3" />;
      case 'danger':
        return <AlertTriangle className="h-3 w-3" />;
      case 'quarantine':
        return <Biohazard className="h-3 w-3" />;
      case 'radio':
        return <Radio className="h-3 w-3" />;
    }
  };

  const selectedMarker =
    markers.find((m) => m.id === selectedMarkerId) ?? null;
  const selectedPoiOnMap: IslandPointOfInterest | null =
    ISLAND_POINTS.find((p) => p.id === selectedPoiId) ?? null;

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
          {markers.length > 0 && (
            <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-200">
              Меток: {markers.length}
            </span>
          )}
        </div>

        {/* Zoom + Admin Marker Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setShowPoiLayer((v) => !v);
              if (showPoiLayer) setSelectedPoiId(null);
            }}
            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded border px-2 font-mono-tech text-[10px] font-bold uppercase sm:h-7 ${
              showPoiLayer
                ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-[#0b1117] text-slate-400 hover:text-slate-200'
            }`}
            title="Показать или скрыть ключевые объекты S.T.A.G. и квантовые точки на карте"
          >
            <Atom className="h-3 w-3" />
            <span>Объекты ({ISLAND_POINTS.length})</span>
          </button>

          {effectiveIsAdmin && (
            <button
              type="button"
              onClick={() => {
                setPlacingMode((v) => !v);
                setDraftCoord(null);
              }}
              className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded border px-2.5 font-mono-tech text-[10px] font-bold uppercase sm:h-7 ${
                placingMode
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>{placingMode ? 'Кликните на карту' : 'Метка на карту'}</span>
            </button>
          )}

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
          placingMode
            ? 'cursor-crosshair'
            : scale > 1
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
          <div
            ref={mapBoxRef}
            onClick={handleMapClickForMarker}
            onMouseMove={handleMapMouseMove}
            onMouseLeave={() => setHoverCoord(null)}
            className="relative aspect-[1031/1029] h-full max-h-full w-auto max-w-full"
          >
            <img
              src={resolveSrc(ISLAND_MAP_IMAGE)}
              alt="Карта Оленьего острова (Deer Isle)"
              draggable={false}
              className="h-full w-full object-contain"
            />

            {/* Key S.T.A.G. / Quantum POI Layer */}
            {showPoiLayer &&
              ISLAND_POINTS.map((poi) => {
                const isQuantum = [
                  'poi-barringer-crater',
                  'poi-frozen-crypt',
                  'poi-kmuc-katahdin',
                  'poi-ancient-temple',
                  'poi-invictus-storm',
                ].includes(poi.id);
                const isSel = selectedPoiId === poi.id;
                return (
                  <button
                    key={poi.id}
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedMarkerId(null);
                      setSelectedPoiId(isSel ? null : poi.id);
                    }}
                    style={{
                      left: `${poi.xPct}%`,
                      top: `${poi.yPct}%`,
                      transform: `translate(-50%, -50%) scale(${1 / Math.sqrt(scale)})`,
                    }}
                    title={`${poi.code} — ${poi.name}`}
                    className={`absolute z-10 flex cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tech text-[9px] font-bold uppercase shadow-md transition-transform hover:scale-110 ${
                      isQuantum
                        ? 'border-cyan-300 bg-cyan-950/90 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.65)]'
                        : 'border-emerald-300 bg-emerald-950/90 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.65)]'
                    } ${isSel ? 'ring-2 ring-white' : ''}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isQuantum ? 'bg-cyan-300' : 'bg-emerald-300'
                      }`}
                    />
                    <span>{poi.code}</span>
                  </button>
                );
              })}

            {/* Dynamic Markers Overlay */}
            {markers.map((m) => {
              const meta = MARKER_META[m.markerType];
              const isSelected = selectedMarkerId === m.id;
              const isPulse = m.markerType === 'danger' || m.markerType === 'radio';
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setSelectedMarkerId(isSelected ? null : m.id);
                  }}
                  style={{
                    left: `${m.x}%`,
                    top: `${m.y}%`,
                    transform: `translate(-50%, -50%) scale(${1 / Math.sqrt(scale)})`,
                  }}
                  title={m.title}
                  className={`absolute z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-2 transition-transform hover:scale-125 ${meta.pinCls} ${
                    isSelected ? 'ring-2 ring-white' : ''
                  }`}
                >
                  {isPulse && (
                    <span
                      className={`pointer-events-none absolute -inset-2 animate-ping rounded-full opacity-45 ${
                        m.markerType === 'danger' ? 'bg-red-500' : 'bg-sky-400'
                      }`}
                    />
                  )}
                  <span className="relative z-10">{renderMarkerIcon(m.markerType)}</span>
                </button>
              );
            })}

            {draftCoord && (
              <div
                style={{
                  left: `${draftCoord.x}%`,
                  top: `${draftCoord.y}%`,
                  transform: `translate(-50%, -50%) scale(${1 / Math.sqrt(scale)})`,
                }}
                className="pointer-events-none absolute z-20 flex h-6 w-6 animate-ping items-center justify-center rounded-full border-2 border-white bg-amber-400"
              />
            )}
          </div>
        </div>

        {/* Bottom Interactive Hint */}
        <div className="pointer-events-none absolute right-2 bottom-2 left-2 flex flex-wrap items-center justify-between gap-2 sm:right-2.5 sm:bottom-2.5 sm:left-2.5">
          <div className="font-mono-tech inline-flex items-center gap-1.5 rounded border border-slate-700/80 bg-black/80 px-2 py-1 text-[9px] text-slate-300 backdrop-blur-sm sm:px-2.5 sm:text-[10px]">
            <Move className="h-3 w-3 shrink-0 text-emerald-400" />
            <span className="hidden sm:inline">
              {placingMode
                ? 'РЕЖИМ МЕТКИ: кликните в нужную точку карты'
                : 'Колёсико или «+ / −» для приближения • Клик по цветным меткам — детали'}
            </span>
            <span className="sm:hidden">
              {placingMode ? 'Тапните на точку карты' : 'Щипок / «+ / −» • Тап по метке'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {hoverCoord && (
              <div className="font-mono-tech hidden items-center gap-1.5 rounded border border-emerald-500/40 bg-black/85 px-2.5 py-1 text-[10px] text-emerald-300 backdrop-blur-sm sm:inline-flex">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                <span>
                  X:{hoverCoord.x.toFixed(1)}% · Y:{hoverCoord.y.toFixed(1)}% // СЕКТОР {hoverCoord.sector}
                </span>
              </div>
            )}
            {scale > 1 && (
              <div className="font-mono-tech rounded border border-emerald-500/40 bg-black/85 px-2 py-1 text-[10px] text-emerald-300 backdrop-blur-sm">
                x{scale.toFixed(2)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Marker Details or Admin Draft Form */}
      {markerError && (
        <div className="border-t border-red-500/40 bg-red-950/30 px-3.5 py-2 font-mono-tech text-xs text-red-200">
          {markerError}
        </div>
      )}

      {draftCoord && effectiveIsAdmin && (
        <form
          onSubmit={handleCreateMarker}
          className="space-y-2.5 border-t border-amber-500/40 bg-[#0b1016] p-3.5"
        >
          <div className="flex items-center justify-between font-mono-tech text-xs font-bold text-amber-300 uppercase">
            <span>
              Новая метка на карте (X: {draftCoord.x}% · Y: {draftCoord.y}%)
            </span>
            <button
              type="button"
              onClick={() => setDraftCoord(null)}
              className="cursor-pointer text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Название метки..."
              required
              className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
            />
            <select
              value={draftType}
              onChange={(e) => setDraftType(e.target.value as MapMarkerType)}
              className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-amber-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="supply">Груз / Снабжение</option>
              <option value="danger">Угроза / Опасность</option>
              <option value="quarantine">Карантин / Блокпост</option>
              <option value="radio">Радиосигнал / Маяк</option>
            </select>
            <input
              type="text"
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="Описание (необязательно)..."
              className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingMarker || !draftTitle.trim()}
            className="cursor-pointer rounded bg-amber-500 px-4 py-1.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400 disabled:opacity-50"
          >
            {savingMarker ? 'Сохранение...' : 'Поставить метку на карту'}
          </button>
        </form>
      )}

      {selectedMarker && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-t border-slate-800 bg-[#0a1017] p-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                  MARKER_META[selectedMarker.markerType].badgeCls
                }`}
              >
                {MARKER_META[selectedMarker.markerType].label}
              </span>
              <span className="font-display text-base font-bold text-white uppercase">
                {selectedMarker.title}
              </span>
            </div>
            {selectedMarker.note && (
              <p className="mt-1 text-xs text-slate-300">{selectedMarker.note}</p>
            )}
            <div className="mt-1 font-mono-tech text-[10px] text-slate-500">
              Координаты: X {selectedMarker.x}% / Y {selectedMarker.y}% ·{' '}
              {new Date(selectedMarker.createdAt).toLocaleString('ru-RU')}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {effectiveIsAdmin && (
              <button
                type="button"
                onClick={() => void handleDeleteMarker(selectedMarker.id)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-500/50 bg-red-500/15 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-red-200 uppercase hover:bg-red-500/30"
              >
                <Trash2 className="h-3 w-3" />
                <span>Удалить</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedMarkerId(null)}
              className="cursor-pointer rounded border border-slate-700 bg-black/40 p-1 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {selectedPoiOnMap && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-t border-cyan-500/35 bg-[#070d14] p-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-cyan-500/50 bg-cyan-500/15 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-cyan-200 uppercase">
                {selectedPoiOnMap.code}
              </span>
              <span className="font-mono-tech text-[10px] text-slate-400 uppercase">
                {selectedPoiOnMap.gridCoord}
              </span>
            </div>
            <div className="font-display mt-1 text-base font-bold text-white uppercase">
              {selectedPoiOnMap.name}
            </div>
            <p className="mt-1 text-xs text-slate-300">{selectedPoiOnMap.shortDesc}</p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPoiId(null)}
            className="cursor-pointer rounded border border-slate-700 bg-black/40 p-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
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
