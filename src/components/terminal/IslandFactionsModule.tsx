import { useState } from 'react';
import {
  Lock,
  Unlock,
  KeyRound,
  MapPin,
  Shield,
  User,
  Eye,
  EyeOff,
  ShieldAlert,
  StickyNote,
  ChevronDown,
  ChevronUp,
  Tent,
  ZoomIn,
} from 'lucide-react';
import {
  FactionMember,
  ISLAND_SECTION_PASSWORDS,
  IslandFaction,
} from '../../config/islandFactionsData';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { SectionLockGate } from './SectionLockGate';
import { IslandMapView } from './IslandMapView';
import { InvictusArea42Evidence } from './InvictusArea42Evidence';
import { usePlayerAuth } from '../../context/PlayerAuthContext';

interface IslandFactionsModuleProps {
  isUnlocked: boolean;
  unlockedFactions: Record<string, boolean>;
  unlockedMembers: Record<string, boolean>;
  unlockedStashes: Record<string, boolean>;
  onUnlockSection: () => void;
  onLockSection: () => void;
  onUnlockFaction: (factionId: string) => void;
  onLockFaction: (factionId: string) => void;
  onUnlockMember: (memberId: string) => void;
  onLockMember: (memberId: string) => void;
  onJumpToStash?: (stashId: string) => void;
}

export function IslandFactionsModule({
  isUnlocked,
  unlockedFactions,
  unlockedMembers,
  unlockedStashes,
  onUnlockSection,
  onLockSection,
  onUnlockFaction,
  onLockFaction,
  onUnlockMember,
  onLockMember,
  onJumpToStash,
}: IslandFactionsModuleProps) {
  const { verifyUnlock, loreBundle, loreLoading } = usePlayerAuth();
  const ISLAND_POINTS = loreBundle.islandPoints;
  const ISLAND_FACTIONS = loreBundle.islandFactions;
  const ISLAND_STASHES = loreBundle.stashes;

  const [selectedMapId, setSelectedMapId] = useState<string>('');
  const [activeFactionId, setActiveFactionId] = useState<string>('');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');

  // Faction password input
  const [factionInput, setFactionInput] = useState('');
  const [showFactionPass, setShowFactionPass] = useState(false);
  const [factionError, setFactionError] = useState('');

  // Member password input
  const [memberInput, setMemberInput] = useState('');
  const [showMemberPass, setShowMemberPass] = useState(false);
  const [memberError, setMemberError] = useState('');

  const [showAdminHints, setShowAdminHints] = useState(false);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ src: string; caption: string } | null>(null);

  if (!isUnlocked) {
    return (
      <SectionLockGate
        title="Карта острова, лагерь выживших и группировки"
        subtitle="Тактическая карта Оленьего острова и зашифрованные досье 4 группировок."
        badge="КАРТОГРАФИЯ // ГРУППИРОВКИ"
        sectionKey="island"
        targetKey="ISLAND_FACTIONS"
        expectedPasswords={ISLAND_SECTION_PASSWORDS.islandTab}
        hintCode={ISLAND_SECTION_PASSWORDS.islandTab[0] ?? ''}
        onUnlock={onUnlockSection}
      />
    );
  }

  if (ISLAND_FACTIONS.length === 0) {
    return (
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-6 font-mono-tech text-xs text-slate-400">
        {loreLoading ? 'Загрузка карты и группировок...' : 'Данные по острову пока недоступны.'}
      </div>
    );
  }

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const unlockedStashList = ISLAND_STASHES.filter((s) => unlockedStashes[s.id]);
  const selectedPoi =
    ISLAND_POINTS.find((p) => p.id === selectedMapId) ?? ISLAND_POINTS[0];
  const selectedStashOnMap = unlockedStashList.find((s) => s.id === selectedMapId);

  const activeFaction: IslandFaction =
    ISLAND_FACTIONS.find((f) => f.id === activeFactionId) ?? ISLAND_FACTIONS[0];
  const isFactionOpen = Boolean(unlockedFactions[activeFaction.id]);

  const activeMember: FactionMember =
    activeFaction.members.find((m) => m.id === selectedMemberId) ??
    activeFaction.members[0];
  const isMemberOpen = Boolean(unlockedMembers[activeMember.id]);

  const handleSelectFaction = (fac: IslandFaction) => {
    setActiveFactionId(fac.id);
    setSelectedMemberId(fac.members[0].id);
    setFactionInput('');
    setFactionError('');
    setMemberInput('');
    setMemberError('');
  };

  const handleUnlockFactionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await verifyUnlock({
      scope: 'faction',
      targetId: activeFaction.id,
      enteredPassword: factionInput,
      logTargetKey: `${activeFaction.code} (${activeFaction.name})`,
      fallbackAllowedPasswords: [activeFaction.factionPassword],
    });
    if (res.ok) {
      setFactionError('');
      setFactionInput('');
      onUnlockFaction(activeFaction.id);
      return;
    }
    setFactionError(
      res.networkError
        ? `[СЕТЬ / СЕРВЕР] ${res.error ?? 'Нет связи с сервером проверки.'}`
        : res.rateLimited
          ? `[ЗАЩИТА] ${res.error}`
          : '[ERR 403] Неверный ключ группировки.'
    );
  };

  const handleUnlockMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await verifyUnlock({
      scope: 'member',
      targetId: activeMember.id,
      enteredPassword: memberInput,
      logTargetKey: `${activeFaction.code} -> ${activeMember.callsign}`,
      fallbackAllowedPasswords: [activeMember.dossierPassword],
    });
    if (res.ok) {
      setMemberError('');
      setMemberInput('');
      onUnlockMember(activeMember.id);
      return;
    }
    setMemberError(
      res.networkError
        ? `[СЕТЬ / СЕРВЕР] ${res.error ?? 'Нет связи с сервером проверки.'}`
        : res.rateLimited
          ? `[ЗАЩИТА] ${res.error}`
          : '[ERR 403] Неверный персональный пароль личного дела.'
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
          <Unlock className="h-3.5 w-3.5" />
          <span>КАРТА ОСТРОВА И ГРУППИРОВКИ // ДОСТУП ОТКРЫТ</span>
        </div>
        <button
          onClick={onLockSection}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
        >
          <Lock className="h-3 w-3" />
          <span>Закрыть раздел</span>
        </button>
      </div>

      {/* SECTION 1: Island Map & Survivor Camp */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <IslandMapView subtitle="КАРТА ОЛЕНЬЕГО ОСТРОВА (DEER ISLE)" />
        </div>

        <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5 lg:col-span-5">
          {selectedStashOnMap ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <span className="font-mono-tech text-[10px] text-amber-400 uppercase">
                    ОТКРЫТЫЙ СХРОН // {selectedStashOnMap.gridCoord}
                  </span>
                  <h3 className="font-display mt-1 text-xl font-bold text-white uppercase">
                    {selectedStashOnMap.code} — {selectedStashOnMap.title}
                  </h3>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-300">
                {selectedStashOnMap.ownerNote}
              </p>
              <div className="rounded border border-amber-500/30 bg-amber-500/10 p-3 font-mono-tech text-xs text-amber-200">
                {selectedStashOnMap.exactCoords}
              </div>
              {onJumpToStash && (
                <button
                  onClick={() => onJumpToStash(selectedStashOnMap.id)}
                  className="font-mono-tech w-full cursor-pointer rounded border border-amber-500/50 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 uppercase hover:bg-amber-500/25"
                >
                  Открыть карточку схрона
                </button>
              )}
            </div>
          ) : (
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
                        selectedMapId === p.id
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

      {/* SECTION 2: 4 Two-Level Password-Protected Factions */}
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <span className="font-mono-tech text-[10px] tracking-[0.2em] text-amber-400 uppercase">
              ДВУХУРОВНЕВАЯ ЗАЩИТА // СОСТАВ ГРУППИРОВОК ОСТРОВА
            </span>
            <h2 className="font-display mt-1 text-xl font-bold text-white uppercase sm:text-2xl">
              Группировки Оленьего острова (4)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              1-й пароль открывает группировку (видны только позывной и фото участников). 2-й
              личный пароль открывает характеристики и полную информацию по выбранному бойцу.
            </p>
          </div>

          {TERMINAL_CONFIG.showDemoStickyNote && (
            <button
              type="button"
              onClick={() => setShowAdminHints((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 font-mono-tech text-[11px] text-amber-200 hover:bg-amber-400/20"
            >
              <StickyNote className="h-3.5 w-3.5 text-amber-300" />
              <span>Тестовые ключи (админ)</span>
              {showAdminHints ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {TERMINAL_CONFIG.showDemoStickyNote && showAdminHints && (
          <div className="mt-4 rounded border border-amber-400/30 bg-amber-400/10 p-3.5 text-xs text-amber-100">
            <div className="font-mono-tech mb-2 text-[11px] font-bold text-amber-300 uppercase">
              Пароли для проверки (исходная структура):
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {ISLAND_FACTIONS.map((fac) => (
                <div key={fac.id} className="rounded border border-amber-400/20 bg-black/40 p-2.5">
                  <div className="font-mono-tech text-[11px] font-bold text-white">
                    {fac.code}: <span className="text-amber-300">{fac.factionPassword}</span>
                  </div>
                  <div className="mt-1 font-mono-tech text-[10px] text-amber-100/80">
                    Бойцы:{' '}
                    {fac.members.map((m) => m.dossierPassword).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4 Faction Tabs */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {ISLAND_FACTIONS.map((fac) => {
            const active = fac.id === activeFaction.id;
            const open = Boolean(unlockedFactions[fac.id]);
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
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tech text-[10px] ${
                      open
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-red-500/40 bg-red-500/10 text-red-300'
                    }`}
                  >
                    {open ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                    <span>{open ? 'ОТКРЫТА' : 'ЗАКРЫТА'}</span>
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-bold text-white">{fac.name}</div>
                <div className="mt-1 font-mono-tech text-[10px] text-slate-400">
                  {open ? `Состав: ${fac.members.length} чел.` : 'Требуется пароль группировки'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Faction Content */}
        {!isFactionOpen ? (
          <div className="mx-auto mt-6 max-w-md rounded border border-slate-800 bg-black/50 p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="font-mono-tech text-[10px] text-amber-400 uppercase">
                  УРОВЕНЬ 1 // КЛЮЧ ГРУППИРОВКИ
                </span>
                <h3 className="font-display mt-1 text-lg font-bold text-white uppercase">
                  {activeFaction.name}
                </h3>
              </div>
              <Lock className="h-5 w-5 text-red-400" />
            </div>

            <form onSubmit={handleUnlockFactionSubmit} className="mt-4 space-y-3">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                <input
                  type={showFactionPass ? 'text' : 'password'}
                  value={factionInput}
                  onChange={(e) => {
                    setFactionInput(e.target.value);
                    if (factionError) setFactionError('');
                  }}
                  placeholder={`Пароль группировки ${activeFaction.code}...`}
                  className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-2.5 pr-9 pl-9 text-xs text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowFactionPass((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-slate-500 hover:text-slate-200"
                >
                  {showFactionPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {factionError && (
                <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
                  <span>{factionError}</span>
                </div>
              )}

              <button
                type="submit"
                className="font-mono-tech w-full cursor-pointer rounded bg-emerald-600 px-4 py-2 text-xs font-bold tracking-wider text-white uppercase hover:bg-emerald-500"
              >
                Открыть состав группировки
              </button>

              {TERMINAL_CONFIG.showDemoStickyNote && (
                <button
                  type="button"
                  onClick={() => setFactionInput(activeFaction.factionPassword)}
                  className="font-mono-tech w-full cursor-pointer rounded border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-[10px] text-amber-200 hover:bg-amber-400/20"
                >
                  Подставить тестовый ключ: {activeFaction.factionPassword}
                </button>
              )}
            </form>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {/* Faction Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 rounded border border-emerald-500/30 bg-emerald-500/5 p-4">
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
              <button
                onClick={() => onLockFaction(activeFaction.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-black/50 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
              >
                <Lock className="h-3 w-3" />
                <span>Закрыть группировку</span>
              </button>
            </div>

            {/* Roster (Level 1: ONLY Callsign & Photo) + Member Detail Inspector (Level 2 Password) */}
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-5">
                <div className="font-mono-tech text-[11px] text-slate-400 uppercase">
                  Состав группировки (открыты позывные и фото)
                </div>
                {activeFaction.members.map((member) => {
                  const selected = member.id === activeMember.id;
                  const open = Boolean(unlockedMembers[member.id]);
                  return (
                    <button
                      key={member.id}
                      onClick={() => {
                        setSelectedMemberId(member.id);
                        setMemberInput('');
                        setMemberError('');
                      }}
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
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tech text-[10px] ${
                              open
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                : 'border-red-500/40 bg-red-500/10 text-red-300'
                            }`}
                          >
                            {open ? <Unlock className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                            <span>{open ? 'ДЕЛО ОТКРЫТО' : 'ЗАКРЫТО'}</span>
                          </span>
                        </div>
                        <div className="mt-1 font-mono-tech text-[10px] text-slate-500">
                          {open
                            ? 'Полные характеристики и досье расшифрованы'
                            : 'Доп. данные скрыты — требуется личный пароль'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Member Level-2 Panel */}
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
                        <span>
                          {isMemberOpen
                            ? 'Личное дело и характеристики открыты'
                            : 'Видны только позывной и фото'}
                        </span>
                      </span>
                    </div>
                  </div>

                  {isMemberOpen && (
                    <button
                      onClick={() => onLockMember(activeMember.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono-tech text-[10px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
                    >
                      <Lock className="h-3 w-3" />
                      <span>Закрыть дело</span>
                    </button>
                  )}
                </div>

                {!isMemberOpen ? (
                  <form onSubmit={handleUnlockMemberSubmit} className="mt-5 space-y-3.5">
                    <div className="rounded border border-amber-500/30 bg-amber-500/10 p-3 font-mono-tech text-xs text-amber-200">
                      [ДОСТУП ОГРАНИЧЕН] Характеристики, роль, снаряжение и биография этого
                      участника закрыты персональным паролем.
                    </div>

                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                      <input
                        type={showMemberPass ? 'text' : 'password'}
                        value={memberInput}
                        onChange={(e) => {
                          setMemberInput(e.target.value);
                          if (memberError) setMemberError('');
                        }}
                        placeholder="Введите личный пароль сотрудника..."
                        className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-2.5 pr-9 pl-9 text-xs text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMemberPass((v) => !v)}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-slate-500 hover:text-slate-200"
                      >
                        {showMemberPass ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    {memberError && (
                      <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
                        <span>{memberError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="font-mono-tech w-full cursor-pointer rounded bg-emerald-600 px-4 py-2.5 text-xs font-bold tracking-wider text-white uppercase hover:bg-emerald-500"
                    >
                      Открыть личное дело и характеристики
                    </button>

                    {TERMINAL_CONFIG.showDemoStickyNote && (
                      <button
                        type="button"
                        onClick={() => setMemberInput(activeMember.dossierPassword)}
                        className="font-mono-tech w-full cursor-pointer rounded border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-[10px] text-amber-200 hover:bg-amber-400/20"
                      >
                        Подставить тестовый ключ дела: {activeMember.dossierPassword}
                      </button>
                    )}
                  </form>
                ) : (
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
                )}
              </div>
            </div>
          </div>
        )}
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
