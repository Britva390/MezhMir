import { useState } from 'react';
import {
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  Radio,
  ShieldAlert,
  Stamp,
  Unlock,
  ZoomIn,
} from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';

interface InvictusArea42EvidenceProps {
  onZoomImage: (img: { src: string; caption: string }) => void;
  compact?: boolean;
}

export function InvictusArea42Evidence({
  onZoomImage,
  compact = false,
}: InvictusArea42EvidenceProps) {
  const { profile, effectiveIsAdmin, verifyUnlock, loreBundle, refreshLoreBundle } =
    usePlayerAuth();
  const [viewMode, setViewMode] = useState<'photos' | 'scan'>('photos');
  const [passInput, setPassInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isUnlocked = Boolean(effectiveIsAdmin || profile?.unlockedState?.area42);
  const intel = loreBundle.area42Intel;

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = passInput.trim();
    if (!cleaned) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await verifyUnlock({
        scope: 'section',
        targetId: 'area42',
        enteredPassword: cleaned,
        logTargetKey: 'AREA42_QUEST',
      });
      if (!res.ok) {
        setErrorMsg(
          res.networkError
            ? `[СЕТЬ / СЕРВЕР] ${res.error ?? 'Нет связи с сервером проверки.'}`
            : res.rateLimited
              ? `[ЗАЩИТА] ${res.error}`
              : '[ERR 403] Неверный составной ключ. Сложите числовые подсказки с записки и литеру с маяка.'
        );
        return;
      }
      setPassInput('');
      await refreshLoreBundle();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3.5 rounded-md border border-cyan-500/40 bg-[#060d14] p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div>
          <div className="font-mono-tech text-[10px] tracking-[0.18em] text-cyan-400 uppercase">
            ПОЛЕВЫЕ УЛИКИ // USS INVICTUS → МАЯК → СЕКТОР 42
          </div>
          <h4 className="font-display mt-0.5 text-base font-bold text-white uppercase">
            Загадка «7,5 миллионов лет» и метка с маяка
          </h4>
        </div>

        <div className="inline-flex overflow-hidden rounded border border-slate-700 bg-black/55 p-0.5 font-mono-tech text-[10px]">
          <button
            type="button"
            onClick={() => setViewMode('photos')}
            className={`cursor-pointer rounded px-2 py-1 transition-colors ${
              viewMode === 'photos'
                ? 'bg-cyan-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Фотоархив (2)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('scan')}
            className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 transition-colors ${
              viewMode === 'scan'
                ? 'bg-amber-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="h-3 w-3" />
            <span>Оцифрованный скан</span>
          </button>
        </div>
      </div>

      {viewMode === 'photos' ? (
        <div className={`grid gap-2.5 ${compact ? 'sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
          <button
            type="button"
            onClick={() =>
              onZoomImage({
                src: resolveSrc('images/invictus-note-scan.jpg'),
                caption:
                  'Записка с борта USS Invictus: «Remember it took over a period of 7.5 million years to calculate your next target...» (реставрированный скан)',
              })
            }
            className="group relative overflow-hidden rounded border border-amber-500/35 bg-black text-left cursor-zoom-in"
          >
            <img
              src={resolveSrc('images/invictus-note-scan.jpg')}
              alt="Записка с борта USS Invictus"
              loading="lazy"
              className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 font-mono-tech text-[9px] text-amber-300">
              <ZoomIn className="h-2.5 w-2.5" />
              <span>Увеличить</span>
            </span>
            <div className="border-t border-slate-800 bg-black/85 px-2.5 py-1.5 font-mono-tech text-[10px] text-amber-200">
              Улика №1: Записка с борта USS Invictus (крест X)
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onZoomImage({
                src: resolveSrc('images/lighthouse-r-recon.jpg'),
                caption:
                  'Снимок разведки с маяка: на заснеженной поляне живой изгородью выложена крупная литера [R]',
              })
            }
            className="group relative overflow-hidden rounded border border-cyan-500/35 bg-black text-left cursor-zoom-in"
          >
            <img
              src={resolveSrc('images/lighthouse-r-recon.jpg')}
              alt="Снимок с маяка"
              loading="lazy"
              className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 font-mono-tech text-[9px] text-cyan-300">
              <ZoomIn className="h-2.5 w-2.5" />
              <span>Увеличить</span>
            </span>
            <div className="border-t border-slate-800 bg-black/85 px-2.5 py-1.5 font-mono-tech text-[10px] text-cyan-200">
              Улика №2: Наблюдение с маяка (символ на земле)
            </div>
          </button>
        </div>
      ) : (
        <div
          className="relative overflow-hidden rounded border border-[#96876d] bg-gradient-to-br from-[#f3ebd6] via-[#e8ddc0] to-[#dccda8] p-4 text-[#231d16] shadow-xl"
          style={{
            backgroundImage:
              'radial-gradient(circle at 85% 15%, rgba(120,88,48,0.14), transparent 45%)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#40372b] pb-2 font-mono-tech">
            <span className="text-[10px] font-bold tracking-wider text-[#554a3c] uppercase">
              ОЦИФРОВАННЫЙ ЛИСТ // БОРТ USS INVICTUS
            </span>
            <span className="inline-flex rotate-[-3deg] items-center gap-1 border border-[#8c1d1d] bg-[#8c1d1d]/10 px-2 py-0.5 text-[9px] font-extrabold text-[#8c1d1d] uppercase">
              <Stamp className="h-2.5 w-2.5" />
              <span>7.5M ЛЕТ = 42 → AREA 42</span>
            </span>
          </div>

          <div className="mt-3 space-y-2 font-mono-tech text-xs">
            <div className="rounded border border-[#b4a487] bg-[#efe5cc]/80 p-2.5 italic text-[#2c241b]">
              “Remember it took over a period of 7.5 million years to calculate your next target. So
              this could not be more obvious. Just stick to what you see.”
            </div>

            <div className="rounded border border-[#b4a487] bg-white/45 p-2.5 text-[#1f1912]">
              <div className="text-[10px] font-bold text-[#615241] uppercase">
                Перевод аналитического отдела:
              </div>
              <p className="mt-0.5 leading-relaxed">
                «Помни: на вычисление твоей следующей цели ушло более <strong>7,5 миллионов лет</strong>.
                Так что очевиднее уже некуда. Просто держись того, что видишь».
              </p>
            </div>

            <div className="rounded border border-[#8c1d1d]/40 bg-[#8c1d1d]/10 p-2.5 text-[11px] text-[#6e1515]">
              <strong>[ПОМЕТКА АНАЛИТИКА]:</strong> «7,5 миллионов лет» — прямая отсылка к числу{' '}
              <strong>42</strong> (<em>«Автостопом по галактике»</em>) → подземная локация{' '}
              <strong>Area 42</strong>. Внизу листа выжжен чёрный крест <strong>X</strong>. Для
              доступа к закрытому отчёту объедините числа с записки и литеру, замеченную с маяка.
            </div>
          </div>
        </div>
      )}

      {/* Замок / Расшифрованный отчёт разведки по Сектору 42 */}
      {!isUnlocked ? (
        <form
          onSubmit={handleUnlock}
          className="space-y-2.5 rounded border border-amber-500/35 bg-black/50 p-3"
        >
          <div className="flex items-center gap-2 font-mono-tech text-[11px] font-bold text-amber-300 uppercase">
            <Lock className="h-3.5 w-3.5" />
            <span>Шифр разведки // Протокол «Объект 42»</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            Введите составной ключ, собранный из записки на <strong>USS Invictus</strong> и
            наблюдения с <strong>маяка</strong>, чтобы открыть секретную сводку по подземной
            аномалии Сектора 42.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-amber-400" />
              <input
                type={showPass ? 'text' : 'password'}
                value={passInput}
                onChange={(e) => {
                  setPassInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Составной шифр (напр. число + ответ + литера)..."
                className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-2 pr-8 pl-8 text-xs text-amber-200 uppercase placeholder:normal-case placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-slate-500 hover:text-slate-200"
              >
                {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={submitting || !passInput.trim()}
              className="cursor-pointer rounded bg-amber-600 px-4 py-2 font-mono-tech text-xs font-bold text-white uppercase hover:bg-amber-500 disabled:opacity-50"
            >
              {submitting ? 'Проверка...' : 'Расшифровать'}
            </button>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 font-mono-tech text-[11px] text-red-300">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>
      ) : (
        <div className="space-y-2.5 rounded border border-emerald-500/45 bg-emerald-950/20 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/25 pb-2">
            <div className="flex items-center gap-1.5 font-mono-tech text-[11px] font-bold text-emerald-300 uppercase">
              <Unlock className="h-3.5 w-3.5" />
              <span>
                {intel ? `${intel.code} // ${intel.title}` : 'ПРОТОКОЛ СЕКТОРА 42 РАСШИФРОВАН'}
              </span>
            </div>
            {intel && (
              <span className="font-mono-tech text-[10px] text-emerald-400/80">
                {intel.date} · {intel.sector}
              </span>
            )}
          </div>

          {intel ? (
            <div className="space-y-2.5 text-xs leading-relaxed text-slate-200">
              <p>{intel.summary}</p>
              <ul className="space-y-1 font-mono-tech text-[11px] text-cyan-100">
                {intel.findings.map((f, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Radio className="mt-0.5 h-3 w-3 shrink-0 text-cyan-400" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="rounded border border-cyan-500/35 bg-black/50 p-2.5 font-mono-tech text-[11px] text-cyan-200">
                <strong>ОРИЕНТИР:</strong> {intel.coordinatesHint}
              </div>
              {intel.warningNote && (
                <div className="rounded border border-red-500/35 bg-red-950/25 p-2.5 font-mono-tech text-[11px] text-red-200">
                  {intel.warningNote}
                </div>
              )}
            </div>
          ) : (
            <p className="font-mono-tech text-[11px] text-amber-200">
              Ключ принят сервером! Для загрузки расширенного текста отчёта разведки выполните
              миграцию <code className="text-emerald-300">supabase/migration_v18_area42_quest.sql</code> и
              seed-скрипт Сектора 42 в Supabase SQL Editor.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
