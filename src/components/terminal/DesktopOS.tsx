import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  Headphones,
  Image as ImageIcon,
  FileText,
  FolderOpen,
  ShieldAlert,
  FolderLock,
  Map as MapIcon,
  Package,
  Menu,
  X,
  Search,
  Radio,
  BookOpen,
  Volume2,
  VolumeX,
  Palette,
} from 'lucide-react';
import { DossierCategory, TERMINAL_CONFIG } from '../../config/terminalData';
import { STATIC_LORE } from '../../data/staticLore';
import { tapeSynth } from '../../utils/tapeSynth';
import { applyPdaTheme, getSavedPdaTheme, PdaThemeId } from '../../utils/pdaTheme';
import { PeopleModule } from './PeopleModule';
import { AudioModule } from './AudioModule';
import { PhotosModule } from './PhotosModule';
import { DocsModule } from './DocsModule';
import { GlobalSearchModal, SearchDestination } from './GlobalSearchModal';
import { ThemePickerModal } from './ThemePickerModal';
import { ErrorBoundary } from './ErrorBoundary';
import { StagBrandLogo } from './StagBrandLogo';

const ClassificationModule = lazy(() =>
  import('./ClassificationModule').then((m) => ({ default: m.ClassificationModule }))
);
const ArchiveRegistryModule = lazy(() =>
  import('./ArchiveRegistryModule').then((m) => ({ default: m.ArchiveRegistryModule }))
);
const IslandFactionsModule = lazy(() =>
  import('./IslandFactionsModule').then((m) => ({ default: m.IslandFactionsModule }))
);
const StashesModule = lazy(() =>
  import('./StashesModule').then((m) => ({ default: m.StashesModule }))
);
const RadioFeedModule = lazy(() =>
  import('./RadioFeedModule').then((m) => ({ default: m.RadioFeedModule }))
);
const RulesAndHelpModule = lazy(() =>
  import('./RulesAndHelpModule').then((m) => ({ default: m.RulesAndHelpModule }))
);

type AppTab =
  | 'people'
  | 'audio'
  | 'photos'
  | 'docs'
  | 'classification'
  | 'registry'
  | 'island'
  | 'stashes'
  | 'radio'
  | 'help';

export function DesktopOS() {
  const [activeTab, setActiveTab] = useState<AppTab>('people');
  const [dossierCategory, setDossierCategory] = useState<DossierCategory>('special');
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [selectedAudioId, setSelectedAudioId] = useState('');
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [jumpStashId, setJumpStashId] = useState<string | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [tabScanKey, setTabScanKey] = useState(0);
  const [pdaTheme, setPdaTheme] = useState<PdaThemeId>(() => getSavedPdaTheme());
  const [soundMuted, setSoundMutedState] = useState(() => tapeSynth.isSoundMuted());

  const lastTabSoundAtRef = useRef(0);

  const handleSelectPdaTheme = (next: PdaThemeId) => {
    applyPdaTheme(next);
    setPdaTheme(next);
  };

  const switchTab = (next: AppTab) => {
    lastTabSoundAtRef.current = Date.now();
    tapeSynth.playTabSwitch();
    setActiveTab(next);
    setTabScanKey((k) => k + 1);
  };

  const handleGlobalUiTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const btn = target.closest('button, [role="tab"]') as HTMLButtonElement | null;
    if (!btn || btn.disabled) return;
    if (btn.dataset.soundToggle === '1') return;
    if (Date.now() - lastTabSoundAtRef.current < 90) return;
    tapeSynth.playClick(740);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleSoundMute = () => {
    const next = !soundMuted;
    tapeSynth.setSoundMuted(next);
    setSoundMutedState(next);
  };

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

  const allPeople = useMemo(
    () => [...STATIC_LORE.special, ...STATIC_LORE.patients, ...STATIC_LORE.staff],
    []
  );
  const allAudio = STATIC_LORE.audio;
  const allPhotos = STATIC_LORE.photos;
  const allDocs = STATIC_LORE.docs;

  const openPersonById = (personId: string) => {
    const target = allPeople.find((p) => p.id === personId);
    if (target) {
      setDossierCategory(target.category);
      setSelectedPersonId(target.id);
    }
    switchTab('people');
  };

  const handleSearchNavigate = (dest: SearchDestination) => {
    switch (dest.type) {
      case 'person':
        openPersonById(dest.personId);
        break;
      case 'audio':
        setSelectedAudioId(dest.audioId);
        switchTab('audio');
        break;
      case 'photo':
        setSelectedPhotoId(dest.photoId);
        switchTab('photos');
        break;
      case 'doc':
        setSelectedDocId(dest.docId);
        switchTab('docs');
        break;
      case 'registry':
        switchTab('registry');
        break;
      case 'island':
        switchTab('island');
        break;
      case 'stash':
        setJumpStashId(dest.stashId);
        switchTab('stashes');
        break;
      case 'help':
        switchTab('help');
        break;
    }
  };

  const navItems: {
    id: AppTab;
    label: string;
    badge: string;
    icon: typeof Users;
  }[] = [
    {
      id: 'people',
      label: 'Досье',
      badge: `${allPeople.length} об.`,
      icon: Users,
    },
    {
      id: 'audio',
      label: 'Аудиозаписи',
      badge: `${allAudio.length}`,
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
      badge: `${allDocs.length}`,
      icon: FileText,
    },
    {
      id: 'classification',
      label: 'Классификация / S.T.A.G.',
      badge: 'BIO-STD',
      icon: ShieldAlert,
    },
    {
      id: 'registry',
      label: 'Сводный реестр',
      badge: 'ДАМП-09',
      icon: FolderLock,
    },
    {
      id: 'island',
      label: 'Карта и группировки',
      badge: `${STATIC_LORE.islandFactions.length} ГРП`,
      icon: MapIcon,
    },
    {
      id: 'stashes',
      label: 'Схроны',
      badge: `${STATIC_LORE.stashes.length}/${STATIC_LORE.stashes.length}`,
      icon: Package,
    },
    {
      id: 'radio',
      label: 'Радиоэфир',
      badge: 'АРХИВ',
      icon: Radio,
    },
    {
      id: 'help',
      label: 'Памятка и правила',
      badge: 'INFO',
      icon: BookOpen,
    },
  ];

  return (
    <div
      onClickCapture={handleGlobalUiTap}
      className="relative flex min-h-screen flex-col bg-[#06080a] text-slate-200"
    >
      <div className="lab-grid pointer-events-none fixed inset-0 opacity-45" />
      <div className="crt-scanlines pointer-events-none fixed inset-0 opacity-50" />

      {/* Top OS Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#080c10]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden sm:gap-3.5">
            <StagBrandLogo className="h-7 w-auto shrink-0 sm:h-8" />
            <div className="hidden h-7 w-px shrink-0 bg-slate-800 sm:block" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-display truncate text-xs font-bold tracking-wider text-white uppercase sm:text-base">
                  <span className="sm:hidden">АРМ-04</span>
                  <span className="hidden sm:inline">{TERMINAL_CONFIG.workstationName}</span>
                </span>
              </div>
              <div className="font-mono-tech hidden truncate text-[10px] text-slate-400 sm:block">
                {TERMINAL_CONFIG.operatorName} · {TERMINAL_CONFIG.sector}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="Глобальный поиск по архиву (Ctrl+K)"
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/40 px-2 py-1 font-mono-tech text-[11px] text-slate-300 transition-colors hover:border-emerald-500/60 hover:text-emerald-300 lg:hidden"
            >
              <Search className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Поиск</span>
            </button>

            <button
              type="button"
              onClick={() => setThemeOpen(true)}
              title="Выбрать стиль оформления КПК"
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/40 px-2 py-1 font-mono-tech text-[11px] text-slate-300 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 sm:px-2.5 sm:py-1.5"
            >
              <Palette className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden md:inline">Стиль</span>
            </button>

            <button
              type="button"
              data-sound-toggle="1"
              onClick={toggleSoundMute}
              title={soundMuted ? 'Включить звуки КПК' : 'Отключить звуки КПК'}
              className={`inline-flex cursor-pointer items-center justify-center rounded border p-1.5 transition-colors ${
                soundMuted
                  ? 'border-red-500/40 bg-red-500/10 text-red-300'
                  : 'border-slate-700 bg-black/40 text-slate-300 hover:border-emerald-500/60 hover:text-emerald-300'
              }`}
            >
              {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>

            <div className="hidden items-center gap-2 rounded border border-slate-800 bg-black/40 px-2.5 py-1.5 font-mono-tech text-xs text-slate-300 md:flex">
              <span className="phosphor-dot h-2 w-2 rounded-full bg-emerald-400" />
              <span>{clock}</span>
            </div>

            <span className="hidden rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 font-mono-tech text-[10px] font-bold text-emerald-300 uppercase sm:inline-flex">
              {TERMINAL_CONFIG.clearanceLevel}
            </span>
          </div>
        </div>

        {/* Mobile / Tablet Quick Horizontal Section Strip */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-slate-800/80 bg-[#070a0e] px-3 py-2 lg:hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => switchTab(item.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-tech text-[11px] font-medium transition-all ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/20 text-white'
                    : 'border-slate-800 bg-black/50 text-slate-300'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${active ? 'text-emerald-400' : 'text-slate-400'}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main OS Workspace */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-3 py-4 pb-24 sm:px-6 sm:py-5 lg:flex-row lg:pb-6">
        {/* Desktop Left Navigation Dock */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title="Глобальный поиск по архиву (Ctrl+K)"
            className="mb-3 flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0a0f14] px-3 py-2.5 text-left font-mono-tech text-xs text-slate-400 transition-colors hover:border-emerald-500/60 hover:text-emerald-200"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-emerald-400" />
              <span>Поиск по архиву...</span>
            </span>
            <kbd className="rounded border border-slate-700 bg-black/60 px-1.5 py-0.5 text-[10px] text-slate-500">
              Ctrl+K
            </kbd>
          </button>

          <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-3">
            <div className="mb-2.5 flex items-center justify-between border-b border-slate-800 pb-2 font-mono-tech text-[10px] tracking-wider text-slate-400 uppercase">
              <span className="flex items-center gap-1.5">
                <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
                <span>Директории АРМ</span>
              </span>
              <span>/mnt/stag_db</span>
            </div>

            <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => switchTab(item.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-3 py-2.5 text-left text-xs font-medium transition-all ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                        : 'border-transparent bg-black/25 text-slate-400 hover:border-slate-800 hover:bg-white/[0.03] hover:text-slate-200'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-black/50 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-300">
                      {item.badge}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Docs Shortcut */}
            <div className="mt-4 hidden border-t border-slate-800 pt-3 lg:block">
              <div className="font-mono-tech mb-2 text-[10px] tracking-wider text-slate-500 uppercase">
                Быстрый доступ к документам
              </div>
              <div className="space-y-1">
                {allDocs.map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => {
                      setSelectedDocId(doc.id);
                      switchTab('docs');
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 truncate rounded px-2 py-1.5 text-left font-mono-tech text-[11px] text-slate-400 transition-colors hover:bg-white/5 hover:text-emerald-300"
                  >
                    <span className="h-1 w-1 shrink-0 rounded-full bg-emerald-500" />
                    <span className="truncate">{doc.filename}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Archive Status Mini-widget */}
          <div className="mt-4 hidden rounded border border-slate-800 bg-[#0a0f14] p-3.5 font-mono-tech text-[11px] lg:block">
            <div className="text-emerald-400 uppercase">СТАТУС АРХИВА</div>
            <div className="mt-2 space-y-1.5 text-slate-400">
              <div className="flex justify-between">
                <span>Персонал:</span>
                <span className="text-emerald-400">{STATIC_LORE.staff.length} ДЕЛ</span>
              </div>
              <div className="flex justify-between">
                <span>Пациенты:</span>
                <span className="text-emerald-400">{STATIC_LORE.patients.length} ДЕЛ</span>
              </div>
              <div className="flex justify-between">
                <span>Особые (1332):</span>
                <span className="text-emerald-400">{STATIC_LORE.special.length} ОБ.</span>
              </div>
              <div className="flex justify-between">
                <span>Аудиозаписи:</span>
                <span className="text-emerald-400">{STATIC_LORE.audio.length} ЗАП.</span>
              </div>
              <div className="flex justify-between">
                <span>Фотоархив:</span>
                <span className="text-emerald-400">{STATIC_LORE.photos.length} КАДР.</span>
              </div>
              <div className="flex justify-between">
                <span>Документы:</span>
                <span className="text-emerald-400">{STATIC_LORE.docs.length} ФАЙЛ.</span>
              </div>
              <div className="flex justify-between">
                <span>Квантовые опыты:</span>
                <span className="text-emerald-400">
                  {STATIC_LORE.quantum.experiments.length} ПРОТ.
                </span>
              </div>
              <div className="flex justify-between">
                <span>Карта / ГРП:</span>
                <span className="text-emerald-400">{STATIC_LORE.islandFactions.length} ГРП</span>
              </div>
              <div className="flex justify-between">
                <span>Схроны:</span>
                <span className="text-emerald-400">
                  {STATIC_LORE.stashes.length}/{STATIC_LORE.stashes.length}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Active Module Content */}
        <main className="relative min-w-0 flex-1 space-y-4">
          {tabScanKey > 0 && (
            <div
              key={tabScanKey}
              aria-hidden="true"
              className="stag-tab-scan pointer-events-none absolute inset-x-0 top-0 z-30 h-16 bg-gradient-to-b from-emerald-400/20 via-emerald-400/5 to-transparent"
            />
          )}

          {activeTab === 'people' && (
            <PeopleModule
              people={allPeople}
              audioLogs={allAudio}
              photos={allPhotos}
              selectedId={selectedPersonId}
              activeCategory={dossierCategory}
              onChangeCategory={(cat) => setDossierCategory(cat)}
              onSelectPerson={(id) => setSelectedPersonId(id)}
              onOpenAudio={(audioId) => {
                setSelectedAudioId(audioId);
                switchTab('audio');
              }}
              onOpenPhoto={(photoId) => {
                setSelectedPhotoId(photoId);
                switchTab('photos');
              }}
              onOpenRegistry={() => switchTab('registry')}
            />
          )}

          {activeTab === 'audio' && (
            <AudioModule
              logs={allAudio}
              selectedId={selectedAudioId}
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
              onSelectDoc={(id) => setSelectedDocId(id)}
            />
          )}

          <ErrorBoundary moduleName={`Раздел «${activeTab}»`}>
            <Suspense
              fallback={
                <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-8 text-center font-mono-tech text-xs text-slate-400">
                  Загрузка модуля терминала...
                </div>
              }
            >
              {activeTab === 'classification' && (
                <ClassificationModule onOpenPerson={openPersonById} />
              )}

              {activeTab === 'registry' && (
                <ArchiveRegistryModule onOpenPerson={openPersonById} />
              )}

              {activeTab === 'island' && (
                <IslandFactionsModule
                  onJumpToStash={(stashId) => {
                    setJumpStashId(stashId);
                    switchTab('stashes');
                  }}
                />
              )}

              {activeTab === 'stashes' && <StashesModule initialStashId={jumpStashId} />}

              {activeTab === 'radio' && <RadioFeedModule />}

              {activeTab === 'help' && <RulesAndHelpModule />}
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-[#080c10]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-5">
          {[
            { id: 'people' as AppTab, label: 'Досье', icon: Users },
            { id: 'island' as AppTab, label: 'Карта', icon: MapIcon },
            { id: 'stashes' as AppTab, label: 'Схроны', icon: Package },
            { id: 'radio' as AppTab, label: 'Радио', icon: Radio },
          ].map((btn) => {
            const Icon = btn.icon;
            const active = activeTab === btn.id;
            return (
              <button
                key={btn.id}
                onClick={() => {
                  setMobileMenuOpen(false);
                  switchTab(btn.id);
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 py-2 font-mono-tech text-[10px] ${
                  active ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{btn.label}</span>
              </button>
            );
          })}

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 py-2 font-mono-tech text-[10px] ${
              mobileMenuOpen ? 'text-amber-300' : 'text-slate-400'
            }`}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span>Меню</span>
          </button>
        </div>
      </nav>

      {/* Mobile Full Sections Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end bg-black/75 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="max-h-[82vh] overflow-y-auto rounded-t-xl border-t border-slate-700 bg-[#0a0f14] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
              <span className="font-mono-tech text-xs font-bold text-emerald-400 uppercase">
                Все разделы архива АРМ-04
              </span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded border border-slate-700 p-1 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      switchTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex cursor-pointer items-center justify-between rounded border px-3 py-3 text-left text-xs font-medium ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                        : 'border-slate-800 bg-black/40 text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-emerald-400" />
                      <span>{item.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-black/60 px-2 py-0.5 font-mono-tech text-[10px] text-slate-300">
                      {item.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleSearchNavigate}
      />

      <ThemePickerModal
        open={themeOpen}
        currentTheme={pdaTheme}
        onSelectTheme={handleSelectPdaTheme}
        onClose={() => setThemeOpen(false)}
      />
    </div>
  );
}
