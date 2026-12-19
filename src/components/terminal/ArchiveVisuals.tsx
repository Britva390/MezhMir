import { Activity, Cpu, FileSpreadsheet, Layers, ShieldAlert } from 'lucide-react';
import { PersonDossier } from '../../config/terminalData';

/**
 * 1. Инженерная «синька» установки декомпозиции и реконструкции частиц (S.T.A.G. / Д-р С. Купер)
 */
export function QuantumTeleportBlueprintSvg() {
  return (
    <div className="overflow-hidden rounded border border-cyan-500/40 bg-[#05101b] p-4 shadow-inner">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/25 pb-2 font-mono-tech text-[10px] text-cyan-300 uppercase">
        <span className="flex items-center gap-1.5 font-bold">
          <Cpu className="h-3.5 w-3.5" />
          <span>ЧЕРТЁЖ // СХЕМА КВАНТОВОЙ ПЕРЕДАЧИ QIT / MSM (DEER ISLE)</span>
        </span>
        <span className="text-amber-300">ТОЧНОСТЬ: 98.7% // ПОГРЕШНОСТЬ QFP: 1.3%</span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 760 220"
          className="min-w-[640px] w-full select-none"
          aria-label="Чертёж установки телепортации S.T.A.G."
        >
          <defs>
            <pattern id="qgrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(34,211,238,0.08)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="760" height="220" fill="url(#qgrid)" />

          {/* Узел 1: Ледяной склеп + QTD */}
          <g transform="translate(16, 34)">
            <rect width="150" height="122" rx="4" fill="rgba(8,47,73,0.45)" stroke="#22d3ee" strokeWidth="1.5" />
            <text x="10" y="18" fill="#67e8f9" fontFamily="monospace" fontSize="9.5" fontWeight="700">
              1. ЛЕДЯНОЙ СКЛЕП
            </text>
            <text x="10" y="32" fill="#94a3b8" fontFamily="monospace" fontSize="8">
              ОХЛАЖДЕНИЕ QTD (-18°C)
            </text>
            {/* Камера HRC + 3 слоя TFC */}
            <circle cx="75" cy="76" r="32" fill="none" stroke="#22d3ee" strokeWidth="1.2" strokeDasharray="3 2" />
            <circle cx="75" cy="76" r="25" fill="none" stroke="#38bdf8" strokeWidth="1.4" />
            <circle cx="75" cy="76" r="18" fill="rgba(34,211,238,0.12)" stroke="#e0f2fe" strokeWidth="1.5" />
            <text x="75" y="79" textAnchor="middle" fill="#e0f2fe" fontFamily="monospace" fontSize="8.5" fontWeight="700">
              HRC
            </text>
            <text x="75" y="116" textAnchor="middle" fill="#67e8f9" fontFamily="monospace" fontSize="7.5">
              ЭКРАН: 3x TFC/TLFC
            </text>
          </g>

          {/* Стрелка 1 -> 2 */}
          <g stroke="#22d3ee" strokeWidth="1.6" fill="none">
            <line x1="166" y1="95" x2="205" y2="95" />
            <polygon points="205,91 213,95 205,99" fill="#22d3ee" />
          </g>

          {/* Узел 2: Сканер QAS + Чертёж QB + Буфер MSB/MZP */}
          <g transform="translate(213, 24)">
            <rect width="166" height="142" rx="4" fill="rgba(15,23,42,0.7)" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="10" y="18" fill="#67e8f9" fontFamily="monospace" fontSize="9.5" fontWeight="700">
              2. СКАНИРОВАНИЕ QAS
            </text>
            <rect x="12" y="28" width="142" height="32" rx="2" fill="rgba(34,211,238,0.08)" stroke="#0284c7" />
            <text x="83" y="42" textAnchor="middle" fill="#e0f2fe" fontFamily="monospace" fontSize="8.5" fontWeight="700">
              КВАНТОВЫЙ ЧЕРТЁЖ (QB)
            </text>
            <text x="83" y="54" textAnchor="middle" fill="#7dd3fc" fontFamily="monospace" fontSize="7.5">
              ДЕКОМПОЗИЦИЯ МАТЕРИИ
            </text>

            <rect x="12" y="70" width="142" height="30" rx="2" fill="rgba(245,158,11,0.08)" stroke="#f59e0b" />
            <text x="83" y="83" textAnchor="middle" fill="#fcd34d" fontFamily="monospace" fontSize="8" fontWeight="700">
              БУФЕР MSB / MZP
            </text>
            <text x="83" y="94" textAnchor="middle" fill="#fde68a" fontFamily="monospace" fontSize="7">
              РЕЗЕРВ СОСТОЯНИЯ
            </text>

            <rect x="12" y="108" width="142" height="24" rx="2" fill="rgba(16,185,129,0.08)" stroke="#10b981" />
            <text x="83" y="123" textAnchor="middle" fill="#6ee7b7" fontFamily="monospace" fontSize="7.5" fontWeight="700">
              КОРРЕКЦИЯ: НАНО-ДРОНЫ NRDs
            </text>
          </g>

          {/* Канал QERB */}
          <g stroke="#22d3ee" strokeWidth="1.5" fill="none">
            <path d="M 379,95 Q 406,65 432,95 T 484,95" strokeDasharray="4 2" />
            <polygon points="484,91 492,95 484,99" fill="#22d3ee" />
          </g>
          <text x="435" y="66" textAnchor="middle" fill="#67e8f9" fontFamily="monospace" fontSize="8" fontWeight="700">
            МАЯКИ QERBs
          </text>
          <text x="435" y="122" textAnchor="middle" fill="#94a3b8" fontFamily="monospace" fontSize="7.5">
            КАНАЛ ЗАПУТАННОСТИ
          </text>

          {/* Узел 3: Сборка в Южном кратере + QFP */}
          <g transform="translate(492, 34)">
            <rect width="252" height="122" rx="4" fill="rgba(8,47,73,0.45)" stroke="#22d3ee" strokeWidth="1.5" />
            <text x="12" y="18" fill="#67e8f9" fontFamily="monospace" fontSize="9.5" fontWeight="700">
              3. ЮЖНЫЙ КРАТЕР (СБОРКА)
            </text>
            <text x="12" y="32" fill="#94a3b8" fontFamily="monospace" fontSize="8">
              РЕКОНСТРУКЦИЯ ПО ЧЕРТЕЖУ QB
            </text>

            <rect x="12" y="44" width="106" height="64" rx="2" fill="rgba(16,185,129,0.1)" stroke="#10b981" />
            <text x="65" y="64" textAnchor="middle" fill="#6ee7b7" fontFamily="monospace" fontSize="13" fontWeight="700">
              98.7%
            </text>
            <text x="65" y="79" textAnchor="middle" fill="#cbd5e1" fontFamily="monospace" fontSize="7.5">
              НЕЖИВАЯ МАТЕРИЯ
            </text>
            <text x="65" y="92" textAnchor="middle" fill="#6ee7b7" fontFamily="monospace" fontSize="7">
              УСПЕХ ПРОТОКОЛА
            </text>

            <rect x="126" y="44" width="114" height="64" rx="2" fill="rgba(239,68,68,0.14)" stroke="#ef4444" />
            <text x="183" y="64" textAnchor="middle" fill="#fca5a5" fontFamily="monospace" fontSize="12" fontWeight="700">
              1.3% QFP
            </text>
            <text x="183" y="79" textAnchor="middle" fill="#fecaca" fontFamily="monospace" fontSize="7.5">
              КВАНТОВЫЙ СДВИГ
            </text>
            <text x="183" y="92" textAnchor="middle" fill="#f87171" fontFamily="monospace" fontSize="7">
              СМЕРТЕЛЬНО ДЛЯ ЖИВЫХ
            </text>
          </g>

          {/* Нижняя формула */}
          <text x="16" y="200" fill="#7dd3fc" fontFamily="monospace" fontSize="9.5">
            УРАВНЕНИЕ СТАБИЛИЗАЦИИ: ΔS(QB) = Σ[HRC · TFC³] - η(QTD) · (1 - QFP) ,  QFP ≈ 0.013
          </text>
        </svg>
      </div>
    </div>
  );
}

/**
 * 2. «Оцифрованный лист расчётов» из архива Д-ра С. Купера для Файла 89 / Квантовых опытов
 */
export function QuantumNotebookScan({ sectionTitle }: { sectionTitle: string }) {
  return (
    <div
      className="relative overflow-hidden rounded border border-[#8e826d] bg-gradient-to-br from-[#f2ead8] via-[#e8dcc2] to-[#dcd0b2] p-4 text-[#231e18] shadow-lg sm:p-5"
      style={{
        backgroundImage:
          'repeating-linear-gradient(0deg, rgba(35,30,24,0.03) 0px, rgba(35,30,24,0.03) 1px, transparent 1px, transparent 18px)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#3f372d] pb-2 font-mono-tech">
        <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#54493b] uppercase">
          <FileSpreadsheet className="h-3.5 w-3.5" />
          <span>ОЦИФРОВКА ЛИСТА ЛАБОРАТОРИИ // БЛОКНОТ Д-РА С. КУПЕРА</span>
        </div>
        <span className="rotate-[-3deg] border border-[#8c1d1d] bg-[#8c1d1d]/10 px-1.5 py-0.5 text-[9px] font-extrabold text-[#8c1d1d] uppercase">
          УРОВЕНЬ 5 // QIT-06
        </span>
      </div>

      <div className="mt-2 font-mono-tech text-xs font-bold uppercase text-[#1c1813]">
        РАСЧЁТНЫЙ ЛИСТ: {sectionTitle}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1.2fr_1fr]">
        <div className="rounded border border-[#b6a88c] bg-[#faf4e4]/80 p-3 font-mono-tech text-[11px] leading-relaxed">
          <div className="text-[9px] font-bold text-[#615444] uppercase">
            УРАВНЕНИЯ ФАЗОВОГО СДВИГА И СУПЕРПОЗИЦИИ:
          </div>
          <div className="mt-1.5 space-y-1 font-bold text-[#1d2c3f]">
            <div>1) |Ψ_HRC⟩ = α|Материя₀⟩ + β|Волна_QERB⟩</div>
            <div>2) Δx · Δp ≥ ħ / 2   [ПОРОГ ДЕКОМПОЗИЦИИ]</div>
            <div className="text-[#8b1e1e]">3) ε_QFP = 1 - 0.987 = 0.013 (СДВИГ АТОМОВ!)</div>
          </div>
          <div className="mt-2 border-t border-dashed border-[#b9aa8e] pt-1.5 text-[10px] text-[#524638]">
            Примечание: при |β|² &gt; 0.013 буфер MSB теряет когерентность нервной ткани.
          </div>
        </div>

        <div className="rounded border border-[#b6a88c] bg-[#faf4e4]/80 p-2">
          <svg viewBox="0 0 240 105" className="h-24 w-full select-none" aria-label="График суперпозиции">
            <line x1="18" y1="88" x2="225" y2="88" stroke="#574b3d" strokeWidth="1" />
            <line x1="18" y1="12" x2="18" y2="88" stroke="#574b3d" strokeWidth="1" />
            <path
              d="M 20,76 Q 48,18 76,55 T 134,42 T 192,28 L 220,72"
              fill="none"
              stroke="#1e40af"
              strokeWidth="1.6"
            />
            <path
              d="M 20,78 Q 60,72 95,62 T 158,24 T 220,16"
              fill="none"
              stroke="#991b1b"
              strokeWidth="1.5"
              strokeDasharray="4 2"
            />
            <text x="24" y="20" fill="#1e40af" fontFamily="monospace" fontSize="8" fontWeight="700">
              СИГНАЛ QERB
            </text>
            <text x="128" y="82" fill="#991b1b" fontFamily="monospace" fontSize="8" fontWeight="700">
              РАСХОЖДЕНИЕ QFP
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

/**
 * 3. Поперечная схема подземных уровней комплекса АРМ-04 «Горизонт»
 */
export function BunkerBlueprintSvg() {
  return (
    <div className="rounded border border-slate-800 bg-[#070d12] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 font-mono-tech text-[10px] text-emerald-400 uppercase">
        <span className="flex items-center gap-1.5 font-bold">
          <Layers className="h-3.5 w-3.5" />
          <span>АРХИТЕКТУРНЫЙ РАЗРЕЗ // ПОДЗЕМНЫЙ КОНТУР ОЛЕНЬЕГО ОСТРОВА</span>
        </span>
        <span className="text-slate-400">ГЛУБИНА ЗАЛОЖЕНИЯ: ДО -48 М</span>
      </div>

      <div className="overflow-x-auto">
        <svg viewBox="0 0 740 205" className="min-w-[600px] w-full select-none" aria-label="Схема уровней комплекса">
          {/* Поверхность */}
          <line x1="10" y1="30" x2="730" y2="30" stroke="#475569" strokeWidth="1.5" strokeDasharray="6 3" />
          <text x="16" y="22" fill="#94a3b8" fontFamily="monospace" fontSize="9">
            ПОВЕРХНОСТЬ (ОЛЕНИЙ ОСТРОВ) // МАСКИРОВКА ПОД ХОЗПОСТРОЙКИ · ВНЕШНИЙ ПЕРИМЕТР · ВОЛЬЕРЫ
          </text>

          {/* Уровень -1 */}
          <g transform="translate(20, 42)">
            <rect width="700" height="42" rx="3" fill="rgba(16,185,129,0.08)" stroke="#10b981" strokeWidth="1.2" />
            <text x="12" y="17" fill="#6ee7b7" fontFamily="monospace" fontSize="9.5" fontWeight="700">
              УРОВЕНЬ -1 // СЛУЖЕБНЫЙ КОНТУР
            </text>
            <text x="12" y="32" fill="#cbd5e1" fontFamily="monospace" fontSize="8.5">
              КПП И ШЛЮЗ ВЕРХНЕГО ЯРУСА · КАРАУЛ · РАДИОРУБКА №1 · СЕРВЕРНАЯ АРМ-04 «ГОРИЗОНТ»
            </text>
          </g>

          {/* Шахта связи */}
          <line x1="160" y1="84" x2="160" y2="96" stroke="#64748b" strokeWidth="3" />
          <line x1="560" y1="84" x2="560" y2="96" stroke="#64748b" strokeWidth="3" />

          {/* Уровень -2 */}
          <g transform="translate(20, 96)">
            <rect width="342" height="46" rx="3" fill="rgba(245,158,11,0.08)" stroke="#f59e0b" strokeWidth="1.2" />
            <text x="12" y="17" fill="#fcd34d" fontFamily="monospace" fontSize="9.5" fontWeight="700">
              УРОВЕНЬ -2 // БЛОК «АЛЬФА»
            </text>
            <text x="12" y="33" fill="#e2e8f0" fontFamily="monospace" fontSize="8">
              ИЗОЛЯТОРЫ №1–№6 · ДОПРОСНАЯ «СВЕТ» · ОПЕРБЛОК
            </text>

            <rect x="358" y="0" width="342" height="46" rx="3" fill="rgba(34,211,238,0.08)" stroke="#06b6d4" strokeWidth="1.2" />
            <text x="370" y="17" fill="#67e8f9" fontFamily="monospace" fontSize="9.5" fontWeight="700">
              УРОВЕНЬ -2 // БЛОК «БЕТА»
            </text>
            <text x="370" y="33" fill="#e2e8f0" fontFamily="monospace" fontSize="8">
              БОКСЫ Б-1..Б-4 · СИНТЕЗ СЫВОРОТОК · КРИО-КАМЕРЫ
            </text>
          </g>

          {/* Гермопереборка */}
          <line x1="370" y1="142" x2="370" y2="154" stroke="#ef4444" strokeWidth="3" />
          <text x="382" y="151" fill="#fca5a5" fontFamily="monospace" fontSize="7.5" fontWeight="700">
            ГЕРМОШЛЮЗ «ТИШИНА» (ЗАБЛОКИРОВАНО)
          </text>

          {/* Уровень -3 */}
          <g transform="translate(20, 154)">
            <rect width="700" height="42" rx="3" fill="rgba(239,68,68,0.12)" stroke="#ef4444" strokeWidth="1.3" />
            <text x="12" y="17" fill="#fca5a5" fontFamily="monospace" fontSize="9.5" fontWeight="700">
              УРОВЕНЬ -3 // БЛОК «ГАММА» И ДРЕНАЖНЫЕ ШАХТЫ
            </text>
            <text x="12" y="32" fill="#fecaca" fontFamily="monospace" fontSize="8.5">
              КАМЕРЫ КЛАССОВ III–IV · ПЕЧИ УТИЛИЗАЦИИ · ВЕНТИЛЯЦИЯ СО СПОРАМИ · СПЕЦБОКС ГРЕХ
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}

/**
 * 4. Клинические шкалы и ЭЭГ-профиль в личном деле («Люди»)
 */
export function PersonMedicalTelemetry({ person }: { person: PersonDossier }) {
  const isInfected =
    person.status === 'ЗАРАЖЁН / ЗОМБИРОВАН' || person.category === 'patients';
  const isSpecial = person.category === 'special';
  const isDead = person.status === 'ПОГИБ';

  const cnsDamage = isDead ? 100 : isInfected ? 84 : isSpecial ? 62 : 18;
  const lightSensitivity = isInfected ? 92 : isSpecial ? 78 : 24;
  const aggression = isInfected ? 88 : isSpecial ? 65 : 15;

  const wavePath = isDead
    ? 'M 6,28 L 234,28'
    : isInfected
      ? 'M 6,28 L 30,28 L 42,6 L 52,48 L 62,10 L 72,44 L 84,28 L 122,28 L 132,4 L 142,50 L 152,12 L 164,28 L 234,28'
      : 'M 6,28 Q 22,14 38,28 T 70,28 T 102,28 T 134,28 T 166,28 T 198,28 T 234,28';

  return (
    <div className="rounded border border-emerald-500/30 bg-[#060c10] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 font-mono-tech text-[10px] uppercase">
        <span className="flex items-center gap-1.5 font-bold text-emerald-400">
          <Activity className="h-3.5 w-3.5" />
          <span>МЕДКАРТА // ЭЭГ-ТЕЛЕМЕТРИЯ И БИО-ПОКАЗАТЕЛИ</span>
        </span>
        <span className="text-slate-400">ИНДЕКС: {person.code}</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_1.15fr] sm:items-center">
        {/* ЭЭГ Осциллограф */}
        <div className="rounded border border-slate-800 bg-black/70 p-2.5">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-[9px] text-slate-400">
            <span>ЭЭГ-РИТМ КОРЫ</span>
            <span className={isDead ? 'text-red-400' : isInfected ? 'text-amber-300' : 'text-emerald-400'}>
              {isDead ? 'ИЗОЛИНИЯ (0 Гц)' : isInfected ? 'ПАТО-ВСПЛЕСК' : 'СИНУС-НОРМА'}
            </span>
          </div>
          <svg viewBox="0 0 240 56" className="h-14 w-full" aria-label="ЭЭГ">
            <line x1="0" y1="28" x2="240" y2="28" stroke="rgba(16,185,129,0.18)" strokeWidth="1" />
            <path
              d={wavePath}
              fill="none"
              stroke={isDead ? '#ef4444' : isInfected ? '#f59e0b' : '#10b981'}
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Шкалы показателей */}
        <div className="space-y-2 font-mono-tech text-[10px]">
          {[
            { label: 'Нагрузка на ЦНС / стресс', val: cnsDamage, cls: 'bg-red-500' },
            { label: 'Реакция на свет / звук', val: lightSensitivity, cls: 'bg-amber-400' },
            { label: 'Порог агрессивного срыва', val: aggression, cls: 'bg-emerald-400' },
          ].map((m) => (
            <div key={m.label}>
              <div className="mb-0.5 flex justify-between text-slate-300">
                <span>{m.label}</span>
                <span>{m.val}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div className={`h-full ${m.cls}`} style={{ width: `${m.val}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {person.experimentLog && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2.5 font-mono-tech text-[10px] text-amber-200">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>Зафиксированный агент: {person.experimentLog.vaccineCode}</span>
        </div>
      )}
    </div>
  );
}
