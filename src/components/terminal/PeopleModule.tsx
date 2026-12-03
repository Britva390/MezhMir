import { useMemo, useState } from 'react';
import { Search, User, Headphones, Image as ImageIcon, MapPin, Biohazard, FileText } from 'lucide-react';
import { PersonDossier, PersonStatus } from '../../config/terminalData';

interface PeopleModuleProps {
  people: PersonDossier[];
  selectedId: string;
  onSelectPerson: (id: string) => void;
  onOpenAudio: (audioId: string) => void;
  onOpenPhoto: (photoId: string) => void;
}

const STATUS_STYLE: Record<PersonStatus, string> = {
  'ЖИВ / АКТИВЕН': 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  'ПОД НАБЛЮДЕНИЕМ': 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  'ПРОПАЛ БЕЗ ВЕСТИ': 'border-red-500/40 bg-red-500/15 text-red-300',
  'ПОГИБ / RPK': 'border-slate-500/40 bg-slate-500/15 text-slate-300',
};

export function PeopleModule({
  people,
  selectedId,
  onSelectPerson,
  onOpenAudio,
  onOpenPhoto,
}: PeopleModuleProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PersonStatus>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((p) => {
      const okStatus = statusFilter === 'all' || p.status === statusFilter;
      const okQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.callsign.toLowerCase().includes(q) ||
        p.faction.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q);
      return okStatus && okQuery;
    });
  }, [people, query, statusFilter]);

  const activePerson =
    people.find((p) => p.id === selectedId) ?? filtered[0] ?? people[0];

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('data:') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  return (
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
              placeholder="Поиск по ФИО, позывному, ГП..."
              className="font-mono-tech w-full rounded border border-slate-800 bg-black/50 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {(['all', 'ЖИВ / АКТИВЕН', 'ПОД НАБЛЮДЕНИЕМ', 'ПРОПАЛ БЕЗ ВЕСТИ'] as const).map(
              (st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`cursor-pointer rounded px-2.5 py-1 font-mono-tech text-[10px] uppercase transition-colors ${
                    statusFilter === st
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st === 'all' ? `Все (${people.length})` : st}
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-2">
          {filtered.length === 0 ? (
            <div className="rounded border border-slate-800 bg-[#0a0f14] p-6 text-center font-mono-tech text-xs text-slate-500">
              Досье по запросу не найдены.
            </div>
          ) : (
            filtered.map((person) => {
              const selected = activePerson?.id === person.id;
              return (
                <button
                  key={person.id}
                  onClick={() => onSelectPerson(person.id)}
                  className={`flex w-full cursor-pointer items-center gap-3.5 rounded border p-3 text-left transition-all ${
                    selected
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-slate-800 bg-[#0a0f14] hover:border-slate-700 hover:bg-[#0e151c]'
                  }`}
                >
                  <img
                    src={resolveSrc(person.photo)}
                    alt={person.name}
                    className="h-14 w-14 shrink-0 rounded border border-slate-700 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[10px] text-emerald-400">
                        {person.code} · «{person.callsign}»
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
                    <div className="truncate text-xs text-slate-400">{person.faction}</div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Dossier View */}
      {activePerson && (
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-5 border-b border-slate-800 pb-5 sm:flex-row">
            <div className="relative h-44 w-full shrink-0 overflow-hidden rounded border border-slate-700 bg-black sm:h-48 sm:w-40">
              <img
                src={resolveSrc(activePerson.photo)}
                alt={activePerson.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute right-1.5 bottom-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-300">
                {activePerson.code}
              </div>
            </div>

            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech text-xs text-emerald-400 uppercase">
                  ЛИЧНОЕ ДЕЛО // ПОЗЫВНОЙ «{activePerson.callsign}»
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
                {activePerson.name}
              </h3>

              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                <div className="rounded border border-slate-800/80 bg-black/30 px-3 py-2">
                  <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                    Фракция / Принадлежность
                  </div>
                  <div className="mt-0.5 font-medium text-slate-200">{activePerson.faction}</div>
                </div>
                <div className="rounded border border-slate-800/80 bg-black/30 px-3 py-2">
                  <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                    Должность / Возраст
                  </div>
                  <div className="mt-0.5 font-medium text-slate-200">
                    {activePerson.role} ({activePerson.age} лет)
                  </div>
                </div>
                <div className="rounded border border-slate-800/80 bg-black/30 px-3 py-2">
                  <div className="font-mono-tech flex items-center gap-1 text-[10px] text-slate-500 uppercase">
                    <MapPin className="h-3 w-3 text-emerald-400" />
                    <span>Последняя фиксация</span>
                  </div>
                  <div className="mt-0.5 font-medium text-slate-200">{activePerson.lastSeen}</div>
                </div>
                <div className="rounded border border-slate-800/80 bg-black/30 px-3 py-2">
                  <div className="font-mono-tech flex items-center gap-1 text-[10px] text-slate-500 uppercase">
                    <Biohazard className="h-3 w-3 text-amber-400" />
                    <span>Риск заражения</span>
                  </div>
                  <div className="mt-0.5 font-medium text-slate-200">
                    {activePerson.infectionRisk}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Biography & Scientist Note */}
          <div className="mt-5 space-y-4">
            <div>
              <div className="font-mono-tech mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-400 uppercase">
                <User className="h-3.5 w-3.5" />
                <span>Биографическая справка</span>
              </div>
              <p className="text-sm leading-relaxed text-slate-300">{activePerson.bio}</p>
            </div>

            <div className="rounded border border-amber-500/25 bg-amber-500/5 p-4">
              <div className="font-mono-tech mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-300 uppercase">
                <FileText className="h-3.5 w-3.5" />
                <span>Заметка учёного (Д-р Ковалёв)</span>
              </div>
              <p className="text-sm leading-relaxed text-amber-100/85">
                {activePerson.scientistNote}
              </p>
            </div>

            {/* Linked Media */}
            {(activePerson.linkedAudioIds.length > 0 || activePerson.linkedPhotoIds.length > 0) && (
              <div className="border-t border-slate-800 pt-4">
                <div className="font-mono-tech mb-2.5 text-[11px] text-slate-400 uppercase">
                  Привязанные материалы архива
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {activePerson.linkedAudioIds.map((audioId) => (
                    <button
                      key={audioId}
                      onClick={() => onOpenAudio(audioId)}
                      className="inline-flex cursor-pointer items-center gap-2 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono-tech text-xs text-emerald-300 transition-colors hover:bg-emerald-500/20"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      <span>Открыть аудиозапись ({audioId})</span>
                    </button>
                  ))}
                  {activePerson.linkedPhotoIds.map((photoId) => (
                    <button
                      key={photoId}
                      onClick={() => onOpenPhoto(photoId)}
                      className="inline-flex cursor-pointer items-center gap-2 rounded border border-slate-700 bg-slate-800/70 px-3 py-2 font-mono-tech text-xs text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>Открыть фото ({photoId})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
