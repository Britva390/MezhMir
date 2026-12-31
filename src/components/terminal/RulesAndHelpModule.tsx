import { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  ChevronDown,
  ChevronUp,
  Map as MapIcon,
  HelpCircle,
  Compass,
} from 'lucide-react';
import { OFFICIAL_RULES, RULE_CATEGORY_TABS } from '../../data/rulesData';

type RuleCategoryFilter = (typeof RULE_CATEGORY_TABS)[number]['id'];

export function RulesAndHelpModule() {
  const [viewMode, setViewMode] = useState<'guide' | 'rules'>('guide');
  const [category, setCategory] = useState<RuleCategoryFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string>(OFFICIAL_RULES[0]?.id ?? 'preamble');

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return OFFICIAL_RULES.filter((sec) => {
      if (category !== 'all' && sec.category !== category) return false;
      if (!q) return true;
      const body = sec.blocks
        .map((b) => `${b.heading ?? ''} ${b.items.join(' ')} ${b.warning ?? ''}`)
        .join(' ')
        .toLowerCase();
      return (
        sec.number.toLowerCase().includes(q) ||
        sec.title.toLowerCase().includes(q) ||
        sec.summary.toLowerCase().includes(q) ||
        body.includes(q)
      );
    });
  }, [category, search]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/40 bg-[#0a0f14] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] text-emerald-400 uppercase">
              СПРАВОЧНИК АРХИВА // MEZHMIR VIRUS RP
            </div>
            <h2 className="font-display text-xl font-bold text-white uppercase sm:text-2xl">
              Памятка по архиву и правила сервера
            </h2>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setViewMode('guide')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 font-mono-tech text-xs font-semibold uppercase ${
              viewMode === 'guide'
                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-black/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>О терминале</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('rules')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 font-mono-tech text-xs font-semibold uppercase ${
              viewMode === 'rules'
                ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-black/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Правила сервера ({OFFICIAL_RULES.length})</span>
          </button>
        </div>
      </div>

      {viewMode === 'guide' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-md border border-emerald-500/35 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-2.5 flex items-center gap-2 text-xs font-bold text-emerald-300 uppercase">
              <Compass className="h-4 w-4" />
              <span>Открытый архив АРМ-04 «Горизонт»</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
              <li>
                <strong className="text-emerald-300">Полный доступ без паролей:</strong> все дела
                персонала, испытуемых и особых объектов (1332, 1338, 6235), аудиозаписи, фотоархив,
                документы, квантовый комплекс и сводный реестр открыты для изучения.
              </li>
              <li>
                <strong className="text-cyan-300">Глобальный поиск (Ctrl+K):</strong> мгновенный
                поиск по всем досье, стенограммам, снимкам, документам, сывороткам, группировкам,
                схронам и правилам.
              </li>
              <li>
                <strong className="text-amber-300">Аудио и сканы документов:</strong> слушайте
                оригинальные записи и перехваты с перемоткой по стенограмме, а документы и формулы
                сывороток можно просматривать как в виде терминала, так и в виде оцифрованного
                скана.
              </li>
            </ul>
          </div>

          <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-2.5 flex items-center gap-2 text-xs font-bold text-cyan-300 uppercase">
              <MapIcon className="h-4 w-4" />
              <span>Карта, группировки и схроны</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
              <li>
                <strong className="text-emerald-300">Тактическая карта Deer Isle:</strong>{' '}
                масштабирование колёсиком или щипком, полноэкранный режим, ключевые объекты
                S.T.A.G., схроны и архивные зоны угроз.
              </li>
              <li>
                <strong className="text-cyan-300">Линейка маршрута и азимут:</strong> включите
                «Линейку» на карте и кликайте по точкам — система рассчитает дистанцию в метрах,
                азимут в градусах и примерное время пути.
              </li>
              <li>
                <strong className="text-purple-300">Оформление КПК:</strong> через кнопку «Стиль»
                в шапке можно выбрать любую из 7 тем экрана и при необходимости отключить
                звуковые эффекты терминала.
              </li>
            </ul>
          </div>
        </div>
      )}

      {viewMode === 'rules' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] p-3.5">
            <div className="flex flex-wrap gap-1.5">
              {RULE_CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`cursor-pointer rounded border px-2.5 py-1.5 font-mono-tech text-[11px] transition-colors ${
                    category === tab.id
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-black/40 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск по правилам..."
                className="font-mono-tech w-full rounded border border-slate-800 bg-black/60 py-1.5 pr-3 pl-9 text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredRules.map((sec) => {
              const isOpen = expandedId === sec.id || search.trim().length >= 2;
              return (
                <div
                  key={sec.id}
                  className="overflow-hidden rounded-md border border-slate-800 bg-[#0a0f14]"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? '' : sec.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.02]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tech rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          {sec.number}
                        </span>
                        <span className="font-display text-base font-bold text-white uppercase sm:text-lg">
                          {sec.title}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{sec.summary}</p>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="space-y-4 border-t border-slate-800/80 bg-black/35 px-4 py-4">
                      {sec.blocks.map((block, bIdx) => (
                        <div key={bIdx} className="space-y-2">
                          {block.heading && (
                            <div className="font-mono-tech text-xs font-bold text-emerald-300 uppercase">
                              {block.heading}
                            </div>
                          )}
                          <ul className="space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200 list-disc">
                            {block.items.map((item, iIdx) => (
                              <li key={iIdx}>{item}</li>
                            ))}
                          </ul>
                          {block.warning && (
                            <div className="rounded border border-red-500/40 bg-red-950/25 px-3 py-2 font-mono-tech text-[11px] text-red-200">
                              {block.warning}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
