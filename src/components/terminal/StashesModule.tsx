import { useEffect, useState } from 'react';
import { Package, MapPin, Image as ImageIcon } from 'lucide-react';
import { SurvivorStash } from '../../config/islandFactionsData';
import { STATIC_LORE } from '../../data/staticLore';
import { IslandMapView } from './IslandMapView';

interface StashesModuleProps {
  initialStashId?: string | null;
}

export function StashesModule({ initialStashId }: StashesModuleProps) {
  const ISLAND_STASHES = STATIC_LORE.stashes;
  const [selectedStashId, setSelectedStashId] = useState<string>(initialStashId ?? '');

  useEffect(() => {
    if (initialStashId) {
      setSelectedStashId(initialStashId);
    }
  }, [initialStashId]);

  if (ISLAND_STASHES.length === 0) {
    return (
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-6 font-mono-tech text-xs text-slate-400">
        Схроны отсутствуют.
      </div>
    );
  }

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const activeStash: SurvivorStash =
    ISLAND_STASHES.find((s) => s.id === selectedStashId) ?? ISLAND_STASHES[0];

  return (
    <div className="space-y-5">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
          <Package className="h-3.5 w-3.5" />
          <span>АРХИВ СХРОНОВ ВЫЖИВШИХ ({ISLAND_STASHES.length} ТОЧЕК НА ОСТРОВЕ)</span>
        </div>
      </div>

      {/* Island Map with Stashes Layer enabled by default */}
      <IslandMapView
        subtitle="КАРТА ОЛЕНЬЕГО ОСТРОВА (DEER ISLE) // СХРОНЫ"
        defaultShowStashes
        onSelectStash={(stashId) => setSelectedStashId(stashId)}
      />

      {/* 20 Stashes Grid + Selected Stash Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-6 lg:grid-cols-2 xl:grid-cols-4">
          {ISLAND_STASHES.map((st) => {
            const selected = st.id === activeStash.id;
            return (
              <button
                key={st.id}
                onClick={() => setSelectedStashId(st.id)}
                className={`flex cursor-pointer flex-col justify-between rounded border p-3 text-left transition-all ${
                  selected
                    ? 'border-amber-400/70 bg-amber-500/15'
                    : 'border-emerald-500/35 bg-emerald-500/5 hover:border-emerald-400/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-tech text-[11px] font-bold text-white">
                    {st.code}
                  </span>
                  <Package className="h-3.5 w-3.5 text-amber-400" />
                </div>
                <div className="mt-2 font-mono-tech text-[10px] text-emerald-300">
                  {st.gridCoord}
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5 lg:col-span-6">
          <div className="border-b border-slate-800 pb-3.5">
            <span className="font-mono-tech text-[10px] text-amber-400 uppercase">
              СЛОТ ТАЙНИКА // {activeStash.code}
            </span>
            <h3 className="font-display mt-1 text-xl font-bold text-white uppercase">
              {activeStash.title}
            </h3>
          </div>

          <div className="mt-4 space-y-4">
            <div className="overflow-hidden rounded border border-slate-800 bg-[#05080b]">
              {activeStash.photo ? (
                <img
                  src={resolveSrc(activeStash.photo)}
                  alt={activeStash.title}
                  className="h-48 w-full object-cover"
                />
              ) : (
                <div className="flex h-36 flex-col items-center justify-center gap-1.5 text-slate-500">
                  <ImageIcon className="h-7 w-7 text-slate-600" />
                  <span className="font-mono-tech text-[11px] uppercase">
                    ФОТОГРАФИЯ ТАЙНИКА В АРХИВЕ ОТСУТСТВУЕТ
                  </span>
                </div>
              )}
            </div>

            <div className="rounded border border-emerald-500/35 bg-emerald-500/10 p-3.5">
              <div className="font-mono-tech flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 uppercase">
                <MapPin className="h-3.5 w-3.5" />
                <span>Координаты на карте острова</span>
              </div>
              <div className="mt-1 font-mono-tech text-xs font-semibold text-white">
                {activeStash.gridCoord} · {activeStash.sectorHint}
              </div>
              <div className="mt-1 font-mono-tech text-[11px] text-emerald-200">
                {activeStash.exactCoords}
              </div>
            </div>

            <div className="rounded border border-slate-800 bg-black/40 p-3.5">
              <div className="font-mono-tech flex items-center gap-1.5 text-[10px] text-slate-400 uppercase">
                <Package className="h-3.5 w-3.5 text-amber-400" />
                <span>Содержимое и ориентир</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {activeStash.contentsPlaceholder}
              </p>
              <p className="mt-2 text-xs text-slate-400">{activeStash.ownerNote}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
