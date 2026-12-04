import { MapPin, Tent, Biohazard, Anchor, Package } from 'lucide-react';
import {
  ISLAND_MAP_IMAGE,
  IslandPointOfInterest,
  SurvivorStash,
} from '../../config/islandFactionsData';

interface IslandMapViewProps {
  points: IslandPointOfInterest[];
  unlockedStashes: SurvivorStash[];
  selectedId: string;
  onSelectPoint: (id: string) => void;
  onSelectStash?: (id: string) => void;
  subtitle?: string;
}

export function IslandMapView({
  points,
  unlockedStashes,
  selectedId,
  onSelectPoint,
  onSelectStash,
  subtitle = 'ОПЕРАТИВНАЯ КАРТА // ОЛЕНИЙ ОСТРОВ (DEER ISLE)',
}: IslandMapViewProps) {
  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  return (
    <div className="overflow-hidden rounded-md border border-slate-800 bg-[#070b0f]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-black/45 px-4 py-2.5">
        <div className="font-mono-tech flex items-center gap-2 text-xs font-semibold text-emerald-300">
          <MapPin className="h-3.5 w-3.5 text-emerald-400" />
          <span>{subtitle}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Лагерь выживших
          </span>
          <span className="inline-flex items-center gap-1 text-red-300">
            <span className="h-2 w-2 rounded-full bg-red-400" />
            Руины АРМ-04
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Открытые схроны ({unlockedStashes.length})
          </span>
        </div>
      </div>

      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#04070a] select-none">
        <img
          src={resolveSrc(ISLAND_MAP_IMAGE)}
          alt="Тактическая карта Оленьего острова"
          className="h-full w-full object-cover opacity-90"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05080b]/70 via-transparent to-[#05080b]/35" />

        {/* Static Island Points (Camp, Bunker, Pier) */}
        {points.map((pt) => {
          const isSelected = selectedId === pt.id;
          const colorCls =
            pt.type === 'camp'
              ? 'border-emerald-400 bg-emerald-500/90 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.75)]'
              : pt.type === 'bunker'
                ? 'border-red-400 bg-red-600/90 text-white shadow-[0_0_14px_rgba(239,68,68,0.7)]'
                : 'border-cyan-400 bg-cyan-600/90 text-white shadow-[0_0_12px_rgba(6,182,212,0.6)]';

          const Icon =
            pt.type === 'camp' ? Tent : pt.type === 'bunker' ? Biohazard : Anchor;

          return (
            <button
              key={pt.id}
              type="button"
              onClick={() => onSelectPoint(pt.id)}
              style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
              className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none"
              title={`${pt.name} (${pt.gridCoord})`}
            >
              {pt.type === 'camp' && (
                <span className="absolute -inset-2 animate-ping rounded-full bg-emerald-400/35" />
              )}
              <span
                className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform sm:h-8 sm:w-8 ${colorCls} ${
                  isSelected ? 'scale-125 ring-4 ring-white/50' : 'group-hover:scale-110'
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
              <span
                className={`font-mono-tech mt-1 block whitespace-nowrap rounded border px-1.5 py-0.5 text-[9px] font-bold backdrop-blur-sm sm:text-[10px] ${
                  isSelected
                    ? 'border-white/50 bg-black/90 text-white'
                    : 'border-slate-700/80 bg-black/75 text-slate-200'
                }`}
              >
                {pt.code} · {pt.type === 'camp' ? 'Лагерь' : pt.type === 'bunker' ? 'АРМ-04' : 'Причал'}
              </span>
            </button>
          );
        })}

        {/* Unlocked Stashes Only */}
        {unlockedStashes.map((st) => {
          const isSelected = selectedId === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onSelectStash?.(st.id)}
              style={{ left: `${st.xPct}%`, top: `${st.yPct}%` }}
              className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none"
              title={`${st.code} (${st.gridCoord})`}
            >
              <span
                className={`relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-amber-200 bg-amber-500/95 text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.75)] transition-transform ${
                  isSelected ? 'scale-125 ring-4 ring-amber-200/70' : 'group-hover:scale-115'
                }`}
              >
                <Package className="h-3 w-3" />
              </span>
              <span
                className={`font-mono-tech mt-1 block whitespace-nowrap rounded border px-1.5 py-0.5 text-[9px] font-bold backdrop-blur-sm ${
                  isSelected
                    ? 'border-amber-300 bg-amber-950/95 text-amber-100'
                    : 'border-amber-500/50 bg-black/80 text-amber-200'
                }`}
              >
                {st.code}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
