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
  Ruler,
  Compass,
  Radar,
  Undo2,
  Clock,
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
import {
  adminCreateMapZone,
  adminDeleteMapZone,
  DynamicMapZone,
  fetchMapZones,
  MapZoneType,
} from '../../services/tacticalPdaService';

interface IslandMapViewProps {
  subtitle?: string;
}

const MIN_SCALE = 1;
const MAX_SCALE = 6;
const ZOOM_STEP = 0.5;
// Deer Isle DayZ map ~16.384 km x 16.384 km (1% = 163.84 m)
const DEER_ISLE_METERS_PER_PCT = 163.84;

const ZONE_META: Record<
  MapZoneType,
  {
    label: string;
    fillCls: string;
    strokeCls: string;
    badgeCls: string;
  }
> = {
  anomaly: {
    label: 'Квантовая аномалия / Туман',
    fillCls: 'fill-fuchsia-500/18',
    strokeCls: 'stroke-fuchsia-400',
    badgeCls: 'border-fuchsia-500/60 bg-fuchsia-500/20 text-fuchsia-200',
  },
  raid: {
    label: 'Опасный рейд / Патруль',
    fillCls: 'fill-red-500/20',
    strokeCls: 'stroke-red-400',
    badgeCls: 'border-red-500/60 bg-red-500/20 text-red-200',
  },
  bio: {
    label: 'Зона биозаражения',
    fillCls: 'fill-amber-500/20',
    strokeCls: 'stroke-amber-400',
    badgeCls: 'border-amber-500/60 bg-amber-500/20 text-amber-200',
  },
  safe: {
    label: 'Безопасный периметр',
    fillCls: 'fill-emerald-500/18',
    strokeCls: 'stroke-emerald-400',
    badgeCls: 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200',
  },
};

function calcAzimuthDeg(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y1 - y2; // Y grows downwards, North is up
  const rad = Math.atan2(dx, dy);
  const deg = (rad * 180) / Math.PI;
  return Math.round((deg + 360) % 360);
}

function getCompassLabel(deg: number): string {
  const dirs = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
  return dirs[Math.round(deg / 45) % 8] ?? 'С';
}

function calcDistanceMeters(x1: number, y1: number, x2: number, y2: number): number {
  const distPct = Math.hypot(x2 - x1, y2 - y1);
  return Math.round(distPct * DEER_ISLE_METERS_PER_PCT);
}

function formatMeters(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} км` : `${m} м`;
}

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

  // Dynamic threat / anomaly zones
  const [zones, setZones] = useState<DynamicMapZone[]>([]);
  const [showZonesLayer, setShowZonesLayer] = useState(true);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [placingZoneMode, setPlacingZoneMode] = useState(false);
  const [draftZoneCoord, setDraftZoneCoord] = useState<{ x: number; y: number } | null>(null);
  const [draftZoneTitle, setDraftZoneTitle] = useState('');
  const [draftZoneNote, setDraftZoneNote] = useState('');
  const [draftZoneType, setDraftZoneType] = useState<MapZoneType>('anomaly');
  const [draftZoneRadius, setDraftZoneRadius] = useState<number>(8);
  const [draftZoneHours, setDraftZoneHours] = useState<number>(6);
  const [savingZone, setSavingZone] = useState(false);

  // Tactical route ruler + compass azimuth
  const [rulerMode, setRulerMode] = useState(false);
  const [rulerPoints, setRulerPoints] = useState<
    Array<{ x: number; y: number; sector: string }>
  >([]);
  const pointerMovedRef = useRef(false);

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
    const [mRes, zRes] = await Promise.all([fetchMapMarkers(), fetchMapZones()]);
    setMarkers(mRes.markers);
    setZones(zRes.zones);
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
    pointerMovedRef.current = false;
    if (placingMode || placingZoneMode) return;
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
      if (Math.hypot(dx, dy) > 5) {
        pointerMovedRef.current = true;
      }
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
    if (placingMode || placingZoneMode || rulerMode) return;
    if (scale >= 3.5) {
      resetView();
    } else {
      applyZoom(Math.min(MAX_SCALE, scale + 1.25), e.clientX, e.clientY);
    }
  };

  const getMapCoordsFromEvent = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!mapBoxRef.current) return null;
    const rect = mapBoxRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) return null;
    const colIdx = Math.min(9, Math.max(0, Math.floor(x / 10)));
    const rowIdx = Math.min(9, Math.max(0, Math.floor(y / 10))) + 1;
    const letter = String.fromCharCode(65 + colIdx);
    return {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      sector: `${letter}-${rowIdx}`,
    };
  };

  const handleMapClickForMarker = (e: React.MouseEvent<HTMLDivElement>) => {
    if (pointerMovedRef.current) return;
    const coords = getMapCoordsFromEvent(e);
    if (!coords) return;

    if (placingZoneMode && effectiveIsAdmin) {
      setDraftZoneCoord({ x: coords.x, y: coords.y });
      setMarkerError('');
      return;
    }

    if (placingMode && effectiveIsAdmin) {
      setDraftCoord({ x: coords.x, y: coords.y });
      setMarkerError('');
      return;
    }

    if (rulerMode) {
      setRulerPoints((prev) => [...prev, coords]);
    }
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

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftZoneCoord || !draftZoneTitle.trim()) return;
    setSavingZone(true);
    setMarkerError('');
    const res = await adminCreateMapZone({
      x: draftZoneCoord.x,
      y: draftZoneCoord.y,
      radiusPct: draftZoneRadius,
      zoneType: draftZoneType,
      title: draftZoneTitle.trim(),
      note: draftZoneNote.trim(),
      hoursValid: draftZoneHours,
      createdBy: profile?.username ?? 'Штаб',
    });
    setSavingZone(false);
    if (res.error) {
      setMarkerError(`Ошибка создания зоны (проверьте migration_v19_tactical_pda.sql): ${res.error}`);
      return;
    }
    setDraftZoneCoord(null);
    setDraftZoneTitle('');
    setDraftZoneNote('');
    setPlacingZoneMode(false);
    void loadMarkers();
  };

  const handleDeleteZone = async (id: string) => {
    const res = await adminDeleteMapZone(id);
    if (res.error) {
      setMarkerError(res.error);
      return;
    }
    setZones((prev) => prev.filter((z) => z.id !== id));
    if (selectedZoneId === id) setSelectedZoneId(null);
  };

  const rulerSegments = rulerPoints.slice(1).map((pt, idx) => {
    const prev = rulerPoints[idx];
    const distMeters = calcDistanceMeters(prev.x, prev.y, pt.x, pt.y);
    const azimuth = calcAzimuthDeg(prev.x, prev.y, pt.x, pt.y);
    return {
      from: prev,
      to: pt,
      distMeters,
      azimuth,
      compass: getCompassLabel(azimuth),
      midX: (prev.x + pt.x) / 2,
      midY: (prev.y + pt.y) / 2,
    };
  });
  const totalRulerMeters = rulerSegments.reduce((acc, s) => acc + s.distMeters, 0);
  const selectedZone = zones.find((z) => z.id === selectedZoneId) ?? null;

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

        {/* Zoom + Ruler + Zones + Admin Marker Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setRulerMode((v) => !v);
              setPlacingMode(false);
              setPlacingZoneMode(false);
            }}
            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded border px-2 font-mono-tech text-[10px] font-bold uppercase sm:h-7 ${
              rulerMode
                ? 'border-emerald-300 bg-emerald-500 text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
            }`}
            title="Тактическая линейка маршрута: кликните по точкам на карте, чтобы измерить дистанцию и азимут"
          >
            <Ruler className="h-3 w-3" />
            <span>Линейка{rulerPoints.length > 0 ? ` (${rulerPoints.length})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowZonesLayer((v) => !v);
              if (showZonesLayer) setSelectedZoneId(null);
            }}
            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded border px-2 font-mono-tech text-[10px] font-bold uppercase sm:h-7 ${
              showZonesLayer
                ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-200'
                : 'border-slate-700 bg-[#0b1117] text-slate-400 hover:text-slate-200'
            }`}
            title="Показать или скрыть динамические зоны угроз и тумана"
          >
            <Radar className="h-3 w-3" />
            <span>Зоны ({zones.length})</span>
          </button>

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
            <>
              <button
                type="button"
                onClick={() => {
                  setPlacingMode((v) => !v);
                  setPlacingZoneMode(false);
                  setRulerMode(false);
                  setDraftCoord(null);
                  setDraftZoneCoord(null);
                }}
                className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded border px-2.5 font-mono-tech text-[10px] font-bold uppercase sm:h-7 ${
                  placingMode
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                }`}
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>{placingMode ? 'Клик на карту' : '+ Метка'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlacingZoneMode((v) => !v);
                  setPlacingMode(false);
                  setRulerMode(false);
                  setDraftZoneCoord(null);
                  setDraftCoord(null);
                }}
                className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded border px-2.5 font-mono-tech text-[10px] font-bold uppercase sm:h-7 ${
                  placingZoneMode
                    ? 'border-fuchsia-400 bg-fuchsia-500 text-slate-950'
                    : 'border-fuchsia-500/45 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25'
                }`}
              >
                <Radar className="h-3.5 w-3.5" />
                <span>{placingZoneMode ? 'Клик на центр' : '+ Зона'}</span>
              </button>
            </>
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
          placingMode || placingZoneMode || rulerMode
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

            {/* Dynamic Threat / Anomaly Zones Layer */}
            {showZonesLayer && (zones.length > 0 || draftZoneCoord) && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
              >
                {zones.map((z) => {
                  const meta = ZONE_META[z.zoneType];
                  const isSel = selectedZoneId === z.id;
                  return (
                    <g key={z.id}>
                      <circle
                        cx={z.x}
                        cy={z.y}
                        r={z.radiusPct}
                        className={`${meta.fillCls} ${meta.strokeCls} pointer-events-auto cursor-pointer`}
                        strokeWidth={isSel ? 0.55 : 0.35}
                        strokeDasharray="1.2 0.8"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          if (rulerMode) return;
                          setSelectedMarkerId(null);
                          setSelectedPoiId(null);
                          setSelectedZoneId(isSel ? null : z.id);
                        }}
                      />
                      <circle
                        cx={z.x}
                        cy={z.y}
                        r={0.55}
                        className={meta.strokeCls}
                        fill="white"
                      />
                    </g>
                  );
                })}
                {draftZoneCoord && (
                  <circle
                    cx={draftZoneCoord.x}
                    cy={draftZoneCoord.y}
                    r={draftZoneRadius}
                    className={`${ZONE_META[draftZoneType].fillCls} ${ZONE_META[draftZoneType].strokeCls}`}
                    strokeWidth={0.45}
                    strokeDasharray="1 0.6"
                  />
                )}
              </svg>
            )}

            {/* Tactical Route Ruler SVG + Waypoints */}
            {rulerPoints.length > 0 && (
              <>
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 z-[15] h-full w-full"
                >
                  {rulerSegments.map((seg, idx) => (
                    <line
                      key={idx}
                      x1={seg.from.x}
                      y1={seg.from.y}
                      x2={seg.to.x}
                      y2={seg.to.y}
                      stroke="#34d399"
                      strokeWidth={0.45}
                      strokeDasharray="1.1 0.7"
                    />
                  ))}
                </svg>

                {rulerSegments.map((seg, idx) => (
                  <div
                    key={`seg-lbl-${idx}`}
                    style={{
                      left: `${seg.midX}%`,
                      top: `${seg.midY}%`,
                      transform: `translate(-50%, -50%) scale(${1 / Math.sqrt(scale)})`,
                    }}
                    className="pointer-events-none absolute z-[18] rounded border border-emerald-400/70 bg-black/90 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold whitespace-nowrap text-emerald-200 shadow"
                  >
                    {formatMeters(seg.distMeters)} · {seg.azimuth}° {seg.compass}
                  </div>
                ))}

                {rulerPoints.map((pt, idx) => (
                  <div
                    key={`wp-${idx}`}
                    style={{
                      left: `${pt.x}%`,
                      top: `${pt.y}%`,
                      transform: `translate(-50%, -50%) scale(${1 / Math.sqrt(scale)})`,
                    }}
                    className="pointer-events-none absolute z-[19] flex h-5 w-5 items-center justify-center rounded-full border-2 border-emerald-200 bg-emerald-600 font-mono-tech text-[9px] font-bold text-white shadow"
                  >
                    {idx + 1}
                  </div>
                ))}
              </>
            )}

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
              {placingZoneMode
                ? 'РЕЖИМ ЗОНЫ: кликните по центру угрозы на карте'
                : placingMode
                  ? 'РЕЖИМ МЕТКИ: кликните в нужную точку карты'
                  : rulerMode
                    ? 'РЕЖИМ ЛИНЕЙКИ: кликайте по маршруту для расчёта азимута и дистанции'
                    : 'Колёсико или «+ / −» для приближения • Клик по меткам и зонам — детали'}
            </span>
            <span className="sm:hidden">
              {placingZoneMode
                ? 'Тапните центр зоны'
                : placingMode
                  ? 'Тапните на точку карты'
                  : rulerMode
                    ? 'Тапайте точки маршрута'
                    : 'Щипок / «+ / −» • Тап по метке'}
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

      {/* Tactical Ruler Telemetry Bar */}
      {(rulerMode || rulerPoints.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/35 bg-[#06120e] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-3 font-mono-tech text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300 uppercase">
              <Compass className="h-3.5 w-3.5" />
              Маршрут ({rulerPoints.length} тчк)
            </span>
            <span className="rounded border border-emerald-500/40 bg-black/60 px-2 py-0.5 text-emerald-200">
              Дистанция: <strong>{formatMeters(totalRulerMeters)}</strong>
            </span>
            {rulerSegments.length > 0 && (
              <>
                <span className="text-slate-300">
                  Последний азимут:{' '}
                  <strong className="text-cyan-300">
                    {rulerSegments[rulerSegments.length - 1].azimuth}° (
                    {rulerSegments[rulerSegments.length - 1].compass})
                  </strong>
                </span>
                <span className="text-[11px] text-slate-400">
                  Пешком ~{Math.max(1, Math.round((totalRulerMeters / 4500) * 60))} мин · Бегом ~
                  {Math.max(1, Math.round((totalRulerMeters / 16000) * 60))} мин
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {rulerPoints.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setRulerPoints((prev) => prev.slice(0, -1))}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/50 px-2 py-1 font-mono-tech text-[10px] text-slate-300 hover:text-white"
                >
                  <Undo2 className="h-3 w-3" />
                  <span>Отменить точку</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRulerPoints([])}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-2 py-1 font-mono-tech text-[10px] text-red-200 hover:bg-red-500/20"
                >
                  <X className="h-3 w-3" />
                  <span>Очистить</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Admin Draft Zone Form */}
      {draftZoneCoord && effectiveIsAdmin && (
        <form
          onSubmit={handleCreateZone}
          className="space-y-2.5 border-t border-fuchsia-500/40 bg-[#0d0814] p-3.5"
        >
          <div className="flex items-center justify-between font-mono-tech text-xs font-bold text-fuchsia-300 uppercase">
            <span>
              Новая зона угрозы (X: {draftZoneCoord.x}% · Y: {draftZoneCoord.y}%)
            </span>
            <button
              type="button"
              onClick={() => setDraftZoneCoord(null)}
              className="cursor-pointer text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={draftZoneTitle}
              onChange={(e) => setDraftZoneTitle(e.target.value)}
              placeholder="Название (напр. Квантовый туман)..."
              required
              className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-white focus:border-fuchsia-400 focus:outline-none"
            />
            <select
              value={draftZoneType}
              onChange={(e) => setDraftZoneType(e.target.value as MapZoneType)}
              className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-fuchsia-200 focus:border-fuchsia-400 focus:outline-none"
            >
              <option value="anomaly">Квантовая аномалия / Туман</option>
              <option value="raid">Опасный рейд / Патруль</option>
              <option value="bio">Зона биозаражения</option>
              <option value="safe">Безопасный периметр</option>
            </select>
            <div className="flex items-center gap-2 rounded border border-slate-700 bg-black/70 px-2.5 py-1">
              <span className="font-mono-tech text-[10px] text-slate-400">Радиус:</span>
              <input
                type="range"
                min={3}
                max={25}
                value={draftZoneRadius}
                onChange={(e) => setDraftZoneRadius(Number(e.target.value))}
                className="flex-1 accent-fuchsia-400"
              />
              <span className="font-mono-tech text-[10px] text-fuchsia-200">
                {formatMeters(Math.round(draftZoneRadius * DEER_ISLE_METERS_PER_PCT))}
              </span>
            </div>
            <select
              value={draftZoneHours}
              onChange={(e) => setDraftZoneHours(Number(e.target.value))}
              className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-slate-200 focus:border-fuchsia-400 focus:outline-none"
            >
              <option value={1}>Действует: 1 час</option>
              <option value={3}>Действует: 3 часа</option>
              <option value={6}>Действует: 6 часов</option>
              <option value={12}>Действует: 12 часов</option>
              <option value={24}>Действует: 24 часа</option>
              <option value={0}>Бессрочно</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={draftZoneNote}
              onChange={(e) => setDraftZoneNote(e.target.value)}
              placeholder="Предупреждение для выживших (необязательно)..."
              className="font-mono-tech min-w-[240px] flex-1 rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-slate-200 focus:border-fuchsia-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingZone || !draftZoneTitle.trim()}
              className="cursor-pointer rounded bg-fuchsia-500 px-4 py-1.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-fuchsia-400 disabled:opacity-50"
            >
              {savingZone ? 'Развёртывание...' : 'Разместить зону'}
            </button>
          </div>
        </form>
      )}

      {selectedZone && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-t border-fuchsia-500/35 bg-[#0c0813] p-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                  ZONE_META[selectedZone.zoneType].badgeCls
                }`}
              >
                {ZONE_META[selectedZone.zoneType].label}
              </span>
              <span className="font-display text-base font-bold text-white uppercase">
                {selectedZone.title}
              </span>
            </div>
            {selectedZone.note && (
              <p className="mt-1 text-xs text-slate-300">{selectedZone.note}</p>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-3 font-mono-tech text-[10px] text-slate-400">
              <span>
                Радиус: {formatMeters(Math.round(selectedZone.radiusPct * DEER_ISLE_METERS_PER_PCT))}
              </span>
              {selectedZone.expiresAt && (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Clock className="h-3 w-3" />
                  До {new Date(selectedZone.expiresAt).toLocaleString('ru-RU')}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {effectiveIsAdmin && (
              <button
                type="button"
                onClick={() => void handleDeleteZone(selectedZone.id)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-500/50 bg-red-500/15 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-red-200 uppercase hover:bg-red-500/30"
              >
                <Trash2 className="h-3 w-3" />
                <span>Снять зону</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedZoneId(null)}
              className="cursor-pointer rounded border border-slate-700 bg-black/40 p-1 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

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
