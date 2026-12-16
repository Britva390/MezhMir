import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  User,
  Headphones,
  Image as ImageIcon,
  FileText,
  FolderLock,
  Package,
  Shield,
  BookOpen,
} from 'lucide-react';
import { OFFICIAL_RULES } from '../../data/rulesData';
import {
  ALLOWED_MINIMAL_PATIENT_IDS,
  ALLOWED_MINIMAL_PHOTO_IDS,
  ALLOWED_MINIMAL_STAFF_IDS,
} from '../../config/visibilityRules';
import { PersistedUnlockState } from '../../services/playerAuthService';
import { usePlayerAuth } from '../../context/PlayerAuthContext';

export type SearchDestination =
  | { type: 'person'; personId: string }
  | { type: 'audio'; audioId: string }
  | { type: 'photo'; photoId: string }
  | { type: 'doc'; docId: string }
  | { type: 'registry' }
  | { type: 'stash'; stashId: string }
  | { type: 'island' }
  | { type: 'help' };

interface SearchHit {
  id: string;
  kindLabel: string;
  title: string;
  subtitle: string;
  icon: 'person' | 'audio' | 'photo' | 'doc' | 'registry' | 'stash' | 'faction' | 'rule';
  dest: SearchDestination;
}

interface GlobalSearchModalProps {
  open: boolean;
  unlocks: PersistedUnlockState;
  hiddenTabs: string[];
  hideSpoilers?: boolean;
  onClose: () => void;
  onNavigate: (dest: SearchDestination) => void;
}

export function GlobalSearchModal({
  open,
  unlocks,
  hiddenTabs,
  hideSpoilers = false,
  onClose,
  onNavigate,
}: GlobalSearchModalProps) {
  const { loreBundle } = usePlayerAuth();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: SearchHit[] = [];

    const peopleDossiers = [
      ...loreBundle.special,
      ...loreBundle.patients,
      ...loreBundle.staff,
    ];
    if (!hiddenTabs.includes('people')) {
      for (const p of peopleDossiers) {
        if (!unlocks[p.category]) continue;
        if (hideSpoilers) {
          if (p.category === 'staff' && !ALLOWED_MINIMAL_STAFF_IDS.has(p.id)) continue;
          if (p.category === 'patients' && !ALLOWED_MINIMAL_PATIENT_IDS.has(p.id)) continue;
        }
        const hay = `${p.code} ${p.name} ${p.callsign} ${p.role} ${p.bio} ${p.tags.join(' ')}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `p-${p.id}`,
            kindLabel: 'Досье',
            title: `${p.code} — ${p.callsign}`,
            subtitle: `${p.name} · ${p.role}`,
            icon: 'person',
            dest: { type: 'person', personId: p.id },
          });
        }
      }
    }

    if (!hiddenTabs.includes('audio') && unlocks.audio) {
      for (const a of loreBundle.audio) {
        const hay = `${a.code} ${a.title} ${a.speaker} ${a.location}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `a-${a.id}`,
            kindLabel: 'Аудио',
            title: `${a.code} — ${a.title}`,
            subtitle: `${a.speaker} · ${a.location}`,
            icon: 'audio',
            dest: { type: 'audio', audioId: a.id },
          });
        }
      }
    }

    if (!hiddenTabs.includes('photos') && unlocks.photos) {
      for (const ph of loreBundle.photos) {
        if (hideSpoilers && !ALLOWED_MINIMAL_PHOTO_IDS.has(ph.id)) continue;
        const hay = `${ph.filename} ${ph.title} ${ph.sector} ${ph.description}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `ph-${ph.id}`,
            kindLabel: 'Фото',
            title: `${ph.filename} — ${ph.title}`,
            subtitle: `${ph.sector} · ${ph.date}`,
            icon: 'photo',
            dest: { type: 'photo', photoId: ph.id },
          });
        }
      }
    }

    if (!hiddenTabs.includes('docs') && unlocks.docs) {
      for (const d of loreBundle.docs) {
        const text = d.paragraphs.map((p) => `${p.heading ?? ''} ${p.body.join(' ')}`).join(' ');
        const hay = `${d.filename} ${d.title} ${d.author} ${text}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `d-${d.id}`,
            kindLabel: 'Документ',
            title: d.title,
            subtitle: `${d.filename} · ${d.author}`,
            icon: 'doc',
            dest: { type: 'doc', docId: d.id },
          });
        }
      }
    }

    if (!hiddenTabs.includes('registry') && unlocks.registry && loreBundle.registry) {
      for (const exp of loreBundle.registry.experiments) {
        const hay = `${exp.code} ${exp.title} ${exp.goal} ${exp.result}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `exp-${exp.code}`,
            kindLabel: 'Реестр дампа',
            title: `${exp.code} — ${exp.title}`,
            subtitle: exp.groupLabel,
            icon: 'registry',
            dest: { type: 'registry' },
          });
        }
      }
      for (const s of loreBundle.registry.serums) {
        const hay = `${s.id} ${s.name} ${s.purpose} ${s.sideEffects} ${s.detailedCard.overview}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `ser-${s.id}`,
            kindLabel: 'Сыворотка',
            title: s.name,
            subtitle: s.statusTag,
            icon: 'registry',
            dest: { type: 'registry' },
          });
        }
      }
    }

    if (!hiddenTabs.includes('island') && unlocks.island) {
      for (const fac of loreBundle.islandFactions) {
        if (!unlocks.factions[fac.id]) continue;
        const hay = `${fac.code} ${fac.name} ${fac.territory} ${fac.summary}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `fac-${fac.id}`,
            kindLabel: 'Группировка',
            title: `${fac.code} — ${fac.name}`,
            subtitle: fac.territory,
            icon: 'faction',
            dest: { type: 'island' },
          });
        }
      }
    }

    if (!hiddenTabs.includes('stashes') && unlocks.stashes) {
      for (const st of loreBundle.stashes) {
        if (!unlocks.unlockedStashes[st.id]) continue;
        const hay = `${st.code} ${st.title} ${st.gridCoord} ${st.sectorHint}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `st-${st.id}`,
            kindLabel: 'Схрон',
            title: `${st.code} — ${st.title}`,
            subtitle: `${st.gridCoord} · ${st.sectorHint}`,
            icon: 'stash',
            dest: { type: 'stash', stashId: st.id },
          });
        }
      }
    }

    if (!hiddenTabs.includes('help')) {
      for (const r of OFFICIAL_RULES) {
        const body = r.blocks.map((b) => `${b.heading ?? ''} ${b.items.join(' ')}`).join(' ');
        const hay = `${r.number} ${r.title} ${r.summary} ${body}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `rule-${r.id}`,
            kindLabel: 'Правила',
            title: `${r.number} — ${r.title}`,
            subtitle: r.summary,
            icon: 'rule',
            dest: { type: 'help' },
          });
        }
      }
    }

    return hits.slice(0, 25);
  }, [query, unlocks, hiddenTabs, hideSpoilers, loreBundle]);

  if (!open) return null;

  const renderIcon = (icon: SearchHit['icon']) => {
    switch (icon) {
      case 'person':
        return <User className="h-4 w-4 text-emerald-400" />;
      case 'audio':
        return <Headphones className="h-4 w-4 text-cyan-400" />;
      case 'photo':
        return <ImageIcon className="h-4 w-4 text-amber-300" />;
      case 'doc':
        return <FileText className="h-4 w-4 text-emerald-300" />;
      case 'registry':
        return <FolderLock className="h-4 w-4 text-purple-300" />;
      case 'stash':
        return <Package className="h-4 w-4 text-amber-400" />;
      case 'faction':
        return <Shield className="h-4 w-4 text-red-400" />;
      case 'rule':
        return <BookOpen className="h-4 w-4 text-slate-300" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 p-3 pt-12 backdrop-blur-xs sm:p-6 sm:pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-md border border-emerald-500/45 bg-[#080d12] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-emerald-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по открытым архивам: Объект 1332, Омега-Ц, правило, схрон..."
            className="font-mono-tech min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none sm:text-sm"
          />
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-slate-700 bg-black/50 p-1 text-slate-400 hover:border-red-500/50 hover:text-red-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-3">
          {query.trim().length < 2 ? (
            <div className="py-8 text-center font-mono-tech text-xs text-slate-500">
              Введите минимум 2 символа. Поиск работает только по расшифрованным вами
              разделам терминала.
            </div>
          ) : results.length === 0 ? (
            <div className="py-8 text-center font-mono-tech text-xs text-slate-500">
              Ничего не найдено среди открытых материалов.
            </div>
          ) : (
            <div className="space-y-1.5">
              {results.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    onNavigate(hit.dest);
                    onClose();
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded border border-slate-800 bg-black/45 px-3 py-2.5 text-left transition-colors hover:border-emerald-500/55 hover:bg-emerald-500/10"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0">{renderIcon(hit.icon)}</span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white sm:text-sm">
                        {hit.title}
                      </div>
                      <div className="truncate font-mono-tech text-[10px] text-slate-400">
                        {hit.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded border border-slate-700 bg-black/60 px-2 py-0.5 font-mono-tech text-[10px] text-emerald-300 uppercase">
                    {hit.kindLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
