import { useMemo, useState } from 'react';
import { FileText, Search, ChevronDown, ExternalLink, ShieldAlert } from 'lucide-react';
import { TerminalDocument } from '../../config/terminalData';
import { OFFICIAL_RULES, RULE_CATEGORY_TABS } from '../../data/rulesData';

interface DocsModuleProps {
  docs: TerminalDocument[];
  selectedDocId: string;
  onSelectDoc: (id: string) => void;
}

const DOC_BADGE: Record<TerminalDocument['category'], { label: string; cls: string }> = {
  lore: { label: 'ХРОНИКА', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300' },
  report: { label: 'ОТЧЁТ НИИ', cls: 'border-red-500/40 bg-red-500/10 text-red-300' },
  protocol: { label: 'УСТАВ RP', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' },
  system: { label: 'СИСТЕМА', cls: 'border-slate-600 bg-slate-800 text-slate-300' },
};

type RuleTabId = (typeof RULE_CATEGORY_TABS)[number]['id'];

export function DocsModule({ docs, selectedDocId, onSelectDoc }: DocsModuleProps) {
  const activeDoc = docs.find((d) => d.id === selectedDocId) ?? docs[0];

  // State for embedded Rules Viewer when activeDoc.isRulesDoc is true
  const [ruleTab, setRuleTab] = useState<RuleTabId>('all');
  const [ruleQuery, setRuleQuery] = useState('');
  const [openRuleIds, setOpenRuleIds] = useState<Record<string, boolean>>({
    preamble: true,
    'sec-1': true,
  });

  const filteredRules = useMemo(() => {
    const q = ruleQuery.trim().toLowerCase();
    return OFFICIAL_RULES.filter((sec) => {
      const okTab = ruleTab === 'all' || sec.category === ruleTab;
      if (!q) return okTab;
      return (
        sec.number.toLowerCase().includes(q) ||
        sec.title.toLowerCase().includes(q) ||
        sec.summary.toLowerCase().includes(q) ||
        sec.blocks.some(
          (b) =>
            (b.heading && b.heading.toLowerCase().includes(q)) ||
            b.items.some((item) => item.toLowerCase().includes(q))
        )
      );
    });
  }, [ruleTab, ruleQuery]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Left Docs List */}
      <div className="space-y-2 lg:col-span-4">
        <div className="rounded border border-slate-800 bg-[#0a0f14] px-3.5 py-2.5 font-mono-tech text-xs text-slate-400">
          ДОКУМЕНТЫ И ОТЧЁТЫ ({docs.length})
        </div>

        {docs.map((doc) => {
          const selected = activeDoc?.id === doc.id;
          const badge = DOC_BADGE[doc.category];
          return (
            <button
              key={doc.id}
              onClick={() => onSelectDoc(doc.id)}
              className={`w-full cursor-pointer rounded border p-3.5 text-left transition-all ${
                selected
                  ? 'border-emerald-500/60 bg-emerald-500/10'
                  : 'border-slate-800 bg-[#0a0f14] hover:border-slate-700 hover:bg-[#0e151c]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech truncate text-[10px] text-slate-400">
                  {doc.filename}
                </span>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-tech text-[9px] uppercase ${badge.cls}`}
                >
                  {badge.label}
                </span>
              </div>
              <div className="mt-1.5 flex items-start gap-2">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span className="text-sm font-semibold text-white">{doc.title}</span>
              </div>
              <div className="mt-1.5 font-mono-tech text-[10px] text-slate-500">
                {doc.author} · {doc.date}
              </div>
            </button>
          );
        })}
      </div>

      {/* Right Document Reader */}
      {activeDoc && (
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-5 sm:p-7 lg:col-span-8">
          <div className="border-b border-slate-800 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] tracking-wider text-emerald-400 uppercase">
                {activeDoc.classification}
              </span>
              <span className="font-mono-tech text-xs text-slate-500">{activeDoc.filename}</span>
            </div>
            <h2 className="font-display mt-2 text-2xl font-bold tracking-wide text-white uppercase sm:text-3xl">
              {activeDoc.title}
            </h2>
            <div className="mt-2 font-mono-tech text-xs text-slate-400">
              Автор: {activeDoc.author} · Дата: {activeDoc.date}
            </div>
          </div>

          {activeDoc.isRulesDoc ? (
            <div className="mt-5 space-y-4">
              <div className="flex flex-col justify-between gap-3 rounded border border-slate-800 bg-black/35 p-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={ruleQuery}
                    onChange={(e) => setRuleQuery(e.target.value)}
                    placeholder="Поиск по 20 разделам правил (ЗЗ, КЗ, плен, рейд...)"
                    className="font-mono-tech w-full rounded border border-slate-800 bg-[#05080b] py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <a
                  href="https://docs.google.com/document/d/1GV4c2yoqlLGPMgjhQT2wGWQ7CSCl2jyZEXejjf7BFj0/edit?pli=1&tab=t.vmlz6oineg3p"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-3 py-2 font-mono-tech text-[11px] text-slate-200 hover:border-emerald-500"
                >
                  <span>Google Docs</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {!ruleQuery.trim() && (
                <div className="flex flex-wrap gap-1.5">
                  {RULE_CATEGORY_TABS.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setRuleTab(t.id)}
                      className={`cursor-pointer rounded px-2.5 py-1 font-mono-tech text-[11px] transition-colors ${
                        ruleTab === t.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800/70 text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}

              {ruleQuery.trim() && (
                <div className="flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 font-mono-tech text-xs text-emerald-200">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Найдено разделов: {filteredRules.length}</span>
                </div>
              )}

              <div className="space-y-2.5">
                {filteredRules.map((sec) => {
                  const isOpen = Boolean(openRuleIds[sec.id]) || Boolean(ruleQuery.trim());
                  return (
                    <div
                      key={sec.id}
                      className="overflow-hidden rounded border border-slate-800 bg-black/30"
                    >
                      <button
                        onClick={() =>
                          setOpenRuleIds((prev) => ({ ...prev, [sec.id]: !prev[sec.id] }))
                        }
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tech rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-400">
                            {sec.number}
                          </span>
                          <div>
                            <div className="text-sm font-semibold text-white">{sec.title}</div>
                            <div className="text-xs text-slate-400">{sec.summary}</div>
                          </div>
                        </div>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                            isOpen ? 'rotate-180 text-white' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="space-y-3 border-t border-slate-800 bg-[#070a0e] px-4 py-4">
                          {sec.blocks.map((block, idx) => (
                            <div key={idx} className="space-y-1.5">
                              {block.heading && (
                                <div className="font-mono-tech text-xs font-semibold text-emerald-400 uppercase">
                                  {block.heading}
                                </div>
                              )}
                              <ul className="space-y-1.5">
                                {block.items.map((item, i) => (
                                  <li
                                    key={i}
                                    className="flex items-start gap-2 text-xs leading-relaxed text-slate-300 sm:text-sm"
                                  >
                                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {activeDoc.paragraphs.map((sec, idx) => (
                <article
                  key={idx}
                  className="rounded border border-slate-800/80 bg-black/30 p-4 sm:p-5"
                >
                  {(sec.heading || sec.meta) && (
                    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-2">
                      {sec.heading && (
                        <h3 className="font-display text-lg font-bold tracking-wide text-emerald-300 uppercase">
                          {sec.heading}
                        </h3>
                      )}
                      {sec.meta && (
                        <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                          {sec.meta}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="space-y-3">
                    {sec.body.map((p, pIdx) => (
                      <p key={pIdx} className="text-sm leading-relaxed text-slate-200 sm:text-[15px]">
                        {p}
                      </p>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
