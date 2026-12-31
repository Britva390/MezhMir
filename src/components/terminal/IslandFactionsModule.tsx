import { useState } from 'react';
import { MapPin, Shield, User, Tent, ZoomIn } from 'lucide-react';
import { FactionMember, IslandFaction } from '../../config/islandFactionsData';
import { STATIC_LORE } from '../../data/staticLore';
import { IslandMapView } from './IslandMapView';
import { InvictusArea42Evidence } from './InvictusArea42Evidence';

interface IslandFactionsModuleProps {
  onJumpToStash?: (stashId: string) => void;
}

export function IslandFactionsModule({ onJumpToStash }: IslandFactionsModuleProps) {
  const ISLAND_POINTS = STATIC_LORE.islandPoints;
  const ISLAND_FACTIONS = STATIC_LORE.islandFactions;

  const [selectedMapId, setSelectedMapId] = useState<string>('');
  const [activeFactionId, setActiveFactionId] = useState<string>('');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [zoomedPhoto, setZoomedPhoto] = useState<{ src: string; caption: string } | null>(null);

  if (ISLAND_FACTIONS.length === 0) {
    return (
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-6 font-mono-tech text-xs text-slate-400">
        Данные по острову и группировкам отсутствуют.
      </div>
    );
  }

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const selectedPoi =
    ISLAND_POINTS.find((p) => p.id === selectedMapId) ?? ISLAND_POINTS[0];

  const activeFaction: IslandFaction =
    ISLAND_FACTIONS.find((f) => f.id === activeFactionId) ?? ISLAND_FACTIONS[0];

  const activeMember: FactionMember =
    activeFaction.members.find((m) => m.id === selectedMemberId) ??
    activeFaction.members[0];

  const handleSelectFaction = (fac: IslandFaction) => {
    setActiveFactionId(fac.id);
    setSelectedMemberId(fac.members[0]?.id ?? '');
  };

  return (
    <div className="space-y-5">
      {/* SECTION 1: Island Map & Points of Interest */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <IslandMapView
            subtitle="КАРТА ОЛЕНЬЕГО ОСТРОВА (DEER ISLE)"
            onSelectPoi={(poiId) => setSelectedMapId(poiId)}
            onSelectStash={(stashId) => onJumpToStash?.(stashId)}
          />
        </div>

        <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5 lg:col-span-5">
          {selectedPoi && (
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <span className="font-mono-tech inline-flex items-center gap-1.5 text-[10px] text-emerald-400 uppercase">
                    <Tent className="h-3.5 w-3.5" />
                    <span>{selectedPoi.gridCoord}</span>
                  </span>
                  <h3 className="font-display mt-1 text-xl font-bold text-white uppercase">
                    {selectedPoi.name}
                  </h3>
                </div>
                <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-emerald-300">
                  {selectedPoi.code}
                </span>
              </div>

              {selectedPoi.photo && (
                <div className="overflow-hidden rounded border border-slate-800 bg-black">
                  <img
                    src={resolveSrc(selectedPoi.photo)}
                    alt={selectedPoi.name}
                    className="h-44 w-full object-cover"
                  />
                </div>
              )}

              <p className="text-xs font-medium text-emerald-100/90">
                {selectedPoi.shortDesc}
              </p>

              <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
                {selectedPoi.details.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              {(selectedPoi.id === 'poi-invictus-storm' ||
                selectedPoi.code.toLowerCase().includes('invictus') ||
                selectedPoi.name.toLowerCase().includes('invictus')) && (
                <InvictusArea42Evidence onZoomImage={setZoomedPhoto} />
              )}

              <div className="flex flex-wrap gap-1.5 border-t border-slate-800 pt-3">
                {ISLAND_POINTS.map((p) => {
                  const hasInvictusQuest =
                    p.id === 'poi-invictus-storm' ||
                    p.code.toLowerCase().includes('invictus') ||
                    p.name.toLowerCase().includes('invictus');
                  return (
                    <button
                      key={p.id}
                      onClick={() => setSelectedMapId(p.id)}
                      className={`cursor-pointer rounded border px-2.5 py-1 font-mono-tech text-[10px] transition-colors ${
                        selectedPoi.id === p.id
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                          : hasInvictusQuest
                            ? 'border-cyan-500/45 bg-cyan-950/35 text-cyan-200 hover:border-cyan-400'
                            : 'border-slate-800 bg-black/40 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      {p.code}
                      {hasInvictusQuest ? ' ★ УЛИКИ' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: 4 Factions & Full Member Dossiers */}
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5">
        <div className="border-b border-slate-800 pb-4">
          <span className="font-mono-tech text-[10px] tracking-[0.2em] text-emerald-400 uppercase">
            АРХИВ ГРУППИРОВОК // ОЛЕНИЙ ОСТРОВ
          </span>
          <h2 className="font-display mt-1 text-xl font-bold text-white uppercase sm:text-2xl">
            Группировки Оленьего острова ({ISLAND_FACTIONS.length})
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Сводные карточки всех группировок, их территории влияния и личные дела бойцов.
          </p>
        </div>

        {/* 4 Faction Tabs */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {ISLAND_FACTIONS.map((fac) => {
            const active = fac.id === activeFaction.id;
            return (
              <button
                key={fac.id}
                onClick={() => handleSelectFaction(fac)}
                className={`flex cursor-pointer flex-col justify-between rounded border p-3.5 text-left transition-all ${
                  active
                    ? 'border-emerald-500/60 bg-emerald-500/12'
                    : 'border-slate-800 bg-black/30 hover:border-slate-700 hover:bg-black/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] font-bold text-emerald-400">
                    {fac.code}
                  </span>
                  <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono-tech text-[10px] text-emerald-300">
                    {fac.members.length} ЧЕЛ.
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-bold text-white">{fac.name}</div>
                <div className="mt-1 font-mono-tech text-[10px] text-slate-400">{fac.tag}</div>
              </button>
            );
          })}
        </div>

        {/* Active Faction Content */}
        <div className="mt-5 space-y-5">
          <div className="rounded border border-emerald-500/30 bg-emerald-500/5 p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tech text-xs font-bold text-emerald-400">
                  {activeFaction.code}
                </span>
                <span className="rounded border border-slate-700 bg-black/50 px-2 py-0.5 font-mono-tech text-[10px] text-slate-300">
                  {activeFaction.tag}
                </span>
                <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-amber-200">
                  {activeFaction.status}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-white uppercase">
                {activeFaction.name}
              </h3>
              <p className="text-xs text-slate-300">{activeFaction.summary}</p>
              <div className="font-mono-tech text-[11px] text-slate-400">
                Зона влияния: <span className="text-slate-200">{activeFaction.territory}</span>
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-5">
              <div className="font-mono-tech text-[11px] text-slate-400 uppercase">
                Личный состав группировки
              </div>
              {activeFaction.members.map((member) => {
                const selected = member.id === activeMember.id;
                return (
                  <button
                    key={member.id}
                    onClick={() => setSelectedMemberId(member.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded border p-3 text-left transition-all ${
                      selected
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : 'border-slate-800 bg-black/35 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-700 bg-[#05080b]">
                      {member.photo ? (
                        <img
                          src={resolveSrc(member.photo)}
                          alt={member.callsign}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-6 w-6 text-slate-600" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {member.callsign}
                        </span>
                        <span className="shrink-0 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono-tech text-[10px] text-emerald-300">
                          {member.role}
                        </span>
                      </div>
                      <div className="mt-1 truncate font-mono-tech text-[10px] text-slate-400">
                        {member.fullName} · {member.status}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Member Detail Panel */}
            {activeMember && (
              <div className="rounded border border-slate-800 bg-black/45 p-5 lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center overflow-hidden rounded border border-slate-700 bg-[#05080b]">
                      {activeMember.photo ? (
                        <button
                          type="button"
                          onClick={() =>
                            setZoomedPhoto({
                              src: resolveSrc(activeMember.photo!),
                              caption: `${activeFaction.code} // ${activeMember.callsign}`,
                            })
                          }
                          className="group relative h-full w-full cursor-zoom-in"
                        >
                          <img
                            src={resolveSrc(activeMember.photo)}
                            alt={activeMember.callsign}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <span className="absolute right-1 bottom-1 rounded bg-black/75 p-0.5 text-emerald-300 opacity-80 group-hover:opacity-100">
                            <ZoomIn className="h-3 w-3" />
                          </span>
                        </button>
                      ) : (
                        <>
                          <User className="h-8 w-8 text-slate-600" />
                          <span className="font-mono-tech mt-1 text-[8px] text-slate-600 uppercase">
                            НЕТ ФОТО
                          </span>
                        </>
                      )}
                    </div>
                    <div>
                      <span className="font-mono-tech text-[10px] text-emerald-400 uppercase">
                        ПОЗЫВНОЙ УЧАСТНИКА // {activeFaction.code}
                      </span>
                      <h4 className="font-display mt-0.5 text-2xl font-bold text-white uppercase">
                        {activeMember.callsign}
                      </h4>
                      <span className="mt-1 inline-flex items-center gap-1 font-mono-tech text-[11px] text-slate-400">
                        <Shield className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{activeMember.role}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded border border-slate-800 bg-black/40 p-3">
                      <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        ФИО / Имя
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-white">
                        {activeMember.fullName}
                      </div>
                    </div>
                    <div className="rounded border border-slate-800 bg-black/40 p-3">
                      <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Роль / Статус
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-emerald-300">
                        {activeMember.role} · {activeMember.status}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="font-mono-tech mb-2 text-[10px] text-emerald-400 uppercase">
                      Характеристики сотрудника
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {activeMember.stats.map((st) => (
                        <div
                          key={st.label}
                          className="flex items-center justify-between rounded border border-slate-800 bg-black/40 px-3 py-2 text-xs"
                        >
                          <span className="text-slate-400">{st.label}</span>
                          <span className="font-mono-tech font-bold text-emerald-300">
                            {st.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded border border-slate-800 bg-black/40 p-3.5">
                    <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
                      Снаряжение и вооружение
                    </div>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-200">
                      {activeMember.equipment}
                    </p>
                  </div>

                  <div className="rounded border border-slate-800 bg-black/40 p-3.5">
                    <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
                      Информация и биография
                    </div>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {activeMember.bio}
                    </p>
                  </div>

                  <div className="rounded border border-emerald-500/25 bg-emerald-500/5 p-3">
                    <div className="font-mono-tech text-[10px] text-emerald-400 uppercase">
                      Примечание
                    </div>
                    <p className="mt-1 whitespace-pre-line text-xs text-emerald-100/90">
                      {activeMember.notes}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {zoomedPhoto && (
        <div
          onClick={() => setZoomedPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl overflow-hidden rounded-lg border border-emerald-500/50 bg-[#070b10] shadow-2xl"
          >
            <img
              src={zoomedPhoto.src}
              alt={zoomedPhoto.caption}
              className="max-h-[80vh] w-full object-contain"
            />
            <div className="flex items-center justify-between gap-3 border-t border-slate-800 px-4 py-2.5 font-mono-tech text-xs text-slate-300">
              <span>{zoomedPhoto.caption}</span>
              <button
                type="button"
                onClick={() => setZoomedPhoto(null)}
                className="cursor-pointer rounded border border-slate-700 bg-black/50 px-2.5 py-1 text-[11px] text-slate-200 hover:border-emerald-500"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
