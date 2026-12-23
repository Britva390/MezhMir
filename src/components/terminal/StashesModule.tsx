import { useEffect, useState } from 'react';
import {
  Lock,
  Unlock,
  KeyRound,
  Package,
  MapPin,
  Image as ImageIcon,
  ShieldAlert,
  Eye,
  EyeOff,
  StickyNote,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from 'lucide-react';
import {
  ISLAND_SECTION_PASSWORDS,
  SurvivorStash,
} from '../../config/islandFactionsData';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { SectionLockGate } from './SectionLockGate';
import { IslandMapView } from './IslandMapView';
import { usePlayerAuth } from '../../context/PlayerAuthContext';

interface StashesModuleProps {
  isUnlocked: boolean;
  unlockedStashes: Record<string, boolean>;
  initialStashId?: string | null;
  onUnlockSection: () => void;
  onLockSection: () => void;
  onUnlockStash: (stashId: string) => void;
  onLockStash: (stashId: string) => void;
}

export function StashesModule({
  isUnlocked,
  unlockedStashes,
  initialStashId,
  onUnlockSection,
  onLockSection,
  onUnlockStash,
  onLockStash,
}: StashesModuleProps) {
  const { verifyUnlock, loreBundle, loreLoading } = usePlayerAuth();
  const ISLAND_POINTS = loreBundle.islandPoints;
  const ISLAND_STASHES = loreBundle.stashes;

  const [selectedStashId, setSelectedStashId] = useState<string>(
    initialStashId ?? ''
  );
  const [selectedMapId, setSelectedMapId] = useState<string>(
    initialStashId ?? ''
  );

  // Global "Enter any stash key to open that exact 1 stash"
  const [globalKey, setGlobalKey] = useState('');
  const [globalStatus, setGlobalStatus] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Per-stash password input
  const [slotKey, setSlotKey] = useState('');
  const [showSlotKey, setShowSlotKey] = useState(false);
  const [slotError, setSlotError] = useState('');

  const [showAdminKeys, setShowAdminKeys] = useState(false);

  useEffect(() => {
    if (initialStashId) {
      setSelectedStashId(initialStashId);
      setSelectedMapId(initialStashId);
    }
  }, [initialStashId]);

  if (!isUnlocked) {
    return (
      <SectionLockGate
        title="Схроны выживших на Оленьем острове"
        subtitle="20 зашифрованных тайников. Каждый ключ открывает координаты на карте и фото только одного схрона."
        badge="СЕКРЕТНЫЕ СХРОНЫ // 20 СЛОТОВ"
        sectionKey="stashes"
        targetKey="STASHES_TAB"
        expectedPasswords={ISLAND_SECTION_PASSWORDS.stashesTab}
        hintCode={ISLAND_SECTION_PASSWORDS.stashesTab[0] ?? ''}
        onUnlock={onUnlockSection}
      />
    );
  }

  if (ISLAND_STASHES.length === 0) {
    return (
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-6 font-mono-tech text-xs text-slate-400">
        {loreLoading ? 'Загрузка базы схронов...' : 'Схроны пока недоступны.'}
      </div>
    );
  }

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const unlockedStashList = ISLAND_STASHES.filter((s) => unlockedStashes[s.id]);
  const activeStash: SurvivorStash =
    ISLAND_STASHES.find((s) => s.id === selectedStashId) ?? ISLAND_STASHES[0];
  const isActiveOpen = Boolean(unlockedStashes[activeStash.id]);

  const handleGlobalUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await verifyUnlock({
      scope: 'stash_global',
      targetId: 'any',
      enteredPassword: globalKey,
      logTargetKey: 'STASH_GLOBAL',
      fallbackStashMap: ISLAND_STASHES.map((s) => ({
        id: s.id,
        code: s.code,
        password: s.password,
      })),
    });
    if (!res.ok || !res.unlockedId) {
      setGlobalStatus({
        type: 'err',
        text: res.networkError
          ? `[СЕТЬ / СЕРВЕР] ${res.error ?? 'Нет связи с сервером проверки.'}`
          : res.rateLimited
            ? `[ЗАЩИТА] ${res.error}`
            : '[ERR 403] Ключ не подошёл ни к одному из 20 схронов.',
      });
      return;
    }

    const match = ISLAND_STASHES.find((s) => s.id === res.unlockedId) ?? activeStash;
    onUnlockStash(match.id);
    setSelectedStashId(match.id);
    setSelectedMapId(match.id);
    setGlobalKey('');
    setSlotError('');
    setGlobalStatus({
      type: 'ok',
      text: `РАСШИФРОВАН ${match.code} (${match.gridCoord}) — точка нанесена на карту острова.`,
    });
  };

  const handleSlotUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await verifyUnlock({
      scope: 'stash',
      targetId: activeStash.id,
      enteredPassword: slotKey,
      logTargetKey: activeStash.code,
      fallbackAllowedPasswords: [activeStash.password],
    });
    if (res.ok) {
      onUnlockStash(activeStash.id);
      setSelectedMapId(activeStash.id);
      setSlotKey('');
      setSlotError('');
      setGlobalStatus({
        type: 'ok',
        text: `РАСШИФРОВАН ${activeStash.code} (${activeStash.gridCoord}) — координаты открыты.`,
      });
      return;
    }
    setSlotError(
      res.networkError
        ? `[СЕТЬ / СЕРВЕР] ${res.error ?? 'Нет связи с сервером проверки.'}`
        : res.rateLimited
          ? `[ЗАЩИТА] ${res.error}`
          : '[ERR 403] Неверный ключ для этого схрона.'
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
          <Unlock className="h-3.5 w-3.5" />
          <span>
            СХРОНЫ ВЫЖИВШИХ ({unlockedStashList.length} / {ISLAND_STASHES.length} ОТКРЫТО)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {TERMINAL_CONFIG.showDemoStickyNote && (
            <button
              type="button"
              onClick={() => setShowAdminKeys((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 font-mono-tech text-[11px] text-amber-200 hover:bg-amber-400/20"
            >
              <StickyNote className="h-3.5 w-3.5 text-amber-300" />
              <span>Ключи 20 схронов (тест)</span>
              {showAdminKeys ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          <button
            onClick={onLockSection}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
          >
            <Lock className="h-3 w-3" />
            <span>Закрыть схроны</span>
          </button>
        </div>
      </div>

      {/* Collapsible Test Keys Table */}
      {TERMINAL_CONFIG.showDemoStickyNote && showAdminKeys && (
        <div className="rounded border border-amber-400/30 bg-amber-400/10 p-3.5 text-xs text-amber-100">
          <div className="font-mono-tech mb-2 text-[11px] font-bold text-amber-300 uppercase">
            Тестовые ключи схронов (1 ключ = 1 схрон):
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-5">
            {ISLAND_STASHES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setGlobalKey(s.password)}
                className="cursor-pointer rounded border border-amber-400/25 bg-black/45 px-2 py-1 text-left font-mono-tech text-[10px] hover:bg-amber-400/20"
              >
                <span className="text-slate-300">{s.code}:</span>{' '}
                <span className="font-bold text-amber-300">{s.password}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Global Key Decryptor Bar */}
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-4">
        <div className="font-mono-tech mb-2 text-[11px] font-semibold text-amber-300 uppercase">
          Дешифратор ключа схрона (один пароль открывает ровно один тайник на карте)
        </div>
        <form onSubmit={handleGlobalUnlock} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-amber-400" />
            <input
              type="text"
              value={globalKey}
              onChange={(e) => {
                setGlobalKey(e.target.value);
                if (globalStatus) setGlobalStatus(null);
              }}
              placeholder="Введите найденный цифровой ключ схрона (например, 345123461)..."
              className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-2.5 pr-3 pl-9 text-xs text-amber-200 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="font-mono-tech cursor-pointer rounded bg-amber-600 px-5 py-2.5 text-xs font-bold tracking-wider text-slate-950 uppercase transition-colors hover:bg-amber-500"
          >
            Расшифровать схрон
          </button>
        </form>
        {globalStatus && (
          <div
            className={`mt-2.5 flex items-center gap-2 rounded border px-3 py-2 font-mono-tech text-[11px] ${
              globalStatus.type === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-red-500/40 bg-red-500/10 text-red-300'
            }`}
          >
            {globalStatus.type === 'ok' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
            )}
            <span>{globalStatus.text}</span>
          </div>
        )}
      </div>

      {/* Island Map (Clean, Zoomable) */}
      <IslandMapView subtitle="КАРТА ОЛЕНЬЕГО ОСТРОВА (DEER ISLE)" />

      {/* 20 Stashes Grid + Selected Stash Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* 20 Stash Slots */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-6 lg:grid-cols-2 xl:grid-cols-4">
          {ISLAND_STASHES.map((st) => {
            const open = Boolean(unlockedStashes[st.id]);
            const selected = st.id === activeStash.id;
            return (
              <button
                key={st.id}
                onClick={() => {
                  setSelectedStashId(st.id);
                  if (open) setSelectedMapId(st.id);
                  setSlotKey('');
                  setSlotError('');
                }}
                className={`flex cursor-pointer flex-col justify-between rounded border p-3 text-left transition-all ${
                  selected
                    ? 'border-amber-400/70 bg-amber-500/15'
                    : open
                      ? 'border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-400/60'
                      : 'border-slate-800 bg-[#0a0f14] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-tech text-[11px] font-bold text-white">
                    {st.code}
                  </span>
                  {open ? (
                    <Unlock className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-red-400" />
                  )}
                </div>
                <div className="mt-2 font-mono-tech text-[10px]">
                  {open ? (
                    <span className="text-emerald-300">{st.gridCoord}</span>
                  ) : (
                    <span className="text-slate-500">ЗАШИФРОВАНО</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Stash Inspector */}
        <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5 lg:col-span-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
            <div>
              <span className="font-mono-tech text-[10px] text-amber-400 uppercase">
                СЛОТ ТАЙНИКА // {activeStash.code}
              </span>
              <h3 className="font-display mt-1 text-xl font-bold text-white uppercase">
                {isActiveOpen ? activeStash.title : `${activeStash.code} [ДАННЫЕ ЗАШИФРОВАНЫ]`}
              </h3>
            </div>
            {isActiveOpen && (
              <button
                onClick={() => onLockStash(activeStash.id)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/50 px-2.5 py-1 font-mono-tech text-[10px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
              >
                <Lock className="h-3 w-3" />
                <span>Скрыть</span>
              </button>
            )}
          </div>

          {!isActiveOpen ? (
            <form onSubmit={handleSlotUnlock} className="mt-4 space-y-3.5">
              <div className="rounded border border-slate-800 bg-black/45 p-3.5 text-xs text-slate-400">
                Координаты на карте, описание и фотография тайника{' '}
                <strong className="text-slate-200">{activeStash.code}</strong> скрыты. Введите
                индивидуальный пароль именно этого схрона.
              </div>

              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-amber-400" />
                <input
                  type={showSlotKey ? 'text' : 'password'}
                  value={slotKey}
                  onChange={(e) => {
                    setSlotKey(e.target.value);
                    if (slotError) setSlotError('');
                  }}
                  placeholder={`Пароль для ${activeStash.code}...`}
                  className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-2.5 pr-9 pl-9 text-xs text-amber-200 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSlotKey((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-slate-500 hover:text-slate-200"
                >
                  {showSlotKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {slotError && (
                <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
                  <span>{slotError}</span>
                </div>
              )}

              <button
                type="submit"
                className="font-mono-tech w-full cursor-pointer rounded bg-amber-600 px-4 py-2.5 text-xs font-bold tracking-wider text-slate-950 uppercase hover:bg-amber-500"
              >
                Открыть координаты схрона
              </button>

              {TERMINAL_CONFIG.showDemoStickyNote && (
                <button
                  type="button"
                  onClick={() => setSlotKey(activeStash.password)}
                  className="font-mono-tech w-full cursor-pointer rounded border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-[10px] text-amber-200 hover:bg-amber-400/20"
                >
                  Подставить тестовый ключ: {activeStash.password}
                </button>
              )}
            </form>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Photo slot */}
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
                      СНИМОК СХРОНА ОЖИДАЕТ ЗАГРУЗКИ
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
          )}
        </div>
      </div>
    </div>
  );
}
