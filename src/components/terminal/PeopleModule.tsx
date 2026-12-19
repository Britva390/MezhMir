import { useMemo, useRef, useState } from 'react';
import {
  Search,
  User,
  Headphones,
  Image as ImageIcon,
  MapPin,
  Biohazard,
  FileText,
  Lock,
  Unlock,
  UserX,
  FolderLock,
} from 'lucide-react';
import {
  AudioLog,
  DOSSIER_CATEGORY_META,
  DossierCategory,
  PersonDossier,
  PersonStatus,
  PhotoRecord,
  TERMINAL_CONFIG,
} from '../../config/terminalData';
import {
  ALLOWED_MINIMAL_PATIENT_IDS,
  ALLOWED_MINIMAL_PHOTO_IDS,
  ALLOWED_MINIMAL_STAFF_IDS,
  shouldHideSpoilers,
} from '../../config/visibilityRules';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { PersonMedicalTelemetry } from './ArchiveVisuals';
import { SectionLockGate } from './SectionLockGate';
import { ScrambleText } from './ScrambleText';

interface PeopleModuleProps {
  people: PersonDossier[];
  audioLogs: AudioLog[];
  photos: PhotoRecord[];
  selectedId: string;
  activeCategory: DossierCategory;
  unlockedCategories: Record<DossierCategory, boolean>;
  onChangeCategory: (cat: DossierCategory) => void;
  onUnlockCategory: (cat: DossierCategory) => void;
  onLockCategory: (cat: DossierCategory) => void;
  onSelectPerson: (id: string) => void;
  onOpenAudio: (audioId: string) => void;
  onOpenPhoto: (photoId: string) => void;
  onOpenRegistry?: () => void;
}

const STATUS_STYLE: Record<PersonStatus, string> = {
  'ЗАСЕКРЕЧЕН / ИЗОЛЯЦИЯ': 'border-red-500/40 bg-red-500/15 text-red-300',
  'ПОД НАБЛЮДЕНИЕМ': 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  'ЗАРАЖЁН / ЗОМБИРОВАН': 'border-lime-500/50 bg-lime-950/50 text-lime-300',
  'ПРОПАЛ БЕЗ ВЕСТИ': 'border-orange-500/40 bg-orange-500/15 text-orange-300',
  ПОГИБ: 'border-rose-700/50 bg-rose-900/25 text-rose-300',
  'СТАТУС НЕИЗВЕСТЕН': 'border-slate-500/40 bg-slate-500/15 text-slate-300',
};

const PASSWORD_MAP: Record<DossierCategory, string[]> = {
  staff: TERMINAL_CONFIG.passwords.dossierStaff,
  patients: TERMINAL_CONFIG.passwords.dossierPatients,
  special: TERMINAL_CONFIG.passwords.dossierSpecial,
};

export function PeopleModule({
  people,
  audioLogs,
  photos,
  selectedId,
  activeCategory,
  unlockedCategories,
  onChangeCategory,
  onUnlockCategory,
  onLockCategory,
  onSelectPerson,
  onOpenAudio,
  onOpenPhoto,
  onOpenRegistry,
}: PeopleModuleProps) {
  const { effectiveIsAdmin, siteSettings } = usePlayerAuth();
  const [query, setQuery] = useState('');
  const [staffFilter, setStaffFilter] = useState<'all' | 'scientist' | 'guard'>('all');
  const detailRef = useRef<HTMLDivElement | null>(null);

  const hideSpoilers = shouldHideSpoilers(effectiveIsAdmin, siteSettings.hiddenTabs);

  const visiblePeoplePool = useMemo(() => {
    if (!hideSpoilers) return people;
    return people.filter((p) => {
      if (p.category === 'staff') return ALLOWED_MINIMAL_STAFF_IDS.has(p.id);
      if (p.category === 'patients') return ALLOWED_MINIMAL_PATIENT_IDS.has(p.id);
      return true;
    });
  }, [people, hideSpoilers]);

  const categoryPeople = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visiblePeoplePool.filter((p) => {
      if (p.category !== activeCategory) return false;
      if (activeCategory === 'staff' && staffFilter !== 'all' && p.subGroup !== staffFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.callsign.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [visiblePeoplePool, activeCategory, staffFilter, query]);

  const activePerson =
    categoryPeople.find((p) => p.id === selectedId) ?? categoryPeople[0] ?? null;

  const isUnlocked = unlockedCategories[activeCategory];
  const meta = DOSSIER_CATEGORY_META[activeCategory];

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('data:') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const staffTotal = visiblePeoplePool.filter((p) => p.category === 'staff').length;
  const staffScientists = visiblePeoplePool.filter(
    (p) => p.category === 'staff' && p.subGroup === 'scientist'
  ).length;
  const staffGuards = visiblePeoplePool.filter(
    (p) => p.category === 'staff' && p.subGroup === 'guard'
  ).length;

  const attachedRealAudio = useMemo(() => {
    if (!activePerson) return [];
    return activePerson.linkedAudioIds
      .map((id) => audioLogs.find((a) => a.id === id))
      .filter((a): a is AudioLog => Boolean(a && a.audioUrl?.trim()));
  }, [activePerson, audioLogs]);

  return (
    <div className="space-y-4">
      {/* 3 Encrypted Dossier Vault Switcher */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        {(['special', 'patients', 'staff'] as DossierCategory[]).map((cat) => {
          const catMeta = DOSSIER_CATEGORY_META[cat];
          const active = cat === activeCategory;
          const open = unlockedCategories[cat];
          const count = visiblePeoplePool.filter((p) => p.category === cat).length;

          return (
            <button
              key={cat}
              onClick={() => onChangeCategory(cat)}
              className={`flex cursor-pointer flex-col justify-between rounded border p-3.5 text-left transition-all ${
                active
                  ? 'border-emerald-500/60 bg-emerald-500/12'
                  : 'border-slate-800 bg-[#0a0f14] hover:border-slate-700 hover:bg-[#0e151c]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] tracking-wider text-emerald-400 uppercase">
                  {catMeta.badge}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tech text-[10px] ${
                    open
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-red-500/40 bg-red-500/10 text-red-300'
                  }`}
                >
                  {open ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                  <span>{open ? 'ОТКРЫТО' : 'ЗАКРЫТО'}</span>
                </span>
              </div>
              <div className="mt-2 text-sm font-semibold text-white">{catMeta.title}</div>
              <div className="mt-0.5 font-mono-tech text-[10px] text-slate-400">
                {open ? `Объектов в базе: ${count}` : 'Содержимое зашифровано'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Category Lock Gate OR Content */}
      {!isUnlocked ? (
        <SectionLockGate
          title={meta.title}
          subtitle={meta.subtitle}
          badge={meta.badge}
          sectionKey={activeCategory}
          targetKey={`DOSSIER_${activeCategory.toUpperCase()}`}
          expectedPasswords={PASSWORD_MAP[activeCategory]}
          hintCode={meta.passwordHint}
          onUnlock={() => onUnlockCategory(activeCategory)}
        />
      ) : (
        <div className="space-y-4">
          {/* Top Unlocked Category Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] px-4 py-2.5">
            <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
              <Unlock className="h-3.5 w-3.5" />
              <span>АРХИВ РАСШИФРОВАН: {meta.title}</span>
            </div>
            <button
              onClick={() => onLockCategory(activeCategory)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
            >
              <Lock className="h-3 w-3" />
              <span>Закрыть раздел</span>
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left List */}
            <div className="flex flex-col gap-3 lg:col-span-5">
              <div className="rounded border border-slate-800 bg-[#0a0f14] p-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Поиск по коду, ФИО, роли, тегу..."
                    className="font-mono-tech w-full rounded border border-slate-800 bg-black/50 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                {activeCategory === 'staff' && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setStaffFilter('all')}
                      className={`cursor-pointer rounded px-2.5 py-1 font-mono-tech text-[10px] uppercase transition-colors ${
                        staffFilter === 'all'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800/70 text-slate-400 hover:text-white'
                      }`}
                    >
                      Все ({staffTotal})
                    </button>
                    <button
                      onClick={() => setStaffFilter('scientist')}
                      className={`cursor-pointer rounded px-2.5 py-1 font-mono-tech text-[10px] uppercase transition-colors ${
                        staffFilter === 'scientist'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800/70 text-slate-400 hover:text-white'
                      }`}
                    >
                      Учёные ({staffScientists})
                    </button>
                    <button
                      onClick={() => setStaffFilter('guard')}
                      className={`cursor-pointer rounded px-2.5 py-1 font-mono-tech text-[10px] uppercase transition-colors ${
                        staffFilter === 'guard'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800/70 text-slate-400 hover:text-white'
                      }`}
                    >
                      Охрана ({staffGuards})
                    </button>
                  </div>
                )}
              </div>

              <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1 lg:max-h-[640px]">
                {categoryPeople.length === 0 ? (
                  <div className="rounded border border-slate-800 bg-[#0a0f14] p-6 text-center font-mono-tech text-xs text-slate-500">
                    По запросу ничего не найдено.
                  </div>
                ) : (
                  categoryPeople.map((person) => {
                    const selected = activePerson?.id === person.id;
                    const thumbSrc = person.photo ?? person.cellPhoto ?? null;
                    return (
                      <button
                        key={person.id}
                        onClick={() => {
                          onSelectPerson(person.id);
                          if (window.innerWidth < 1024) {
                            setTimeout(() => {
                              detailRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            }, 50);
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center gap-3.5 rounded border p-3 text-left transition-all ${
                          selected
                            ? 'border-emerald-500/60 bg-emerald-500/10'
                            : 'border-slate-800 bg-[#0a0f14] hover:border-slate-700 hover:bg-[#0e151c]'
                        }`}
                      >
                        {thumbSrc ? (
                          <img
                            src={resolveSrc(thumbSrc)}
                            alt={person.name}
                            className="h-14 w-14 shrink-0 rounded border border-slate-700 object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded border border-slate-800 bg-black/60 font-mono-tech text-[9px] text-slate-500">
                            <UserX className="h-4 w-4 text-slate-600" />
                            <span className="mt-0.5">НЕТ ФОТО</span>
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tech text-[10px] font-bold text-emerald-400">
                              {person.code}
                              {person.subGroup === 'guard' && (
                                <span className="ml-1.5 text-amber-300">[ОХРАНА]</span>
                              )}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono-tech text-[9px] uppercase ${
                                STATUS_STYLE[person.status]
                              }`}
                            >
                              {person.status}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-sm font-semibold text-white">
                            {person.name}
                          </div>
                          <div className="truncate text-xs text-slate-400">{person.role}</div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Dossier View */}
            {activePerson && (
              <div
                ref={detailRef}
                className="scroll-mt-28 rounded border border-slate-800 bg-[#0a0f14] p-4 sm:p-6 lg:col-span-7"
              >
                <div className="flex flex-col gap-5 border-b border-slate-800 pb-5 sm:flex-row">
                  <div className="relative h-44 w-full shrink-0 overflow-hidden rounded border border-slate-700 bg-black sm:h-48 sm:w-40">
                    {activePerson.photo ? (
                      <img
                        src={resolveSrc(activePerson.photo)}
                        alt={activePerson.name}
                        className="h-full w-full object-cover"
                      />
                    ) : activePerson.cellPhoto ? (
                      <>
                        <img
                          src={resolveSrc(activePerson.cellPhoto)}
                          alt={activePerson.name}
                          className="h-full w-full object-cover opacity-75"
                        />
                        <div className="absolute inset-x-0 top-0 bg-red-950/85 px-2 py-1 text-center font-mono-tech text-[9px] font-semibold text-red-200 uppercase">
                          Личное фото изъято · Камера
                        </div>
                      </>
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-3 text-center font-mono-tech text-[10px] text-slate-500">
                        <UserX className="mb-2 h-8 w-8 text-slate-600" />
                        <span>ФОТОАРХИВ ПОВРЕЖДЁН / ИЗЪЯТ</span>
                      </div>
                    )}
                    <div className="absolute right-1.5 bottom-1.5 rounded bg-black/85 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-300">
                      {activePerson.code}
                    </div>
                  </div>

                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tech text-xs text-emerald-400 uppercase">
                        <ScrambleText
                          text={`${activePerson.code} // ${activePerson.callsign}`}
                          durationMs={340}
                        />
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-semibold uppercase ${
                          STATUS_STYLE[activePerson.status]
                        }`}
                      >
                        {activePerson.status}
                      </span>
                    </div>

                    <h3 className="font-display mt-2 text-2xl font-bold tracking-wide text-white uppercase">
                      <ScrambleText text={activePerson.name} durationMs={460} />
                    </h3>

                    {activePerson.tags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {activePerson.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-block rounded border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 font-mono-tech text-[10px] tracking-wide text-slate-300 uppercase"
                          >
                            {tag}{' '}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                      <div className="rounded border border-slate-800/80 bg-black/30 px-3 py-2">
                        <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                          Подразделение / Блок
                        </div>
                        <div className="mt-0.5 font-medium text-slate-200">
                          {activePerson.faction}
                        </div>
                      </div>
                      <div className="rounded border border-slate-800/80 bg-black/30 px-3 py-2">
                        <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                          Должность / Возраст
                        </div>
                        <div className="mt-0.5 font-medium text-slate-200">
                          {activePerson.role} ({activePerson.age})
                        </div>
                      </div>
                      <div className="rounded border border-slate-800/80 bg-black/30 px-3 py-2">
                        <div className="font-mono-tech flex items-center gap-1 text-[10px] text-slate-500 uppercase">
                          <MapPin className="h-3 w-3 text-emerald-400" />
                          <span>Последняя фиксация</span>
                        </div>
                        <div className="mt-0.5 font-medium text-slate-200">
                          {activePerson.lastSeen}
                        </div>
                      </div>
                      <div className="rounded border border-slate-800/80 bg-black/30 px-3 py-2">
                        <div className="font-mono-tech flex items-center gap-1 text-[10px] text-slate-500 uppercase">
                          <Biohazard className="h-3 w-3 text-amber-400" />
                          <span>Био-контроль</span>
                        </div>
                        <div className="mt-0.5 font-medium text-slate-200">
                          {activePerson.infectionRisk}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bio & Notes */}
                <div className="mt-5 space-y-4">
                  <div>
                    <div className="font-mono-tech mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-400 uppercase">
                      <User className="h-3.5 w-3.5" />
                      <span>Материалы личного дела</span>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-300">{activePerson.bio}</p>
                  </div>

                  {(activePerson.habits || activePerson.labConnection) && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {activePerson.habits && (
                        <div className="rounded border border-slate-800 bg-black/40 p-3.5">
                          <div className="font-mono-tech mb-1 text-[10px] font-semibold text-slate-400 uppercase">
                            Характеристика / Особые привычки
                          </div>
                          <p className="text-xs leading-relaxed text-slate-200">
                            {activePerson.habits}
                          </p>
                        </div>
                      )}
                      {activePerson.labConnection && (
                        <div className="rounded border border-slate-800 bg-black/40 p-3.5">
                          <div className="font-mono-tech mb-1 text-[10px] font-semibold text-emerald-400 uppercase">
                            Связь с лабораторией и обстоятельства
                          </div>
                          <p className="text-xs leading-relaxed text-slate-200">
                            {activePerson.labConnection}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="rounded border border-amber-500/25 bg-amber-500/5 p-4">
                    <div className="font-mono-tech mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-300 uppercase">
                      <FileText className="h-3.5 w-3.5" />
                      <span>Примечание / След в руинах Блока «Альфа»</span>
                    </div>
                    <p className="text-sm leading-relaxed text-amber-100/85">
                      {activePerson.scientistNote}
                    </p>
                  </div>

                  <PersonMedicalTelemetry person={activePerson} />

                  {activePerson.experimentLog && (
                    <div className="rounded border border-red-500/30 bg-red-950/20 p-4">
                      <div className="font-mono-tech mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-red-300 uppercase">
                        <Biohazard className="h-3.5 w-3.5 text-red-400" />
                        <span>
                          {activePerson.experimentLog.title ??
                            'Протокол вакцинации и проведённых опытов'}
                        </span>
                      </div>
                      <div className="space-y-2 text-xs leading-relaxed">
                        <div>
                          <span className="font-mono-tech text-[10px] text-red-300/80 uppercase">
                            Препарат / Вакцина:{' '}
                          </span>
                          <span className="font-semibold text-white">
                            {activePerson.experimentLog.vaccineCode}
                          </span>
                        </div>
                        <div>
                          <span className="font-mono-tech text-[10px] text-slate-400 uppercase">
                            Суть опыта:{' '}
                          </span>
                          <span className="text-slate-200">
                            {activePerson.experimentLog.experimentProtocol}
                          </span>
                        </div>
                        <div>
                          <span className="font-mono-tech text-[10px] text-slate-400 uppercase">
                            Дозировка и метод:{' '}
                          </span>
                          <span className="text-slate-300">
                            {activePerson.experimentLog.dosageAndMethod}
                          </span>
                        </div>
                        <div>
                          <span className="font-mono-tech text-[10px] text-lime-300/80 uppercase">
                            Клинический исход:{' '}
                          </span>
                          <span className="text-lime-100/90">
                            {activePerson.experimentLog.clinicalOutcome}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {(activePerson.linkedAudioIds.length > 0 ||
                    activePerson.linkedPhotoIds.length > 0) && (
                    <div className="border-t border-slate-800 pt-4">
                      {attachedRealAudio.length > 0 && (
                        <div className="mb-4 space-y-2.5">
                          <div className="font-mono-tech flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 uppercase">
                            <Headphones className="h-3.5 w-3.5" />
                            <span>Прикреплённая аудиозапись дела</span>
                          </div>
                          {attachedRealAudio.map((audio) => (
                            <div
                              key={audio.id}
                              className="rounded border border-emerald-500/35 bg-black/50 p-3.5"
                            >
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono-tech text-xs font-semibold text-emerald-300">
                                  {audio.code} — {audio.title}
                                </span>
                                <span className="font-mono-tech text-[10px] text-slate-400">
                                  {audio.signalQuality}
                                </span>
                              </div>
                              <audio
                                key={audio.audioUrl}
                                controls
                                preload="metadata"
                                src={resolveSrc(audio.audioUrl)}
                                className="h-10 w-full"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="font-mono-tech mb-2.5 text-[11px] text-slate-400 uppercase">
                        Связанные записи и снимки
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {activePerson.linkedAudioIds.map((audioId) => {
                          const audioObj = audioLogs.find((a) => a.id === audioId);
                          return (
                            <button
                              key={audioId}
                              onClick={() => onOpenAudio(audioId)}
                              className="inline-flex cursor-pointer items-center gap-2 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono-tech text-xs text-emerald-300 transition-colors hover:bg-emerald-500/20"
                            >
                              <Headphones className="h-3.5 w-3.5" />
                              <span>
                                {audioObj ? `${audioObj.code} — ${audioObj.title}` : audioId}
                              </span>
                            </button>
                          );
                        })}
                        {activePerson.linkedPhotoIds
                          .filter(
                            (photoId) =>
                              !hideSpoilers || ALLOWED_MINIMAL_PHOTO_IDS.has(photoId)
                          )
                          .map((photoId) => {
                            const photoObj = photos.find((ph) => ph.id === photoId);
                            return (
                              <button
                                key={photoId}
                                onClick={() => onOpenPhoto(photoId)}
                                className="inline-flex cursor-pointer items-center gap-2 rounded border border-slate-700 bg-slate-800/70 px-3 py-2 font-mono-tech text-xs text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                                <span>{photoObj ? `Снимок: ${photoObj.filename}` : photoId}</span>
                              </button>
                            );
                          })}
                        {activePerson.id === 'person-1332' && onOpenRegistry && (
                          <button
                            onClick={onOpenRegistry}
                            className="inline-flex cursor-pointer items-center gap-2 rounded border border-amber-500/45 bg-amber-500/10 px-3 py-2 font-mono-tech text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20"
                          >
                            <FolderLock className="h-3.5 w-3.5" />
                            <span>К сводному реестру</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {activePerson.id === 'person-1332' &&
                    activePerson.linkedAudioIds.length === 0 &&
                    activePerson.linkedPhotoIds.length === 0 &&
                    onOpenRegistry && (
                      <div className="border-t border-slate-800 pt-4">
                        <button
                          onClick={onOpenRegistry}
                          className="inline-flex cursor-pointer items-center gap-2 rounded border border-amber-500/45 bg-amber-500/10 px-3 py-2 font-mono-tech text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20"
                        >
                          <FolderLock className="h-3.5 w-3.5" />
                          <span>К сводному реестру</span>
                        </button>
                      </div>
                    )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
