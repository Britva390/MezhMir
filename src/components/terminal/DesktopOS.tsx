import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  Headphones,
  Image as ImageIcon,
  FileText,
  Lock,
  FolderOpen,
  ShieldAlert,
  FolderLock,
  Map as MapIcon,
  Package,
  ShieldCheck,
  LogOut,
  User as UserIcon,
  AlertTriangle,
  Menu,
  X,
  Trophy,
  Eye,
  EyeOff,
  Mail,
  Skull,
  Search,
  StickyNote,
  Radio,
  BookOpen,
  Volume2,
  VolumeX,
  Palette,
  Activity,
  Pencil,
  Crown,
  MessageSquare,
  Briefcase,
} from 'lucide-react';
import {
  DossierCategory,
  TERMINAL_CONFIG,
} from '../../config/terminalData';
import {
  ISLAND_FACTION_META,
  ISLAND_STASH_META,
} from '../../config/islandFactionsData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  isAdminRole,
  isSuperAdminProfile,
  PersistedUnlockState,
} from '../../services/playerAuthService';
import {
  fetchRecentMilitaryHackAlerts,
  MilitaryHackAlertItem,
} from '../../services/tacticalPdaService';
import { getStagTraceInfo } from '../../utils/stagTrace';
import { tapeSynth } from '../../utils/tapeSynth';
import { applyPdaTheme, getSavedPdaTheme, PdaThemeId } from '../../utils/pdaTheme';
import {
  ALLOWED_MINIMAL_PATIENT_IDS,
  ALLOWED_MINIMAL_PHOTO_IDS,
  ALLOWED_MINIMAL_STAFF_IDS,
  shouldHideSpoilers,
} from '../../config/visibilityRules';
import { PeopleModule } from './PeopleModule';
import { AudioModule } from './AudioModule';
import { PhotosModule } from './PhotosModule';
import { DocsModule } from './DocsModule';
import { GlobalSearchModal, SearchDestination } from './GlobalSearchModal';
import { PlayerNotesModal } from './PlayerNotesModal';
import { ThemePickerModal } from './ThemePickerModal';
import { ErrorBoundary } from './ErrorBoundary';
import { StagBrandLogo } from './StagBrandLogo';
import { PdaTelemetryWidget } from './PdaTelemetryWidget';
import { PdaDiagnosticsModal } from './PdaDiagnosticsModal';
import { CallsignSetupModal } from './CallsignSetupModal';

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
const AdminPanelModule = lazy(() =>
  import('./AdminPanelModule').then((m) => ({ default: m.AdminPanelModule }))
);
const AchievementsLeaderboardModule = lazy(() =>
  import('./AchievementsLeaderboardModule').then((m) => ({
    default: m.AchievementsLeaderboardModule,
  }))
);
const RadioFeedModule = lazy(() =>
  import('./RadioFeedModule').then((m) => ({ default: m.RadioFeedModule }))
);
const RulesAndHelpModule = lazy(() =>
  import('./RulesAndHelpModule').then((m) => ({ default: m.RulesAndHelpModule }))
);
const PdaMessengerModule = lazy(() =>
  import('./PdaMessengerModule').then((m) => ({ default: m.PdaMessengerModule }))
);
const ContractsStagModule = lazy(() =>
  import('./ContractsStagModule').then((m) => ({ default: m.ContractsStagModule }))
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
  | 'messenger'
  | 'contracts'
  | 'radio'
  | 'achievements'
  | 'help'
  | 'admin';

function makeAllUnlockedState(): PersistedUnlockState {
  return {
    terminal: true,
    audio: true,
    photos: true,
    staff: true,
    patients: true,
    special: true,
    docs: true,
    registry: true,
    quantum: true,
    island: true,
    stashes: true,
    area42: true,
    factions: Object.fromEntries(ISLAND_FACTION_META.map((f) => [f.id, true])),
    factionMembers: Object.fromEntries(
      ISLAND_FACTION_META.flatMap((f) => f.members.map((m) => [m.id, true]))
    ),
    unlockedStashes: Object.fromEntries(ISLAND_STASH_META.map((s) => [s.id, true])),
  };
}

export function DesktopOS() {
  const {
    profile,
    realProfile,
    impersonatedPlayer,
    stopImpersonatingPlayer,
    siteSettings,
    adminPreviewAsPlayer,
    setAdminPreviewAsPlayer,
    effectiveIsAdmin,
    effectiveIsSuperAdmin,
    suspicionToast,
    dismissSuspicionToast,
    trackFileOpen,
    logout,
    loreBundle,
    loreError,
    refreshLoreBundle,
  } = usePlayerAuth();
  const isAdmin = effectiveIsAdmin;
  const isSuperAdmin = effectiveIsSuperAdmin;
  const isRealAdmin = isAdminRole(realProfile?.role);

  const [activeTab, setActiveTab] = useState<AppTab>('people');
  const [dossierCategory, setDossierCategory] = useState<DossierCategory>('special');
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [selectedAudioId, setSelectedAudioId] = useState('');
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [jumpStashId, setJumpStashId] = useState<string | null>(null);

  // Локальное временное сворачивание секции на экране без удаления сохранённых паролей в БД
  const [tempCollapsed, setTempCollapsed] = useState<Record<string, boolean>>({});
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [callsignOpen, setCallsignOpen] = useState(false);
  const [tabScanKey, setTabScanKey] = useState(0);
  const [pdaTheme, setPdaTheme] = useState<PdaThemeId>(() => getSavedPdaTheme());
  const [soundMuted, setSoundMutedState] = useState(() => tapeSynth.isSoundMuted());

  const handleSelectPdaTheme = (next: PdaThemeId) => {
    applyPdaTheme(next);
    setPdaTheme(next);
  };
  const prevPersonalMessageRef = useRef<string | null>(null);
  const lastTabSoundAtRef = useRef(0);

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

  // Звуковое оповещение при новом персональном приказе от администратора
  useEffect(() => {
    const msg = profile?.personalMessage?.trim() ?? '';
    if (prevPersonalMessageRef.current === null) {
      prevPersonalMessageRef.current = msg;
      return;
    }
    if (msg && msg !== prevPersonalMessageRef.current) {
      tapeSynth.playAlertBeep();
    }
    prevPersonalMessageRef.current = msg;
  }, [profile?.personalMessage]);

  useEffect(() => {
    if (impersonatedPlayer && activeTab === 'admin') {
      setActiveTab('people');
    }
  }, [impersonatedPlayer, activeTab]);

  // Живое оповещение админа о прохождении 6-ступенчатого Военного взлома
  const [milHackAlerts, setMilHackAlerts] = useState<MilitaryHackAlertItem[]>([]);
  const [dismissedMilHackIds, setDismissedMilHackIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('stag_dismissed_mil_hacks_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });
  const lastBeepedMilHackIdRef = useRef<string | null>(null);
  const dismissedMilHackIdsRef = useRef<string[]>(dismissedMilHackIds);
  dismissedMilHackIdsRef.current = dismissedMilHackIds;

  useEffect(() => {
    if (!isRealAdmin) {
      setMilHackAlerts([]);
      return;
    }
    let cancelled = false;
    const poll = async () => {
      const items = await fetchRecentMilitaryHackAlerts(5);
      if (cancelled) return;
      setMilHackAlerts(items);
      const newest = items.find((a) => !dismissedMilHackIdsRef.current.includes(a.id));
      if (newest && lastBeepedMilHackIdRef.current !== newest.id) {
        if (lastBeepedMilHackIdRef.current !== null) {
          tapeSynth.playAlertBeep();
        }
        lastBeepedMilHackIdRef.current = newest.id;
      }
    };
    void poll();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void poll();
      }
    }, 35_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [isRealAdmin]);

  const unreadMilHackAlerts = useMemo(
    () => milHackAlerts.filter((a) => !dismissedMilHackIds.includes(a.id)),
    [milHackAlerts, dismissedMilHackIds]
  );

  const dismissMilHackAlert = (id: string) => {
    setDismissedMilHackIds((prev) => {
      const next = prev.includes(id) ? prev : [id, ...prev].slice(0, 50);
      try {
        localStorage.setItem('stag_dismissed_mil_hacks_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleSoundMute = () => {
    const next = !soundMuted;
    tapeSynth.setSoundMuted(next);
    setSoundMutedState(next);
  };

  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const [traceNowMs, setTraceNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      setClock(
        new Date(now).toLocaleTimeString('ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setTraceNowMs(now);
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const myTrace = useMemo(
    () =>
      getStagTraceInfo(
        Boolean(profile?.hackerFlag),
        profile?.hackerAttempts ?? 0,
        profile?.lastHackerAt,
        traceNowMs
      ),
    [profile?.hackerFlag, profile?.hackerAttempts, profile?.lastHackerAt, traceNowMs]
  );

  const unlocks: PersistedUnlockState = useMemo(() => {
    if (!TERMINAL_CONFIG.requirePasswords || isAdmin) {
      return makeAllUnlockedState();
    }
    const base = profile?.unlockedState;
    if (!base) return makeAllUnlockedState();

    const applyCollapse = (key: string, val: boolean) =>
      val && !tempCollapsed[`sec:${key}`];

    const filteredFactions: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(base.factions ?? {})) {
      if (v && !tempCollapsed[`fac:${k}`]) filteredFactions[k] = true;
    }

    const filteredMembers: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(base.factionMembers ?? {})) {
      if (v && !tempCollapsed[`mem:${k}`]) filteredMembers[k] = true;
    }

    const filteredStashes: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(base.unlockedStashes ?? {})) {
      if (v && !tempCollapsed[`stash:${k}`]) filteredStashes[k] = true;
    }

    return {
      terminal: Boolean(base.terminal),
      audio: applyCollapse('audio', base.audio),
      photos: applyCollapse('photos', base.photos),
      staff: applyCollapse('staff', base.staff),
      patients: applyCollapse('patients', base.patients),
      special: applyCollapse('special', base.special),
      docs: applyCollapse('docs', base.docs),
      registry: applyCollapse('registry', base.registry),
      quantum: applyCollapse('quantum', base.quantum),
      island: applyCollapse('island', base.island),
      stashes: applyCollapse('stashes', base.stashes),
      area42: Boolean(base.area42),
      factions: filteredFactions,
      factionMembers: filteredMembers,
      unlockedStashes: filteredStashes,
    };
  }, [isAdmin, profile?.unlockedState, tempCollapsed]);

  const updateUnlock = (
    key: 'audio' | 'photos' | 'staff' | 'patients' | 'special' | 'docs' | 'registry' | 'quantum' | 'island' | 'stashes',
    val: boolean
  ) => {
    if (val) {
      setTempCollapsed((prev) => {
        const next = { ...prev };
        delete next[`sec:${key}`];
        return next;
      });
    } else {
      // Временное закрытие на экране без сброса сохранённого пароля в аккаунте
      setTempCollapsed((prev) => ({ ...prev, [`sec:${key}`]: true }));
    }
  };

  const updateNestedUnlock = (
    bucket: 'factions' | 'factionMembers' | 'unlockedStashes',
    itemId: string,
    val: boolean
  ) => {
    const prefix =
      bucket === 'factions' ? 'fac' : bucket === 'factionMembers' ? 'mem' : 'stash';
    if (val) {
      setTempCollapsed((prev) => {
        const next = { ...prev };
        delete next[`${prefix}:${itemId}`];
        return next;
      });
    } else {
      setTempCollapsed((prev) => ({ ...prev, [`${prefix}:${itemId}`]: true }));
    }
  };

  const allPeople = useMemo(
    () => [
      ...(unlocks.special ? loreBundle.special : []),
      ...(unlocks.patients ? loreBundle.patients : []),
      ...(unlocks.staff ? loreBundle.staff : []),
    ],
    [loreBundle.special, loreBundle.patients, loreBundle.staff, unlocks.special, unlocks.patients, unlocks.staff]
  );
  const allAudio = unlocks.audio ? loreBundle.audio : [];
  const allPhotos = unlocks.photos ? loreBundle.photos : [];
  const allDocs = unlocks.docs ? loreBundle.docs : [];

  const openPersonById = (personId: string) => {
    const target = allPeople.find((p) => p.id === personId);
    if (target) {
      setDossierCategory(target.category);
      setSelectedPersonId(target.id);
      trackFileOpen(`person:${target.id}`, target.callsign);
    }
    setActiveTab('people');
  };

  const handleSearchNavigate = (dest: SearchDestination) => {
    switch (dest.type) {
      case 'person':
        openPersonById(dest.personId);
        break;
      case 'audio':
        setSelectedAudioId(dest.audioId);
        trackFileOpen(`audio:${dest.audioId}`, 'Аудиозапись');
        setActiveTab('audio');
        break;
      case 'photo':
        setSelectedPhotoId(dest.photoId);
        setActiveTab('photos');
        break;
      case 'doc':
        setSelectedDocId(dest.docId);
        trackFileOpen(`doc:${dest.docId}`, 'Документ');
        setActiveTab('docs');
        break;
      case 'registry':
        setActiveTab('registry');
        break;
      case 'island':
        setActiveTab('island');
        break;
      case 'stash':
        setJumpStashId(dest.stashId);
        setActiveTab('stashes');
        break;
      case 'help':
        setActiveTab('help');
        break;
    }
  };

  const hideSpoilers = shouldHideSpoilers(isAdmin, siteSettings.hiddenTabs);
  const visiblePeopleCount = hideSpoilers
    ? allPeople.filter((p) => {
        if (p.category === 'staff') return ALLOWED_MINIMAL_STAFF_IDS.has(p.id);
        if (p.category === 'patients') return ALLOWED_MINIMAL_PATIENT_IDS.has(p.id);
        return true;
      }).length
    : allPeople.length;
  const visiblePhotosCount = hideSpoilers
    ? allPhotos.filter((ph) => ALLOWED_MINIMAL_PHOTO_IDS.has(ph.id)).length
    : allPhotos.length;

  const allNavItems: {
    id: AppTab;
    label: string;
    badge: string;
    locked?: boolean;
    adminOnly?: boolean;
    icon: typeof Users;
  }[] = [
    {
      id: 'people',
      label: 'Досье',
      badge: `${visiblePeopleCount} об.`,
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
      badge: unlocks.photos ? `${visiblePhotosCount}` : 'LOCK',
      locked: !unlocks.photos,
      icon: ImageIcon,
    },
    {
      id: 'docs',
      label: 'Документы',
      badge: unlocks.docs ? `${allDocs.length}` : 'LOCK',
      locked: !unlocks.docs,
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
      badge: unlocks.registry ? 'ДАМП-09' : 'LOCK',
      locked: !unlocks.registry,
      icon: FolderLock,
    },
    {
      id: 'island',
      label: 'Карта и группировки',
      badge: unlocks.island ? '4 ГРП' : 'LOCK',
      locked: !unlocks.island,
      icon: MapIcon,
    },
    {
      id: 'stashes',
      label: 'Схроны',
      badge: unlocks.stashes
        ? `${ISLAND_STASH_META.filter((s) => unlocks.unlockedStashes[s.id]).length}/20`
        : 'LOCK',
      locked: !unlocks.stashes,
      icon: Package,
    },
    {
      id: 'messenger',
      label: 'КПК-связь',
      badge: '104.2',
      icon: MessageSquare,
    },
    {
      id: 'contracts',
      label: 'Контракты / S.T.A.G.',
      badge:
        profile?.stagAgent || profile?.tags?.includes('АГЕНТ S.T.A.G.')
          ? 'АГЕНТ'
          : 'ЗАДАЧИ',
      icon: Briefcase,
    },
    {
      id: 'radio',
      label: 'Радиоэфир',
      badge: 'LIVE',
      icon: Radio,
    },
    {
      id: 'achievements',
      label: 'Арена и рейтинг',
      badge: '2D // ТОП',
      icon: Trophy,
    },
    {
      id: 'help',
      label: 'Памятка и правила',
      badge: 'INFO',
      icon: BookOpen,
    },
    ...(isAdmin
      ? [
          {
            id: 'admin' as AppTab,
            label: 'Админ-панель',
            badge: 'ADMIN',
            adminOnly: true,
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  const navItems = allNavItems.filter(
    (item) => isAdmin || !siteSettings.hiddenTabs.includes(item.id)
  );

  useEffect(() => {
    if (!navItems.some((n) => n.id === activeTab) && navItems.length > 0) {
      setActiveTab(navItems[0].id);
    }
  }, [activeTab, navItems]);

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
              title="Глобальный поиск по открытым материалам (Ctrl+K)"
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/40 px-2 py-1 font-mono-tech text-[11px] text-slate-300 transition-colors hover:border-emerald-500/60 hover:text-emerald-300 lg:hidden"
            >
              <Search className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Поиск</span>
            </button>

            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              title="Личные заметки оператора КПК"
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/40 px-2 py-1 font-mono-tech text-[11px] text-slate-300 transition-colors hover:border-amber-500/60 hover:text-amber-300 sm:px-2.5 sm:py-1.5"
            >
              <StickyNote className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden md:inline">Заметки</span>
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

            {profile && (
              <button
                type="button"
                onClick={() => setCallsignOpen(true)}
                title={
                  isSuperAdminProfile(profile)
                    ? `ВЛАДЕЛЕЦ // СУПЕРАДМИН (АБСОЛЮТНЫЙ ИММУНИТЕТ) · Steam: ${profile.steamName ?? '—'} (${profile.steamId ?? '—'})`
                    : profile.steamId
                      ? `Нажмите, чтобы изменить RP-позывной · Steam: ${profile.steamName ?? '—'} (${profile.steamId})`
                      : `Нажмите, чтобы изменить RP-позывной: ${profile.username}`
                }
                className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 font-mono-tech text-[11px] transition-colors sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-xs ${
                  isSuperAdmin
                    ? 'border-yellow-400/70 bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-red-500/20 text-yellow-200 shadow-[0_0_14px_rgba(250,204,21,0.25)] hover:border-yellow-300'
                    : isAdmin
                      ? 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:border-amber-400'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400'
                }`}
              >
                {profile.steamAvatar ? (
                  <img
                    src={profile.steamAvatar}
                    alt=""
                    className={`h-4 w-4 shrink-0 rounded-sm border object-cover ${
                      isSuperAdmin ? 'border-yellow-400' : 'border-[#66c0f4]/50'
                    }`}
                  />
                ) : (
                  <UserIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                )}
                <span className="max-w-[82px] truncate sm:max-w-none">{profile.username}</span>
                {isSuperAdmin ? (
                  <span className="inline-flex items-center gap-0.5 rounded bg-gradient-to-r from-yellow-400 to-amber-500 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-slate-950">
                    <Crown className="h-2.5 w-2.5" />
                    <span>СУПЕРАДМИН</span>
                  </span>
                ) : (
                  isAdmin && (
                    <span className="rounded bg-amber-500/25 px-1 text-[9px] font-bold text-amber-300">
                      ADM
                    </span>
                  )
                )}
                <Pencil className="hidden h-2.5 w-2.5 opacity-60 sm:inline" />
              </button>
            )}

            {profile && myTrace.percent > 0 && (
              <span
                title={`Пеленгация S.T.A.G.: ${myTrace.percent}% · спад через ${myTrace.countdownText}`}
                className={`inline-flex animate-pulse items-center gap-1 rounded border px-1.5 py-1 font-mono-tech text-[10px] font-bold sm:px-2 ${
                  myTrace.isDispatched
                    ? 'border-red-400 bg-red-600 text-white'
                    : 'border-red-500/70 bg-red-600/25 text-red-200'
                }`}
              >
                <Skull className="h-3 w-3 text-red-300" />
                <span>
                  РОЗЫСК {myTrace.percent}% · {myTrace.countdownText}
                </span>
              </span>
            )}

            {profile && profile.warnings.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded border border-red-500/50 bg-red-500/15 px-1.5 py-1 font-mono-tech text-[10px] font-bold text-red-300 sm:px-2">
                <AlertTriangle className="h-3 w-3 text-red-400" />
                <span className="hidden sm:inline">ВЫГОВОРЫ:</span>
                <span>{profile.warnings.length}</span>
              </span>
            )}

            {isRealAdmin && (
              <button
                onClick={() => {
                  if (impersonatedPlayer) {
                    stopImpersonatingPlayer();
                    setActiveTab('admin');
                    return;
                  }
                  const next = !adminPreviewAsPlayer;
                  setAdminPreviewAsPlayer(next);
                  if (next && activeTab === 'admin') {
                    setActiveTab('people');
                  }
                }}
                title="Переключить режим просмотра глазами обычного игрока"
                className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 font-mono-tech text-[10px] font-semibold transition-colors sm:px-2.5 sm:py-1.5 sm:text-[11px] ${
                  adminPreviewAsPlayer || impersonatedPlayer
                    ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-black/40 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200'
                }`}
              >
                {adminPreviewAsPlayer || impersonatedPlayer ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Вернуться в Админа</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Глазами игрока</span>
                  </>
                )}
              </button>
            )}

            {isAdmin && (
              <button
                onClick={() => switchTab('admin')}
                className={`hidden cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono-tech text-xs font-semibold transition-colors lg:inline-flex ${
                  activeTab === 'admin'
                    ? 'border-amber-500 bg-amber-600 text-slate-950'
                    : 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Админ-панель</span>
              </button>
            )}

            <button
              onClick={() => void logout()}
              title="Выйти из аккаунта"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-2 py-1 font-mono-tech text-[11px] font-semibold text-red-300 transition-colors hover:bg-red-500/20 sm:px-2.5 sm:py-1.5 sm:text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Выйти</span>
            </button>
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
                    ? item.adminOnly
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-emerald-500 bg-emerald-500/20 text-white'
                    : 'border-slate-800 bg-black/50 text-slate-300'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active
                      ? item.adminOnly
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                      : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
                {item.locked && <Lock className="h-2.5 w-2.5 text-red-400" />}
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
            title="Глобальный поиск по открытым материалам (Ctrl+K)"
            className="mb-3 flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0a0f14] px-3 py-2.5 text-left font-mono-tech text-xs text-slate-400 transition-colors hover:border-emerald-500/60 hover:text-emerald-200"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-emerald-400" />
              <span>Поиск по КПК...</span>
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
                        ? item.adminOnly
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                          : 'border-emerald-500/60 bg-emerald-500/15 text-white'
                        : 'border-transparent bg-black/25 text-slate-400 hover:border-slate-800 hover:bg-white/[0.03] hover:text-slate-200'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? item.adminOnly
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                            : 'text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono-tech text-[10px] ${
                        item.locked
                          ? 'bg-red-500/15 text-red-300'
                          : item.adminOnly
                            ? 'bg-amber-500/20 text-amber-300'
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
                  onClick={() => switchTab('docs')}
                  className="flex w-full cursor-pointer items-center gap-2 rounded border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-left font-mono-tech text-[11px] text-red-300 transition-colors hover:bg-red-500/20"
                >
                  <Lock className="h-3 w-3 shrink-0" />
                  <span className="truncate">ЗАШИФРОВАНО [ПАРОЛЬ]</span>
                </button>
              ) : (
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
              )}
            </div>
          </div>

          {/* Sector Status Mini-widget */}
          <div className="mt-4 hidden rounded border border-slate-800 bg-[#0a0f14] p-3.5 font-mono-tech text-[11px] lg:block">
            <div className="text-emerald-400 uppercase">ДОСТУПЫ АККАУНТА</div>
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
                <span>Фотоархив:</span>
                <span className={unlocks.photos ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.photos ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Документы:</span>
                <span className={unlocks.docs ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.docs ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Сводный реестр:</span>
                <span className={unlocks.registry ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.registry ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Квантовые опыты:</span>
                <span className={unlocks.quantum ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.quantum ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Карта / ГРП:</span>
                <span className={unlocks.island ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.island ? 'ОТКРЫТ' : 'ЗАКРЫТ'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Схроны:</span>
                <span className={unlocks.stashes ? 'text-emerald-400' : 'text-red-400'}>
                  {unlocks.stashes
                    ? `${ISLAND_STASH_META.filter((s) => unlocks.unlockedStashes[s.id]).length}/20`
                    : 'ЗАКРЫТ'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 hidden lg:block">
            <PdaTelemetryWidget
              tracePercent={myTrace.percent}
              onOpenDiagnostics={() => setDiagnosticsOpen(true)}
            />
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
          {isAdmin && unreadMilHackAlerts.length > 0 && (
            <div className="space-y-2 rounded-md border-2 border-amber-400 bg-gradient-to-r from-amber-950/70 via-[#1a1106] to-red-950/60 p-3.5 font-mono-tech text-xs text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.28)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-amber-300 uppercase">
                  <ShieldAlert className="h-4 w-4 animate-pulse text-amber-300" />
                  <span>
                    ОПОВЕЩЕНИЕ АДМИНИСТРАТОРУ // ВОЕННЫЙ ВЗЛОМ ВЫПОЛНЕН (
                    {unreadMilHackAlerts.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab('admin')}
                  className="cursor-pointer rounded border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 uppercase hover:bg-amber-500/35"
                >
                  Открыть Админ-панель
                </button>
              </div>
              <div className="space-y-1.5">
                {unreadMilHackAlerts.slice(0, 3).map((al) => {
                  const secTitle =
                    al.sectionKey === 'photos'
                      ? 'Фотоархив'
                      : al.sectionKey === 'staff'
                        ? 'Персонал'
                        : al.sectionKey;
                  return (
                    <div
                      key={al.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-500/35 bg-black/50 px-3 py-2"
                    >
                      <div>
                        Игрок <strong className="text-white">{al.username}</strong> прошёл
                        6-ступенчатый Военный взлом и открыл{' '}
                        <strong className="text-emerald-300">«{secTitle}»</strong>{' '}
                        <span className="text-amber-300">({al.summary})</span> ·{' '}
                        <span className="text-[10px] text-slate-400">
                          {new Date(al.createdAt).toLocaleString('ru-RU')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => dismissMilHackAlert(al.id)}
                        className="cursor-pointer rounded border border-slate-600 bg-black/60 px-2 py-0.5 text-[10px] text-slate-200 uppercase hover:border-emerald-400 hover:text-emerald-200"
                      >
                        Ознакомлен
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {siteSettings.maintenanceMode && isAdmin && (
            <div className="rounded border border-amber-500/50 bg-amber-950/30 px-4 py-2.5 font-mono-tech text-xs text-amber-200">
              ВНИМАНИЕ (АДМИН): Включён режим техработ — обычные игроки сейчас видят экран обслуживания.
            </div>
          )}

          {impersonatedPlayer && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-400/60 bg-amber-950/35 px-4 py-2.5 font-mono-tech text-xs text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.18)]">
              <span>
                РЕЖИМ «ГЛАЗАМИ ИГРОКА»:{' '}
                <strong className="text-amber-300">{impersonatedPlayer.username}</strong> — вы
                видите сайт ровно так, как он открыт у этого пользователя (его разделы,
                заметки и личные сообщения).
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNotesOpen(true)}
                  className="cursor-pointer rounded border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-200 uppercase hover:bg-emerald-500/35"
                >
                  Заметки игрока
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopImpersonatingPlayer();
                    setActiveTab('admin');
                  }}
                  className="cursor-pointer rounded border border-amber-400/60 bg-amber-500/25 px-2.5 py-1 text-[10px] font-bold text-white uppercase hover:bg-amber-500/40"
                >
                  Вернуться в Админа
                </button>
              </div>
            </div>
          )}

          {adminPreviewAsPlayer && !impersonatedPlayer && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-cyan-500/50 bg-cyan-950/30 px-4 py-2.5 font-mono-tech text-xs text-cyan-200">
              <span>
                РЕЖИМ ПРЕДПРОСМОТРА: Вы видите терминал глазами обычного игрока (пароли,
                блокировки и скрытые вкладки работают как у игрока).
              </span>
              <button
                onClick={() => setAdminPreviewAsPlayer(false)}
                className="cursor-pointer rounded border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 text-[10px] font-bold text-white uppercase hover:bg-cyan-500/35"
              >
                Выйти из предпросмотра
              </button>
            </div>
          )}

          {loreError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-500/60 bg-red-950/55 px-4 py-3 font-mono-tech text-xs text-red-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                <span>
                  Сбой загрузки архива (Supabase): {loreError}. Если вы видите «0 об.», проверьте интернет/VPN или обновите страницу.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshLoreBundle(true)}
                  className="cursor-pointer rounded border border-red-400/60 bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-red-200 hover:bg-black/80"
                >
                  Повторить
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="cursor-pointer rounded border border-amber-400/50 bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-black/80"
                >
                  Перезагрузить
                </button>
              </div>
            </div>
          )}

          {suspicionToast && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-400 bg-red-950/90 px-4 py-3 font-mono-tech text-xs text-white shadow-[0_0_24px_rgba(239,68,68,0.45)]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 animate-bounce text-amber-300" />
                <span className="font-bold">{suspicionToast.message}</span>
              </div>
              <button
                type="button"
                onClick={dismissSuspicionToast}
                className="cursor-pointer rounded border border-red-400/50 bg-black/40 px-2 py-0.5 text-[10px] text-red-200 uppercase hover:bg-black/70"
              >
                Скрыть
              </button>
            </div>
          )}

          {myTrace.percent > 0 && (
            <div
              className={`rounded-md border-2 p-4 ${
                myTrace.isDispatched
                  ? 'border-red-500 bg-gradient-to-r from-red-950/85 via-[#22060c] to-red-950/75 shadow-[0_0_32px_rgba(239,68,68,0.32)]'
                  : 'border-red-500/70 bg-gradient-to-r from-red-950/60 via-[#15080b] to-red-950/40 shadow-[0_0_25px_rgba(239,68,68,0.18)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono-tech text-xs font-bold text-red-200 uppercase">
                  <Skull className="h-4 w-4 shrink-0 animate-pulse text-red-400" />
                  <span>
                    {myTrace.isDispatched
                      ? 'КРИТИЧЕСКАЯ ТРЕВОГА S.T.A.G. // ОТРЯД ВЫДВИНУЛСЯ ЗА ВАМИ!'
                      : 'ТРЕВОГА ПРОТОКОЛА S.T.A.G. // ПОДОЗРИТЕЛЬНАЯ АКТИВНОСТЬ'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-amber-500/50 bg-black/55 px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-amber-200">
                    ⏳ СПАД −25% ЧЕРЕЗ {myTrace.countdownText}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                      myTrace.isDispatched
                        ? 'animate-pulse border-red-400 bg-red-600 text-white'
                        : 'border-red-500/60 bg-red-600/30 text-red-100'
                    }`}
                  >
                    ПЕЛЕНГ S.T.A.G.: {myTrace.percent}%
                  </span>
                </div>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-red-100/90 sm:text-sm">
                {myTrace.description}{' '}
                <span className="font-mono-tech text-[11px] text-red-300">
                  (Уровень тревоги: {myTrace.attempts} / 4)
                </span>
              </p>

              {/* Шкала пеленгации местоположения 0% -> 100% */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px] uppercase">
                  <span className="text-red-300">
                    Определение местоположения отрядом S.T.A.G.
                  </span>
                  <span className="font-bold text-white">{myTrace.stageLabel}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[25, 50, 75, 100].map((step) => {
                    const active = myTrace.percent >= step;
                    return (
                      <div
                        key={step}
                        className={`h-2.5 rounded-sm border transition-all ${
                          active
                            ? step === 100
                              ? 'animate-pulse border-red-300 bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.85)]'
                              : 'border-red-400/70 bg-gradient-to-r from-amber-500 to-red-500'
                            : 'border-slate-800 bg-black/65'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="mt-1 flex justify-between font-mono-tech text-[9px] text-slate-400">
                  <span>25% След</span>
                  <span>50% Сектор</span>
                  <span>75% Квадрат</span>
                  <span className={myTrace.isDispatched ? 'font-bold text-red-300' : ''}>
                    100% S.T.A.G. НА СЕРВЕРЕ ИДЁТ ЗА ВАМИ
                  </span>
                </div>
              </div>
            </div>
          )}

          {profile?.personalMessage && (
            <div className="rounded-md border border-emerald-500/50 bg-emerald-950/25 p-4">
              <div className="flex items-center gap-2 font-mono-tech text-xs font-bold text-emerald-300 uppercase">
                <Mail className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>Личный приказ / Сообщение от руководства S.T.A.G.</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-100 sm:text-sm">
                {profile.personalMessage}
              </p>
            </div>
          )}

          {siteSettings.announcementEnabled && siteSettings.announcementText.trim() && (
            <div
              className={`rounded-md border px-4 py-3 ${
                siteSettings.announcementLevel === 'alert'
                  ? 'border-red-500/60 bg-red-950/35 text-red-100'
                  : siteSettings.announcementLevel === 'info'
                    ? 'border-cyan-500/50 bg-cyan-950/30 text-cyan-100'
                    : 'border-amber-500/55 bg-amber-950/30 text-amber-100'
              }`}
            >
              <div className="flex items-center gap-2 font-mono-tech text-[11px] font-bold uppercase">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {siteSettings.announcementLevel === 'alert'
                    ? 'СРОЧНАЯ ТРЕВОГА S.T.A.G.'
                    : siteSettings.announcementLevel === 'info'
                      ? 'СООБЩЕНИЕ ЦЕНТРА'
                      : 'ОБЪЯВЛЕНИЕ АДМИНИСТРАЦИИ'}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed sm:text-sm">
                {siteSettings.announcementText}
              </p>
            </div>
          )}

          {profile && profile.warnings.length > 0 && (
            <div className="rounded-md border border-red-500/50 bg-red-950/30 p-4">
              <div className="flex items-center gap-2 font-mono-tech text-xs font-bold text-red-300 uppercase">
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                <span>
                  Дисциплинарные взыскания на вашем аккаунте ({profile.warnings.length})
                </span>
              </div>
              <div className="mt-2.5 space-y-2">
                {profile.warnings.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded border border-red-500/25 bg-black/50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span
                        className={`mr-2 inline-block rounded border px-1.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                          w.severity === 'severe'
                            ? 'border-red-500/60 bg-red-500/20 text-red-300'
                            : w.severity === 'reprimand'
                              ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                              : 'border-slate-600 bg-slate-800 text-slate-200'
                        }`}
                      >
                        {w.severity === 'severe'
                          ? 'Строгий выговор'
                          : w.severity === 'reprimand'
                            ? 'Выговор'
                            : 'Замечание'}
                      </span>
                      <span className="text-slate-100">{w.reason}</span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-slate-400">
                      Выдал: {w.issuedBy} · {new Date(w.createdAt).toLocaleString('ru-RU')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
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
              onSelectPerson={(id) => {
                setSelectedPersonId(id);
                trackFileOpen(`person:${id}`, 'Досье');
              }}
              onOpenAudio={(audioId) => {
                setSelectedAudioId(audioId);
                trackFileOpen(`audio:${audioId}`, 'Аудиозапись');
                setActiveTab('audio');
              }}
              onOpenPhoto={(photoId) => {
                setSelectedPhotoId(photoId);
                trackFileOpen(`photo:${photoId}`, 'Фотоархив');
                setActiveTab('photos');
              }}
              onOpenRegistry={() => setActiveTab('registry')}
            />
          )}

          {activeTab === 'audio' && (
            <AudioModule
              logs={allAudio}
              selectedId={selectedAudioId}
              isUnlocked={unlocks.audio}
              onUnlock={() => updateUnlock('audio', true)}
              onLock={() => updateUnlock('audio', false)}
              onSelectLog={(id) => {
                setSelectedAudioId(id);
                trackFileOpen(`audio:${id}`, 'Аудиозапись');
              }}
              onOpenPerson={openPersonById}
            />
          )}

          {activeTab === 'photos' && (
            <PhotosModule
              photos={allPhotos}
              initialPhotoId={selectedPhotoId}
              isUnlocked={unlocks.photos}
              onUnlock={() => updateUnlock('photos', true)}
              onLock={() => updateUnlock('photos', false)}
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
              onSelectDoc={(id) => {
                setSelectedDocId(id);
                trackFileOpen(`doc:${id}`, 'Документ');
              }}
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
                <ClassificationModule
                  onOpenPerson={openPersonById}
                  isQuantumUnlocked={unlocks.quantum}
                  onUnlockQuantum={() => updateUnlock('quantum', true)}
                  onLockQuantum={() => updateUnlock('quantum', false)}
                />
              )}

              {activeTab === 'registry' && (
                <ArchiveRegistryModule
                  isUnlocked={unlocks.registry}
                  onUnlock={() => updateUnlock('registry', true)}
                  onLock={() => updateUnlock('registry', false)}
                  onOpenPerson={openPersonById}
                />
              )}

              {activeTab === 'island' && (
                <IslandFactionsModule
                  isUnlocked={unlocks.island}
                  unlockedFactions={unlocks.factions}
                  unlockedMembers={unlocks.factionMembers}
                  unlockedStashes={unlocks.unlockedStashes}
                  onUnlockSection={() => updateUnlock('island', true)}
                  onLockSection={() => updateUnlock('island', false)}
                  onUnlockFaction={(id) => updateNestedUnlock('factions', id, true)}
                  onLockFaction={(id) => updateNestedUnlock('factions', id, false)}
                  onUnlockMember={(id) => updateNestedUnlock('factionMembers', id, true)}
                  onLockMember={(id) => updateNestedUnlock('factionMembers', id, false)}
                  onJumpToStash={(stashId) => {
                    setJumpStashId(stashId);
                    setActiveTab('stashes');
                  }}
                />
              )}

              {activeTab === 'stashes' && (
                <StashesModule
                  isUnlocked={unlocks.stashes}
                  unlockedStashes={unlocks.unlockedStashes}
                  initialStashId={jumpStashId}
                  onUnlockSection={() => updateUnlock('stashes', true)}
                  onLockSection={() => updateUnlock('stashes', false)}
                  onUnlockStash={(id) => updateNestedUnlock('unlockedStashes', id, true)}
                  onLockStash={(id) => updateNestedUnlock('unlockedStashes', id, false)}
                />
              )}

              {activeTab === 'messenger' && <PdaMessengerModule />}

              {activeTab === 'contracts' && <ContractsStagModule />}

              {activeTab === 'radio' && <RadioFeedModule />}

              {activeTab === 'achievements' && <AchievementsLeaderboardModule />}

              {activeTab === 'help' && <RulesAndHelpModule />}

              {activeTab === 'admin' && isAdmin && (
                <ErrorBoundary moduleName="Админ-панель">
                  <AdminPanelModule />
                </ErrorBoundary>
              )}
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
            isAdmin
              ? { id: 'admin' as AppTab, label: 'Админ', icon: ShieldCheck }
              : { id: 'achievements' as AppTab, label: 'Арена', icon: Trophy },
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
                Все разделы и статусы АРМ-04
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
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono-tech text-[10px] ${
                        item.locked
                          ? 'bg-red-500/15 text-red-300'
                          : 'bg-black/60 text-slate-300'
                      }`}
                    >
                      {item.locked && <Lock className="h-2.5 w-2.5" />}
                      <span>{item.badge}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                setDiagnosticsOpen(true);
              }}
              className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-emerald-500/40 bg-emerald-500/10 py-2.5 font-mono-tech text-xs font-bold text-emerald-300 uppercase"
            >
              <Activity className="h-4 w-4" />
              <span>Диагностика и телеметрия КПК</span>
            </button>

            {profile && (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  void logout();
                }}
                className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-red-500/45 bg-red-500/15 py-2.5 font-mono-tech text-xs font-bold text-red-300 uppercase"
              >
                <LogOut className="h-4 w-4" />
                <span>Выйти из аккаунта ({profile.username})</span>
              </button>
            )}
          </div>
        </div>
      )}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        unlocks={unlocks}
        hiddenTabs={isAdmin ? [] : siteSettings.hiddenTabs}
        hideSpoilers={hideSpoilers}
        onNavigate={handleSearchNavigate}
      />

      <PlayerNotesModal
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
      />

      <ThemePickerModal
        open={themeOpen}
        currentTheme={pdaTheme}
        onSelectTheme={handleSelectPdaTheme}
        onClose={() => setThemeOpen(false)}
      />

      <PdaDiagnosticsModal
        open={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
      />

      <CallsignSetupModal
        open={callsignOpen}
        onClose={() => setCallsignOpen(false)}
      />
    </div>
  );
}
