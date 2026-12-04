import { useRef, useState } from 'react';
import { FileText, Lock, Terminal, Unlock } from 'lucide-react';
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
  const [counterTraceOpen, setCounterTraceOpen] = useState(false);

  if (!isUnlocked) {
    return <DocsLockGate onUnlock={onUnlock} />;
  }

  if (counterTraceOpen) {
    return (
      <DocsLockGate
        onUnlock={onUnlock}
        counterTraceOnly
        onCloseCounterTrace={() => setCounterTraceOpen(false)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
          <Unlock className="h-3.5 w-3.5" />
          <span>СЕКРЕТНЫЕ ДОКУМЕНТЫ РАСШИФРОВАНЫ ({docs.length} ФАЙЛ.)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCounterTraceOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-cyan-500/45 bg-cyan-500/10 px-2.5 py-1 font-mono-tech text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            <Terminal className="h-3 w-3" />
            <span>[CMD] Контр-пеленгация S.T.A.G.</span>
          </button>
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
        {activeDoc && (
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
      </div>
    </div>
  );
}
