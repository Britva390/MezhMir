import { useEffect, useState } from 'react';
import {
  Users,
  Headphones,
  Image as ImageIcon,
  FileText,
  Lock,
  Plus,
  FolderOpen,
  Biohazard,
  RotateCcw,
} from 'lucide-react';
import {
  AUDIO_LOGS,
  AudioLog,
  DossierCategory,
  PEOPLE_DOSSIERS,
  PersonDossier,
  PHOTO_ARCHIVE,
  PhotoRecord,
  TERMINAL_CONFIG,
  TERMINAL_DOCUMENTS,
  TerminalDocument,
} from '../../config/terminalData';
import { PeopleModule } from './PeopleModule';
import { AudioModule } from './AudioModule';
import { PhotosModule } from './PhotosModule';
import { DocsModule } from './DocsModule';
import { DraftBuilderModal } from './DraftBuilderModal';

type AppTab = 'people' | 'audio' | 'photos' | 'docs';

interface DesktopOSProps {
  onLock: () => void;
}

const STORAGE_KEYS = {
  people: 'mezhmer_draft_people',
  audio: 'mezhmer_draft_audio',
  photos: 'mezhmer_draft_photos',
  docs: 'mezhmer_draft_docs',
};

const UNLOCK_STORAGE_KEY = 'mezhmer_unlocked_sections';

function loadDrafts<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

interface UnlockState {
  audio: boolean;
  staff: boolean;
  patients: boolean;
  special: boolean;
  docs: boolean;
}

function loadUnlockState(): UnlockState {
  if (!TERMINAL_CONFIG.requirePasswords) {
    return { audio: true, staff: true, patients: true, special: true, docs: true };
  }
  try {
    const raw = sessionStorage.getItem(UNLOCK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UnlockState>;
      return {
        audio: Boolean(parsed.audio),
        staff: Boolean(parsed.staff),
        patients: Boolean(parsed.patients),
        special: Boolean(parsed.special),
        docs: Boolean(parsed.docs),
      };
    }
  } catch {
    // ignore
  }
  return { audio: false, staff: false, patients: false, special: false, docs: false };
}

export function DesktopOS({ onLock }: DesktopOSProps) {
  const [activeTab, setActiveTab] = useState<AppTab>('people');
  const [dossierCategory, setDossierCategory] = useState<DossierCategory>('special');
  const [selectedPersonId, setSelectedPersonId] = useState(PEOPLE_DOSSIERS[0].id);
  const [selectedAudioId, setSelectedAudioId] = useState(AUDIO_LOGS[0].id);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState(TERMINAL_DOCUMENTS[0].id);
  const [draftModalOpen, setDraftModalOpen] = useState(false);

  const [unlocks, setUnlocks] = useState<UnlockState>(loadUnlockState);

  const [draftPeople, setDraftPeople] = useState<PersonDossier[]>(() =>
    loadDrafts<PersonDossier>(STORAGE_KEYS.people)
  );
  const [draftAudio, setDraftAudio] = useState<AudioLog[]>(() =>
    loadDrafts<AudioLog>(STORAGE_KEYS.audio)
  );
  const [draftPhotos, setDraftPhotos] = useState<PhotoRecord[]>(() =>
    loadDrafts<PhotoRecord>(STORAGE_KEYS.photos)
  );
  const [draftDocs, setDraftDocs] = useState<TerminalDocument[]>(() =>
    loadDrafts<TerminalDocument>(STORAGE_KEYS.docs)
  );

  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const t = setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const updateUnlock = (key: keyof UnlockState, val: boolean) => {
    setUnlocks((prev) => {
      const next = { ...prev, [key]: val };
      try {
        sessionStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleLockAll = () => {
    try {
      sessionStorage.removeItem(UNLOCK_STORAGE_KEY);
    } catch {
      // ignore
    }
    onLock();
  };

  const allPeople = [...PEOPLE_DOSSIERS, ...draftPeople];
  const allAudio = [...AUDIO_LOGS, ...draftAudio];
  const allPhotos = [...PHOTO_ARCHIVE, ...draftPhotos];
  const allDocs = [...TERMINAL_DOCUMENTS, ...draftDocs];

  const hasAnyDrafts =
    draftPeople.length + draftAudio.length + draftPhotos.length + draftDocs.length > 0;

  const handleAddPerson = (item: PersonDossier) => {
    const next = [...draftPeople, item];
    setDraftPeople(next);
    localStorage.setItem(STORAGE_KEYS.people, JSON.stringify(next));
    setDossierCategory(item.category);
    setSelectedPersonId(item.id);
    setActiveTab('people');
  };

  const handleAddAudio = (item: AudioLog) => {
    const next = [...draftAudio, item];
    setDraftAudio(next);
    localStorage.setItem(STORAGE_KEYS.audio, JSON.stringify(next));
    setSelectedAudioId(item.id);
    setActiveTab('audio');
  };

  const handleAddPhoto = (item: PhotoRecord) => {
    const next = [...draftPhotos, item];
    setDraftPhotos(next);
    localStorage.setItem(STORAGE_KEYS.photos, JSON.stringify(next));
    setSelectedPhotoId(item.id);
    setActiveTab('photos');
  };

  const handleAddDoc = (item: TerminalDocument) => {
    const next = [...draftDocs, item];
    setDraftDocs(next);
    localStorage.setItem(STORAGE_KEYS.docs, JSON.stringify(next));
    setSelectedDocId(item.id);
    setActiveTab('docs');
  };

  const resetDrafts = () => {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    setDraftPeople([]);
    setDraftAudio([]);
    setDraftPhotos([]);
    setDraftDocs([]);
  };

  const openPersonById = (personId: string) => {
    const target = allPeople.find((p) => p.id === personId);
    if (target) {
      setDossierCategory(target.category);
      setSelectedPersonId(target.id);
    }
    setActiveTab('people');
  };

  const navItems: {
    id: AppTab;
    label: string;
    badge: string;
    locked?: boolean;
    icon: typeof Users;
  }[] = [
    {
      id: 'people',
      label: 'Досье',
      badge: `${allPeople.length} об.`,
      locked: !unlocks.staff && !unlocks.patients && !unlocks.special,
      icon: Users,
    },
    {
      id: 'audio',
      label: 'Аудиозаписи',
      badge: unlocks.audio ? `${allAudio.length}` : 'LOCK',
      locked: !unlocks.audio,
      icon: Headphones,
    },
    {
      id: 'photos',
      label: 'Фотоархив',
      badge: `${allPhotos.length}`,
      icon: ImageIcon,
    },
    {
      id: 'docs',
      label: 'Документы',
      badge: unlocks.docs ? `${allDocs.length}` : 'LOCK',
      locked: !unlocks.docs,
      icon: FileText,
    },
  ];

  return (
    <div className="relative flex min-h-screen flex-col bg-[#06080a] text-slate-200">
      <div className="lab-grid pointer-events-none fixed inset-0 opacity-45" />
      <div className="crt-scanlines pointer-events-none fixed inset-0 opacity-60" />

      {/* Top OS Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#080c10]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
              <Biohazard className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold tracking-wider text-white uppercase">
                  {TERMINAL_CONFIG.workstationName}
                </span>
                <span className="hidden rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-emerald-300 sm:inline-block">
                  СЕССИЯ ОТКРЫТА
                </span>
              </div>
              <div className="font-mono-tech text-[10px] text-slate-400">
                {TERMINAL_CONFIG.operatorName} · {TERMINAL_CONFIG.sector}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded border border-slate-800 bg-black/40 px-3 py-1.5 font-mono-tech text-xs text-slate-300 md:flex">
              <span className="phosphor-dot h-2 w-2 rounded-full bg-emerald-400" />
              <span>{clock}</span>
            </div>

            <button
              onClick={() => setDraftModalOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-mono-tech text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Набросок / Добавить</span>
            </button>

            {hasAnyDrafts && (
              <button
                onClick={resetDrafts}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 font-mono-tech text-[11px] text-slate-300 hover:text-white"
                title="Удалить локальные черновики"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Сброс черновиков</span>
              </button>
            )}

            {TERMINAL_CONFIG.requirePasswords ? (
              <button
                onClick={handleLockAll}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-mono-tech text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Заблокировать</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 font-mono-tech text-[11px] text-amber-300">
                <span>ТЕСТ: БЕЗ ПАРОЛЕЙ</span>
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main OS Workspace */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row">
        {/* Left File Tree & App Switcher */}
        <aside className="w-full shrink-0 lg:w-64">
          <div className="rounded border border-slate-800 bg-[#0a0f14] p-3">
            <div className="mb-2.5 flex items-center gap-2 border-b border-slate-800 pb-2 font-mono-tech text-[11px] text-slate-400 uppercase">
              <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
              <span>/mnt/gagarin_db</span>
            </div>

            <nav className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-3 py-2.5 text-left text-xs font-medium transition-all ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                        : 'border-transparent bg-black/25 text-slate-400 hover:border-slate-800 hover:bg-white/[0.03] hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 ${active ? 'text-emerald-400' : 'text-slate-500'}`}
                      />
                      <span>{item.label}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-tech text-[10px] ${
                        item.locked
                          ? 'bg-red-500/15 text-red-300'
                          : 'bg-black/50 text-slate-300'
                      }`}
                    >
                      {item.locked && <Lock className="h-2.5 w-2.5" />}
                      <span>{item.badge}</span>
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Docs Shortcut (masked while locked) */}
            <div className="mt-4 hidden border-t border-slate-800 pt-3 lg:block">
              <div className="font-mono-tech mb-2 text-[10px] tracking-wider text-slate-500 uppercase">
                Быстрый доступ к документам
              </div>
              {!unlocks.docs ? (
                <button
                  onClick={() => setActiveTab('docs')}
                  className="flex w-full cursor-pointer items-center gap-2 rounded border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-left font-mono-tech text-[11px] text-red-300 transition-colors hover:bg-red-500/20"
                >
                  <Lock className="h-3 w-3 shrink-0" />
                  <span className="truncate">ЗАШИФРОВАНО [CMD / ПАРОЛЬ]</span>
                </button>
              ) : (
                <div className="space-y-1">
                  {allDocs.map((doc) => (
                    <button
                      key={doc.id}
                      onClick={() => {
                        setSelectedDocId(doc.id);
                        setActiveTab('docs');
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 truncate rounded px-2 py-1.5 text-left font-mono-tech text-[11px] text-slate-400 transition-colors hover:bg-white/5 hover:text-emerald-300"
                    >
                      <span className="h-1 w-1 shrink-0 rounded-full bg-emerald-500" />
                      <span className="truncate">{doc.filename}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sector Status Mini-widget */}
          <div className="mt-4 hidden rounded border border-slate-800 bg-[#0a0f14] p-3.5 font-mono-tech text-[11px] lg:block">
            <div className="text-emerald-400 uppercase">СТАТУС ШИФРОВАНИЯ</div>
            <div className="mt-2 space-y-1.5 text-slate-400">
              <div className="flex justify-between">
                <span>Персонал:</span>
                <span className={unlocks.staff ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.staff ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Пациенты:</span>
                <span className={unlocks.patients ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.patients ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Особые (1332):</span>
                <span className={unlocks.special ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.special ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Аудиозаписи:</span>
                <span className={unlocks.audio ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.audio ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Документы:</span>
                <span className={unlocks.docs ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.docs ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Active Module Content */}
        <main className="min-w-0 flex-1">
          {activeTab === 'people' && (
            <PeopleModule
              people={allPeople}
              audioLogs={allAudio}
              photos={allPhotos}
              selectedId={selectedPersonId}
              activeCategory={dossierCategory}
              unlockedCategories={{
                staff: unlocks.staff,
                patients: unlocks.patients,
                special: unlocks.special,
              }}
              onChangeCategory={(cat) => setDossierCategory(cat)}
              onUnlockCategory={(cat) => updateUnlock(cat, true)}
              onLockCategory={(cat) => updateUnlock(cat, false)}
              onSelectPerson={(id) => setSelectedPersonId(id)}
              onOpenAudio={(audioId) => {
                setSelectedAudioId(audioId);
                setActiveTab('audio');
              }}
              onOpenPhoto={(photoId) => {
                setSelectedPhotoId(photoId);
                setActiveTab('photos');
              }}
            />
          )}

          {activeTab === 'audio' && (
            <AudioModule
              logs={allAudio}
              selectedId={selectedAudioId}
              isUnlocked={unlocks.audio}
              onUnlock={() => updateUnlock('audio', true)}
              onLock={() => updateUnlock('audio', false)}
              onSelectLog={(id) => setSelectedAudioId(id)}
              onOpenPerson={openPersonById}
            />
          )}

          {activeTab === 'photos' && (
            <PhotosModule
              photos={allPhotos}
              initialPhotoId={selectedPhotoId}
              onOpenPerson={openPersonById}
            />
          )}

          {activeTab === 'docs' && (
            <DocsModule
              docs={allDocs}
              selectedDocId={selectedDocId}
              isUnlocked={unlocks.docs}
              onUnlock={() => updateUnlock('docs', true)}
              onLock={() => updateUnlock('docs', false)}
              onSelectDoc={(id) => setSelectedDocId(id)}
            />
          )}
        </main>
      </div>

      <DraftBuilderModal
        open={draftModalOpen}
        onClose={() => setDraftModalOpen(false)}
        onAddPerson={handleAddPerson}
        onAddAudio={handleAddAudio}
        onAddPhoto={handleAddPhoto}
        onAddDoc={handleAddDoc}
      />
    </div>
  );
}
