import { useRef, useState } from 'react';
import { FileText, Lock, Stamp, Terminal, Unlock } from 'lucide-react';
import { TerminalDocument } from '../../config/terminalData';
import { DocsLockGate } from './DocsLockGate';
import { ScrambleText } from './ScrambleText';

interface DocsModuleProps {
  docs: TerminalDocument[];
  selectedDocId: string;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onSelectDoc: (id: string) => void;
}

const DOC_BADGE: Record<TerminalDocument['category'], { label: string; cls: string }> = {
  lore: { label: 'СВОДКА', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300' },
  report: { label: 'ОТЧЁТ S.T.A.G.', cls: 'border-red-500/40 bg-red-500/10 text-red-300' },
  protocol: { label: 'ПРОТОКОЛ', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' },
  system: { label: 'ДИРЕКТИВА', cls: 'border-slate-600 bg-slate-800 text-slate-300' },
};

/**
 * Стилизует маркеры [ДАННЫЕ УДАЛЕНЫ] / [ИЗЪЯТО] / [ФАЙЛ ОТСУТСТВУЕТ] на скане как чёрные цензурные плашки
 */
function renderScanLineWithRedactions(text: string) {
  const parts = text.split(/(\[[^\]]+\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('[') && part.endsWith(']')) {
      const upper = part.toUpperCase();
      const isRedacted =
        upper.includes('УДАЛЕН') ||
        upper.includes('ИЗЪЯТ') ||
        upper.includes('ОТСУТСТВУЕТ') ||
        upper.includes('ЗАСЕКРЕЧ') ||
        upper.includes('СТЁРТ');
      if (isRedacted) {
        return (
          <span
            key={idx}
            className="mx-0.5 inline-block rounded-[2px] bg-[#1a1612] px-1.5 py-0.2 font-bold text-[#f2ead7]"
          >
            {part}
          </span>
        );
      }
      return (
        <span key={idx} className="font-bold text-[#7a1c1c]">
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function DocsModule({
  docs,
  selectedDocId,
  isUnlocked,
  onUnlock,
  onLock,
  onSelectDoc,
}: DocsModuleProps) {
  const activeDoc = docs.find((d) => d.id === selectedDocId) ?? docs[0];
  const readerRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'terminal' | 'scan'>('terminal');

  if (!isUnlocked) {
    return <DocsLockGate onUnlock={onUnlock} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
          <Unlock className="h-3.5 w-3.5" />
          <span>СЕКРЕТНЫЕ ДОКУМЕНТЫ РАСШИФРОВАНЫ ({docs.length} ФАЙЛ.)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded border border-slate-700 bg-black/50 p-0.5 font-mono-tech text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode('terminal')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 transition-colors ${
                viewMode === 'terminal'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Terminal className="h-3 w-3" />
              <span>Терминал</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('scan')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 transition-colors ${
                viewMode === 'scan'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="h-3 w-3" />
              <span>Скан оригинала</span>
            </button>
          </div>

          <button
            onClick={onLock}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
          >
            <Lock className="h-3 w-3" />
            <span>Зашифровать документы</span>
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Docs List */}
        <div className="space-y-2 lg:col-span-4">
          <div className="rounded border border-slate-800 bg-[#0a0f14] px-3.5 py-2.5 font-mono-tech text-xs text-slate-400">
            АРХИВ ДОКУМЕНТОВ ({docs.length})
          </div>

          {docs.map((doc) => {
            const selected = activeDoc?.id === doc.id;
            const badge = DOC_BADGE[doc.category];
            return (
              <button
                key={doc.id}
                onClick={() => {
                  onSelectDoc(doc.id);
                  if (window.innerWidth < 1024) {
                    setTimeout(() => {
                      readerRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }, 50);
                  }
                }}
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
        {activeDoc && viewMode === 'terminal' && (
          <div
            ref={readerRef}
            className="scroll-mt-28 rounded border border-slate-800 bg-[#0a0f14] p-4 sm:p-7 lg:col-span-8"
          >
            <div className="border-b border-slate-800 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech text-[11px] tracking-wider text-emerald-400 uppercase">
                  {activeDoc.classification}
                </span>
                <span className="font-mono-tech text-xs text-slate-500">{activeDoc.filename}</span>
              </div>
              <h2 className="font-display mt-2 text-2xl font-bold tracking-wide text-white uppercase sm:text-3xl">
                <ScrambleText text={activeDoc.title} durationMs={460} />
              </h2>
              <div className="mt-2 font-mono-tech text-xs text-slate-400">
                Автор: {activeDoc.author} · Дата: {activeDoc.date}
              </div>
            </div>

            <div className="mt-5 space-y-6">
              {activeDoc.paragraphs.map((p, idx) => (
                <div key={idx} className="space-y-2.5">
                  {p.heading && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-emerald-300 uppercase">
                        {p.heading}
                      </h3>
                      {p.meta && (
                        <span className="font-mono-tech text-[11px] text-slate-500">{p.meta}</span>
                      )}
                    </div>
                  )}
                  <div className="space-y-2.5">
                    {p.body.map((text, bIdx) => (
                      <p key={bIdx} className="text-sm leading-relaxed text-slate-300">
                        {text}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Right Document Reader — Оцифрованный скан бумажного документа */}
        {activeDoc && viewMode === 'scan' && (
          <div
            ref={readerRef}
            className="relative scroll-mt-28 overflow-hidden rounded border border-[#96876d] bg-gradient-to-br from-[#f4ecd8] via-[#eae0c4] to-[#ded0ae] p-5 text-[#221d17] shadow-2xl sm:p-8 lg:col-span-8"
            style={{
              backgroundImage:
                'radial-gradient(circle at 90% 10%, rgba(120, 88, 48, 0.14), transparent 45%), repeating-linear-gradient(0deg, rgba(35,30,24,0.025) 0px, rgba(35,30,24,0.025) 1px, transparent 1px, transparent 3px)',
            }}
          >
            {/* Перфорация скоросшивателя */}
            <div className="pointer-events-none absolute top-0 bottom-0 left-2 flex flex-col justify-around py-10">
              <span className="h-3 w-3 rounded-full border border-[#8e8068] bg-[#0a0f14]/85 shadow-inner" />
              <span className="h-3 w-3 rounded-full border border-[#8e8068] bg-[#0a0f14]/85 shadow-inner" />
              <span className="h-3 w-3 rounded-full border border-[#8e8068] bg-[#0a0f14]/85 shadow-inner" />
            </div>

            <div className="relative pl-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#383026] pb-3.5 font-mono-tech">
                <div>
                  <div className="text-[10px] font-bold tracking-widest text-[#564b3e] uppercase">
                    S.T.A.G. INDUSTRIES // ОЦИФРОВАННЫЙ ОРИГИНАЛ АРМ-04
                  </div>
                  <div className="mt-1 text-xs text-[#645748]">ФАЙЛ: {activeDoc.filename}</div>
                </div>
                <span className="inline-flex rotate-[-4deg] items-center gap-1.5 border-2 border-[#8c1d1d]/85 bg-[#8c1d1d]/10 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-[#8c1d1d] uppercase">
                  <Stamp className="h-3 w-3" />
                  <span>{activeDoc.classification}</span>
                </span>
              </div>

              <h2 className="mt-4 font-mono-tech text-xl font-extrabold tracking-wide text-[#1c1712] uppercase sm:text-2xl">
                {activeDoc.title}
              </h2>
              <div className="mt-1.5 border-b border-dashed border-[#a6977b] pb-3 font-mono-tech text-xs text-[#54483a]">
                ИСПОЛНИТЕЛЬ / АВТОР: <strong>{activeDoc.author}</strong> · ДАТА:{' '}
                <strong>{activeDoc.date}</strong>
              </div>

              <div className="mt-5 space-y-6 font-mono-tech">
                {activeDoc.paragraphs.map((p, idx) => (
                  <div key={idx} className="space-y-2">
                    {p.heading && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-[#8c1d1d] pl-3">
                        <h3 className="text-sm font-extrabold text-[#1f1a14] uppercase">
                          {p.heading}
                        </h3>
                        {p.meta && <span className="text-[11px] text-[#66594a]">{p.meta}</span>}
                      </div>
                    )}
                    <div className="space-y-2 text-xs leading-relaxed text-[#2a231b] sm:text-[13px]">
                      {p.body.map((text, bIdx) => (
                        <p key={bIdx}>{renderScanLineWithRedactions(text)}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#383026] pt-3 font-mono-tech text-[10px] text-[#594d3f]">
                <span>ПОДПИСЬ ОТВЕТСТВЕННОГО: {activeDoc.author}</span>
                <span>АРХИВНАЯ КОПИЯ // АРМ-04 «ГОРИЗОНТ»</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
