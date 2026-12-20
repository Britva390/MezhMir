import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pin,
  Link2,
  Plus,
  Trash2,
  Sparkles,
  Save,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  User,
  Volume2,
  MapPin,
  StickyNote,
  X,
} from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  BoardLinkItem,
  BoardNodeItem,
  InvestigationBoardState,
  loadInvestigationBoard,
  saveInvestigationBoard,
} from '../../services/tacticalPdaService';

interface EvidencePoolItem {
  key: string;
  kind: BoardNodeItem['kind'];
  refId: string;
  title: string;
  subtitle: string;
  image?: string | null;
}

interface VerifiedThreadRule {
  id: string;
  title: string;
  summary: string;
  matchA: RegExp;
  matchB: RegExp;
}

const VERIFIED_THREAD_RULES: VerifiedThreadRule[] = [
  {
    id: 'volkov-serum',
    title: 'Волков и проект сыворотки / аэрозоля',
    summary:
      'Связь подтверждена: куратор Волков координировал испытания препарата и апрельский распыл.',
    matchA: /волков|volkov|медведев/i,
    matchB: /сыворот|аэрозол|вакцин|шприц|серия|exp-q|межмир/i,
  },
  {
    id: 'sokolova-db',
    title: 'Соколова и ключ к базе пациентов',
    summary:
      'Связь подтверждена: запись Соколовой (13:32) напрямую ведёт к архивной базе пациентов.',
    matchA: /соколов|sokolova/i,
    matchB: /пациент|баз|реестр|картотек|07|12|99/i,
  },
  {
    id: 'invictus-area42',
    title: 'Инвиктус, Район 42 и Маяк с литерой R',
    summary:
      'Связь подтверждена: шифр Инвиктуса сопоставляет сектор «Район 42» и ориентир маяка «R».',
    matchA: /инвиктус|invictus|шторм|радио|маяк/i,
    matchB: /42|район|кратер|r|бункер|катадин/i,
  },
  {
    id: 'koyol-lv',
    title: 'Койоль и Лагерь выживших [LV]',
    summary:
      'Связь подтверждена: полевые следы ведут к медику Койоль в контуре Лагеря выживших [LV].',
    matchA: /койоль|koyol/i,
    matchB: /лагер|lv|катализатор|капсул|сыворот/i,
  },
  {
    id: 'quantum-temple',
    title: 'Кратер, Древний храм и квантовые перехваты',
    summary:
      'Связь подтверждена: квантовые сбои концентрируются вокруг Кратера Барринджера, Склепа и Храма.',
    matchA: /кратер|склеп|храм|temple|barringer/i,
    matchB: /квант|перехват|туман|аномал|эксперимент/i,
  },
];

const KIND_META: Record<
  BoardNodeItem['kind'],
  { label: string; borderCls: string; badgeCls: string }
> = {
  person: {
    label: 'Досье',
    borderCls: 'border-emerald-500/50 bg-[#081310]',
    badgeCls: 'bg-emerald-500/20 text-emerald-300',
  },
  photo: {
    label: 'Фото',
    borderCls: 'border-amber-500/50 bg-[#141007]',
    badgeCls: 'bg-amber-500/20 text-amber-300',
  },
  doc: {
    label: 'Документ',
    borderCls: 'border-cyan-500/50 bg-[#071118]',
    badgeCls: 'bg-cyan-500/20 text-cyan-300',
  },
  audio: {
    label: 'Аудио',
    borderCls: 'border-fuchsia-500/50 bg-[#130816]',
    badgeCls: 'bg-fuchsia-500/20 text-fuchsia-300',
  },
  poi: {
    label: 'Локация',
    borderCls: 'border-sky-500/50 bg-[#071019]',
    badgeCls: 'bg-sky-500/20 text-sky-300',
  },
  custom: {
    label: 'Заметка',
    borderCls: 'border-yellow-400/60 bg-[#181506]',
    badgeCls: 'bg-yellow-500/20 text-yellow-200',
  },
};

export function InvestigationBoardModule() {
  const { profile, loreBundle } = usePlayerAuth();
  const [board, setBoard] = useState<InvestigationBoardState>({ nodes: [], links: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [poolFilter, setPoolFilter] = useState<'all' | BoardNodeItem['kind']>('all');

  // Linking mode
  const [linkMode, setLinkMode] = useState(false);
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const [pendingLinkLabel, setPendingLinkLabel] = useState('Связано по делу');

  // Custom note modal
  const [customTitle, setCustomTitle] = useState('');
  const [customText, setCustomText] = useState('');

  // Verified chains panel
  const [checkedThreads, setCheckedThreads] = useState<VerifiedThreadRule[] | null>(null);

  // Dragging ref
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    if (!profile?.id) return;
    void loadInvestigationBoard(profile.id).then((loaded) => {
      if (!alive) return;
      setBoard(loaded);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [profile?.id]);

  const evidencePool = useMemo<EvidencePoolItem[]>(() => {
    const list: EvidencePoolItem[] = [];
    const allPeople = [
      ...loreBundle.special,
      ...loreBundle.staff,
      ...loreBundle.patients,
    ];
    for (const p of allPeople) {
      list.push({
        key: `person:${p.id}`,
        kind: 'person',
        refId: p.id,
        title: p.name,
        subtitle: p.role || p.code || 'Персонал / Объект',
        image: p.photo || null,
      });
    }
    for (const ph of loreBundle.photos) {
      list.push({
        key: `photo:${ph.id}`,
        kind: 'photo',
        refId: ph.id,
        title: ph.title,
        subtitle: ph.date || 'Фотоархив',
        image: ph.src || null,
      });
    }
    for (const d of loreBundle.docs) {
      list.push({
        key: `doc:${d.id}`,
        kind: 'doc',
        refId: d.id,
        title: d.title,
        subtitle: d.filename || d.classification || 'Документ',
      });
    }
    for (const a of loreBundle.audio) {
      list.push({
        key: `audio:${a.id}`,
        kind: 'audio',
        refId: a.id,
        title: a.title,
        subtitle: a.speaker || 'Аудиозапись',
      });
    }
    for (const poi of loreBundle.islandPoints) {
      list.push({
        key: `poi:${poi.id}`,
        kind: 'poi',
        refId: poi.id,
        title: `${poi.code} · ${poi.name}`,
        subtitle: poi.gridCoord || 'Олений остров',
      });
    }
    return list;
  }, [loreBundle]);

  const persistBoard = useCallback(
    async (next: InvestigationBoardState) => {
      if (!profile?.id) return;
      setSaving(true);
      await saveInvestigationBoard(profile.id, next);
      setSaving(false);
      setSavedNotice('Доска сохранена');
      window.setTimeout(() => setSavedNotice(''), 2000);
    },
    [profile?.id]
  );

  const addEvidenceToBoard = (item: EvidencePoolItem) => {
    const exists = board.nodes.some(
      (n) => n.kind === item.kind && n.refId === item.refId
    );
    if (exists) return;
    const idx = board.nodes.length;
    const x = 14 + ((idx * 19) % 66);
    const y = 14 + ((idx * 17) % 62);
    const newNode: BoardNodeItem = {
      id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: item.kind,
      refId: item.refId,
      title: item.title,
      subtitle: item.subtitle,
      image: item.image ?? null,
      x,
      y,
    };
    const next: InvestigationBoardState = {
      ...board,
      nodes: [...board.nodes, newNode],
    };
    setBoard(next);
    void persistBoard(next);
  };

  const addCustomNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const newNode: BoardNodeItem = {
      id: `note-${Date.now()}`,
      kind: 'custom',
      refId: `custom-${Date.now()}`,
      title: customTitle.trim(),
      subtitle: customText.trim() || 'Гипотеза следователя',
      x: 35 + Math.round(Math.random() * 25),
      y: 25 + Math.round(Math.random() * 30),
    };
    const next: InvestigationBoardState = {
      ...board,
      nodes: [...board.nodes, newNode],
    };
    setBoard(next);
    setCustomTitle('');
    setCustomText('');
    void persistBoard(next);
  };

  const removeNode = (nodeId: string) => {
    const next: InvestigationBoardState = {
      nodes: board.nodes.filter((n) => n.id !== nodeId),
      links: board.links.filter((l) => l.fromId !== nodeId && l.toId !== nodeId),
    };
    setBoard(next);
    if (linkSourceId === nodeId) setLinkSourceId(null);
    void persistBoard(next);
  };

  const removeLink = (linkId: string) => {
    const next: InvestigationBoardState = {
      ...board,
      links: board.links.filter((l) => l.id !== linkId),
    };
    setBoard(next);
    void persistBoard(next);
  };

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    node: BoardNodeItem
  ) => {
    if (linkMode) {
      e.stopPropagation();
      if (!linkSourceId) {
        setLinkSourceId(node.id);
        return;
      }
      if (linkSourceId === node.id) {
        setLinkSourceId(null);
        return;
      }
      const duplicate = board.links.some(
        (l) =>
          (l.fromId === linkSourceId && l.toId === node.id) ||
          (l.fromId === node.id && l.toId === linkSourceId)
      );
      if (!duplicate) {
        const newLink: BoardLinkItem = {
          id: `lnk-${Date.now()}`,
          fromId: linkSourceId,
          toId: node.id,
          label: pendingLinkLabel.trim() || 'Связь',
        };
        const next: InvestigationBoardState = {
          ...board,
          links: [...board.links, newLink],
        };
        setBoard(next);
        void persistBoard(next);
      }
      setLinkSourceId(null);
      return;
    }

    if ((e.target as HTMLElement).closest('button')) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragStateRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
  };

  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const rect = boardRef.current?.getBoundingClientRect();
    if (!drag || !rect) return;
    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    const nx = Math.max(8, Math.min(92, Math.round((drag.origX + dxPct) * 10) / 10));
    const ny = Math.max(8, Math.min(92, Math.round((drag.origY + dyPct) * 10) / 10));

    setBoard((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === drag.nodeId ? { ...n, x: nx, y: ny } : n)),
    }));
  };

  const handleBoardPointerUp = () => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    setBoard((latest) => {
      void persistBoard(latest);
      return latest;
    });
  };

  const verifyThreads = () => {
    const matched: VerifiedThreadRule[] = [];
    for (const rule of VERIFIED_THREAD_RULES) {
      const ok = board.links.some((lnk) => {
        const a = board.nodes.find((n) => n.id === lnk.fromId);
        const b = board.nodes.find((n) => n.id === lnk.toId);
        if (!a || !b) return false;
        const textA = `${a.title} ${a.subtitle} ${lnk.label}`;
        const textB = `${b.title} ${b.subtitle} ${lnk.label}`;
        return (
          (rule.matchA.test(textA) && rule.matchB.test(textB)) ||
          (rule.matchA.test(textB) && rule.matchB.test(textA))
        );
      });
      if (ok) matched.push(rule);
    }
    setCheckedThreads(matched);
  };

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const renderKindIcon = (kind: BoardNodeItem['kind']) => {
    switch (kind) {
      case 'person':
        return <User className="h-3 w-3" />;
      case 'photo':
        return <ImageIcon className="h-3 w-3" />;
      case 'doc':
        return <FileText className="h-3 w-3" />;
      case 'audio':
        return <Volume2 className="h-3 w-3" />;
      case 'poi':
        return <MapPin className="h-3 w-3" />;
      case 'custom':
        return <StickyNote className="h-3 w-3" />;
    }
  };

  const filteredPool = evidencePool.filter((i) =>
    poolFilter === 'all' ? true : i.kind === poolFilter
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-500/35 bg-gradient-to-r from-[#17090b] via-[#110a0c] to-[#070b0f] p-4">
        <div>
          <div className="font-mono-tech flex items-center gap-2 text-[11px] font-bold tracking-widest text-red-400 uppercase">
            <Pin className="h-3.5 w-3.5" />
            <span>ОПЕРАТИВНЫЙ АНАЛИЗ // ДОСКА РАССЛЕДОВАНИЙ</span>
          </div>
          <h2 className="font-display mt-1 text-xl font-bold text-white uppercase sm:text-2xl">
            Доска улик и красных нитей
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Переносите открытые досье, фото, документы и локации на доску, перетаскивайте их и соединяйте красной нитью.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span className="font-mono-tech text-xs text-emerald-300">{savedNotice}</span>
          )}
          <button
            type="button"
            onClick={() => {
              setLinkMode((v) => !v);
              setLinkSourceId(null);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 font-mono-tech text-xs font-bold uppercase ${
              linkMode
                ? 'border-red-400 bg-red-600 text-white shadow-[0_0_12px_rgba(239,68,68,0.6)]'
                : 'border-red-500/45 bg-red-500/15 text-red-200 hover:bg-red-500/25'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>{linkMode ? 'Режим нити: ВКЛ' : 'Протянуть нить'}</span>
          </button>

          <button
            type="button"
            onClick={verifyThreads}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 font-mono-tech text-xs font-bold text-emerald-200 uppercase hover:bg-emerald-500/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Проверить версии</span>
          </button>

          <button
            type="button"
            onClick={() => void persistBoard(board)}
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-black/60 px-3 py-1.5 font-mono-tech text-xs text-slate-200 hover:border-emerald-500/50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? '...' : 'Сохранить'}</span>
          </button>
        </div>
      </div>

      {/* Link mode bar */}
      {linkMode && (
        <div className="flex flex-wrap items-center gap-3 rounded border border-red-500/40 bg-red-950/25 px-3.5 py-2.5 font-mono-tech text-xs text-red-200">
          <span>
            {linkSourceId
              ? 'Шаг 2: кликните по второй карточке для протяжки красной нити.'
              : 'Шаг 1: кликните по первой карточке на доске.'}
          </span>
          <input
            type="text"
            value={pendingLinkLabel}
            onChange={(e) => setPendingLinkLabel(e.target.value)}
            placeholder="Подпись на нити..."
            maxLength={40}
            className="rounded border border-red-500/40 bg-black/75 px-2.5 py-1 text-xs text-white focus:outline-none"
          />
        </div>
      )}

      {/* Checked story threads result */}
      {checkedThreads && (
        <div className="space-y-2 rounded-md border border-emerald-500/40 bg-[#07130e] p-3.5">
          <div className="flex items-center justify-between font-mono-tech text-xs font-bold text-emerald-300 uppercase">
            <span>
              Аналитический отчёт: подтверждено нитей — {checkedThreads.length}
            </span>
            <button
              type="button"
              onClick={() => setCheckedThreads(null)}
              className="cursor-pointer text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {checkedThreads.length === 0 ? (
            <p className="text-xs text-slate-300">
              Пока не обнаружено подтверждённых сюжетных пар. Соедините связанные между собой досье, документы, фото или локации красной нитью!
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {checkedThreads.map((t) => (
                <div
                  key={t.id}
                  className="rounded border border-emerald-500/30 bg-black/50 p-2.5"
                >
                  <div className="flex items-center gap-1.5 font-mono-tech text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.title}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{t.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Split: Evidence Drawer + Interactive Corkboard */}
      <div className="grid gap-4 lg:grid-cols-[290px_1fr]">
        {/* Left Evidence Drawer */}
        <div className="flex flex-col gap-3 rounded-md border border-slate-800 bg-[#070b0f] p-3">
          <div className="font-mono-tech text-xs font-bold text-slate-300 uppercase">
            Открытые улики ({evidencePool.length})
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                ['all', 'Все'],
                ['person', 'Люди'],
                ['doc', 'Доки'],
                ['photo', 'Фото'],
                ['audio', 'Аудио'],
                ['poi', 'Карта'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPoolFilter(k)}
                className={`cursor-pointer rounded border px-2 py-0.5 font-mono-tech text-[10px] uppercase ${
                  poolFilter === k
                    ? 'border-red-400 bg-red-500/20 text-red-200'
                    : 'border-slate-800 bg-black/50 text-slate-400 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
            {filteredPool.length === 0 ? (
              <div className="py-6 text-center font-mono-tech text-[11px] text-slate-500">
                Разблокируйте материалы в разделах терминала, чтобы закрепить их здесь.
              </div>
            ) : (
              filteredPool.map((item) => {
                const onBoard = board.nodes.some(
                  (n) => n.kind === item.kind && n.refId === item.refId
                );
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={onBoard}
                    onClick={() => addEvidenceToBoard(item)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded border p-2 text-left transition-colors ${
                      onBoard
                        ? 'cursor-default border-emerald-500/25 bg-emerald-950/15 opacity-55'
                        : 'border-slate-800 bg-black/55 hover:border-red-500/50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-mono-tech text-[10px] text-slate-400 uppercase">
                        {renderKindIcon(item.kind)}
                        <span>{KIND_META[item.kind].label}</span>
                      </div>
                      <div className="truncate font-mono-tech text-xs font-bold text-slate-100">
                        {item.title}
                      </div>
                      <div className="truncate text-[10px] text-slate-500">
                        {item.subtitle}
                      </div>
                    </div>
                    <Plus className="h-3.5 w-3.5 shrink-0 text-red-400" />
                  </button>
                );
              })
            )}
          </div>

          {/* Add Custom Sticky Note */}
          <form
            onSubmit={addCustomNote}
            className="space-y-1.5 border-t border-slate-800 pt-3"
          >
            <div className="font-mono-tech text-[10px] font-bold text-yellow-300 uppercase">
              + Своя заметка / гипотеза
            </div>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Заголовок стикера..."
              maxLength={48}
              className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Краткая мысль..."
              maxLength={100}
              className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-2.5 py-1.5 text-xs text-slate-200"
            />
            <button
              type="submit"
              disabled={!customTitle.trim()}
              className="w-full cursor-pointer rounded bg-yellow-500/85 py-1.5 font-mono-tech text-[11px] font-bold text-slate-950 uppercase hover:bg-yellow-400 disabled:opacity-40"
            >
              Приколоть стикер
            </button>
          </form>
        </div>

        {/* Right Interactive Corkboard */}
        <div
          ref={boardRef}
          onPointerMove={handleBoardPointerMove}
          onPointerUp={handleBoardPointerUp}
          onPointerCancel={handleBoardPointerUp}
          style={{
            backgroundImage:
              'radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
          className="relative min-h-[540px] w-full overflow-hidden rounded-md border-2 border-slate-800 bg-[#0b0e12] shadow-inner select-none"
        >
          {loading ? (
            <div className="flex h-full min-h-[540px] items-center justify-center font-mono-tech text-xs text-slate-400">
              Развёртывание доски расследований...
            </div>
          ) : board.nodes.length === 0 ? (
            <div className="flex h-full min-h-[540px] flex-col items-center justify-center p-6 text-center font-mono-tech text-xs text-slate-500">
              <Pin className="mb-2 h-7 w-7 text-red-500/60" />
              <p>Доска пуста.</p>
              <p className="mt-1 max-w-sm text-[11px]">
                Нажмите на любую открытую улику слева или приколите свой стикер, чтобы начать собирать схему заговора «МежМир».
              </p>
            </div>
          ) : (
            <>
              {/* Red Strings SVG Layer */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              >
                {board.links.map((lnk) => {
                  const a = board.nodes.find((n) => n.id === lnk.fromId);
                  const b = board.nodes.find((n) => n.id === lnk.toId);
                  if (!a || !b) return null;
                  return (
                    <line
                      key={lnk.id}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#ef4444"
                      strokeWidth={0.45}
                      strokeOpacity={0.85}
                    />
                  );
                })}
              </svg>

              {/* Link Labels */}
              {board.links.map((lnk) => {
                const a = board.nodes.find((n) => n.id === lnk.fromId);
                const b = board.nodes.find((n) => n.id === lnk.toId);
                if (!a || !b) return null;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                return (
                  <div
                    key={`lbl-${lnk.id}`}
                    style={{
                      left: `${mx}%`,
                      top: `${my}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="absolute z-20 flex items-center gap-1 rounded border border-red-500/60 bg-black/90 px-1.5 py-0.5 font-mono-tech text-[9px] text-red-200 shadow"
                  >
                    <span>{lnk.label}</span>
                    <button
                      type="button"
                      onClick={() => removeLink(lnk.id)}
                      className="cursor-pointer text-red-400 hover:text-white"
                      title="Убрать нить"
                    >
                      ×
                    </button>
                  </div>
                );
              })}

              {/* Draggable Evidence Cards */}
              {board.nodes.map((node) => {
                const meta = KIND_META[node.kind];
                const isSelectedSource = linkSourceId === node.id;
                return (
                  <div
                    key={node.id}
                    onPointerDown={(e) => handleCardPointerDown(e, node)}
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute z-30 w-44 touch-none rounded border p-2.5 shadow-xl transition-shadow ${
                      meta.borderCls
                    } ${
                      linkMode ? 'cursor-pointer hover:ring-2 hover:ring-red-400' : 'cursor-grab active:cursor-grabbing'
                    } ${isSelectedSource ? 'ring-2 ring-red-400 shadow-[0_0_16px_rgba(239,68,68,0.6)]' : ''}`}
                  >
                    {/* Red Pin */}
                    <div className="mx-auto -mt-4 mb-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-red-200 bg-red-600 shadow" />

                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-tech text-[9px] font-bold uppercase ${meta.badgeCls}`}
                      >
                        {renderKindIcon(node.kind)}
                        <span>{meta.label}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeNode(node.id)}
                        className="cursor-pointer text-slate-500 hover:text-red-400"
                        title="Снять с доски"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>

                    {node.image && (
                      <img
                        src={resolveSrc(node.image)}
                        alt={node.title}
                        draggable={false}
                        className="mt-1.5 h-16 w-full rounded object-cover opacity-90"
                      />
                    )}

                    <div className="mt-1.5 font-mono-tech text-[11px] font-bold leading-tight text-white">
                      {node.title}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[10px] text-slate-400">
                      {node.subtitle}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
