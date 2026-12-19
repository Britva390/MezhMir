import { Maximize2, Stamp, FileText } from 'lucide-react';
import { SerumEntry } from '../../config/archiveRegistryData';

interface SerumScannedDocumentProps {
  serum: SerumEntry;
  variant?: 'preview' | 'full';
  onOpenZoom?: () => void;
}

const DOC_SERIAL_BY_ID: Record<string, string> = {
  'omega-c': 'БТ-04/118-ОС',
  'p-1332': 'АЛ-02/1332-ПР',
  'alpha-7': 'БТ-05/072-А7',
  'gamma-3': 'ВШ-09/003-Г3',
  'neuro-x': 'БТ-06/210-НХ',
  'hema-4': 'БТ-06/304-Г4',
  'pattern-m': 'ПТ-08/412-ПМ',
  'tonus-d': 'АЛ-01/019-ТД',
  'gamma-0': 'БТ-01/001-Г0',
};

function ChemicalDiagramSvg({ serumId, compact }: { serumId: string; compact: boolean }) {
  const hClass = compact ? 'h-28' : 'h-44';

  if (serumId === 'omega-c') {
    // Бициклический нейролептик + стабилизирующий буфер (6/6 ч)
    return (
      <svg
        viewBox="0 0 360 120"
        className={`w-full ${hClass} select-none`}
        aria-label="Структурная схема Омега-С"
      >
        <g stroke="#2a241d" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Левое бензольное кольцо */}
          <polygon points="35,45 55,33 75,45 75,69 55,81 35,69" />
          <polygon points="40,48 55,39 70,48 70,66 55,75 40,66" strokeDasharray="3 2" strokeWidth="1" />
          {/* Связь к центральному кольцу */}
          <line x1="75" y1="45" x2="98" y2="33" />
          <line x1="75" y1="69" x2="98" y2="81" />
          {/* Центральное гетероциклическое кольцо (S / N) */}
          <polygon points="98,33 120,45 120,69 98,81" />
          {/* Правое кольцо */}
          <polygon points="120,45 140,33 160,45 160,69 140,81 120,69" />
          <circle cx="140" cy="57" r="10" strokeDasharray="2 2" strokeWidth="1" />
          {/* Боковая цепь к буферу */}
          <polyline points="160,57 178,57 190,42 208,42 218,57" />
          <line x1="208" y1="42" x2="215" y2="26" />
          {/* Заместитель CF3 */}
          <line x1="35" y1="45" x2="20" y2="36" />
        </g>
        <g fill="#2a241d" fontFamily="monospace" fontSize="9.5" fontWeight="700">
          <text x="6" y="34">CF₃</text>
          <text x="94" y="29">S</text>
          <text x="93" y="92">N</text>
          <text x="208" y="22">OH</text>
          <text x="221" y="60">N(CH₃)₂ · HCl</text>
        </g>
        {/* Кривая полувыведения 6/6 справа */}
        <g transform="translate(230, 68)">
          <line x1="0" y1="36" x2="118" y2="36" stroke="#4a4237" strokeWidth="1" />
          <line x1="0" y1="0" x2="0" y2="36" stroke="#4a4237" strokeWidth="1" />
          <path
            d="M 2,12 Q 16,6 28,22 T 56,12 T 84,12 T 112,18"
            fill="none"
            stroke="#8b1e1e"
            strokeWidth="1.6"
          />
          <text x="2" y="-4" fill="#52483c" fontFamily="monospace" fontSize="7.5">
            C(t) ПЛАЗМА // 6ч/6ч
          </text>
          <text x="16" y="45" fill="#52483c" fontFamily="monospace" fontSize="7">
            6ч    12ч   18ч   24ч
          </text>
        </g>
      </svg>
    );
  }

  if (serumId === 'p-1332') {
    // Схема комбинированного протокола: седация + направленный свет 4500 лм
    return (
      <svg
        viewBox="0 0 360 120"
        className={`w-full ${hClass} select-none`}
        aria-label="Схема протокола П-1332"
      >
        <g stroke="#2a241d" strokeWidth="1.4" fill="none">
          {/* Блок 1: Седативный фон */}
          <rect x="12" y="18" width="92" height="36" rx="2" />
          {/* Стрелка */}
          <line x1="104" y1="36" x2="130" y2="36" />
          <polygon points="130,33 136,36 130,39" fill="#2a241d" />
          {/* Блок 2: Свет */}
          <rect x="136" y="18" width="98" height="36" rx="2" stroke="#8b1e1e" />
          {/* Стрелка */}
          <line x1="234" y1="36" x2="258" y2="36" />
          <polygon points="258,33 264,36 258,39" fill="#2a241d" />
          {/* Блок 3: Диссоциация */}
          <rect x="264" y="18" width="84" height="36" rx="2" />
          {/* Осциллограмма ЭЭГ внизу */}
          <line x1="12" y1="104" x2="348" y2="104" stroke="#5c5245" strokeWidth="1" />
          <path
            d="M 14,88 Q 22,74 30,88 T 46,88 T 62,88 L 95,88 L 105,66 L 112,100 L 120,68 L 128,98 L 138,70 L 146,96 L 158,86 L 210,88 L 222,72 L 230,98 L 245,86 L 344,87"
            stroke="#8b1e1e"
            strokeWidth="1.5"
          />
        </g>
        <g fill="#2a241d" fontFamily="monospace" fontSize="8.5" fontWeight="700">
          <text x="18" y="33">I. СЕДАТИВ</text>
          <text x="18" y="45" fontWeight="400" fontSize="7.5">ФОН (В/В)</text>
          <text x="142" y="33" fill="#8b1e1e">II. ЛУЧ 4500 ЛМ</text>
          <text x="142" y="45" fontWeight="400" fontSize="7.5">40–90 МИН ЦИКЛ</text>
          <text x="270" y="33">III. СРЫВ</text>
          <text x="270" y="45" fontWeight="400" fontSize="7.5">ИНДЕКС 1332</text>
          <text x="14" y="68" fill="#52483c" fontSize="7.5">
            ЭЭГ-ПОДАВЛЕНИЕ // ВСПЫШКА СВЕТОБОЯЗНИ
          </text>
        </g>
      </svg>
    );
  }

  if (serumId === 'alpha-7') {
    // Альфа-7: часть цепи закрыта чёрной плашкой цензуры [ИЗЪЯТО]
    return (
      <svg
        viewBox="0 0 360 120"
        className={`w-full ${hClass} select-none`}
        aria-label="Частичная схема Альфа-7"
      >
        <g stroke="#2a241d" strokeWidth="1.6" fill="none">
          <polygon points="24,42 42,30 60,42 60,64 42,76 24,64" />
          <line x1="60" y1="53" x2="90" y2="53" />
          <polyline points="90,53 104,38 122,38" />
          <line x1="230" y1="48" x2="255" y2="48" />
          <polygon points="255,37 273,26 291,37 291,59 273,70 255,59" />
          <line x1="291" y1="48" x2="315" y2="48" />
        </g>
        <g fill="#2a241d" fontFamily="monospace" fontSize="9.5" fontWeight="700">
          <text x="8" y="28">R₁</text>
          <text x="86" y="32">NH–C(=O)</text>
          <text x="318" y="51">CH₃</text>
        </g>
        {/* Чёрная цензурная полоса */}
        <g transform="rotate(-1.5 180 50)">
          <rect x="118" y="28" width="122" height="36" fill="#171411" rx="2" />
          <text
            x="179"
            y="50"
            textAnchor="middle"
            fill="#e8dfc8"
            fontFamily="monospace"
            fontSize="9.5"
            fontWeight="700"
          >
            [СОСТАВ ИЗЪЯТ]
          </text>
        </g>
        <text x="22" y="102" fill="#6b2121" fontFamily="monospace" fontSize="8.5" fontWeight="700">
          ВНИМАНИЕ: ПРИМЕНЕНИЕ ВНЕ ИЗОЛЯТОРА — ОПАСНОСТЬ АГРЕССИИ
        </text>
      </svg>
    );
  }

  if (serumId === 'neuro-x') {
    return (
      <svg viewBox="0 0 360 120" className={`w-full ${hClass} select-none`} aria-label="Схема Нейро-Х">
        <g stroke="#2a241d" strokeWidth="1.5" fill="none">
          <polygon points="30,45 48,33 66,45 66,67 48,79 30,67" />
          <line x1="66" y1="56" x2="96" y2="56" />
          <polygon points="96,45 114,33 132,45 132,67 114,79 96,67" />
          <polyline points="132,56 154,36 178,36 196,56 220,56" />
          <circle cx="242" cy="56" r="18" stroke="#8b1e1e" strokeDasharray="3 2" />
        </g>
        <g fill="#2a241d" fontFamily="monospace" fontSize="9" fontWeight="700">
          <text x="150" y="29">NH₂</text>
          <text x="231" y="59" fill="#8b1e1e">Ca²⁺</text>
          <text x="18" y="103" fill="#52483c" fontSize="8">
            МОДУЛЯЦИЯ СИНАПСОВ + БЛОК ХОЛОДОВОГО ПОРОГА
          </text>
        </g>
      </svg>
    );
  }

  if (serumId === 'hema-4') {
    return (
      <svg viewBox="0 0 360 120" className={`w-full ${hClass} select-none`} aria-label="Схема Гема-4">
        <g stroke="#2a241d" strokeWidth="1.5" fill="none">
          <rect x="24" y="34" width="38" height="38" rx="3" />
          <line x1="62" y1="53" x2="92" y2="53" />
          <rect x="92" y="34" width="38" height="38" rx="3" stroke="#8b1e1e" />
          <line x1="130" y1="53" x2="162" y2="53" />
          <polyline points="162,53 185,26 210,53 235,26 260,53 295,53" stroke="#8b1e1e" />
        </g>
        <g fill="#2a241d" fontFamily="monospace" fontSize="9" fontWeight="700">
          <text x="33" y="56">Fe²⁺</text>
          <text x="99" y="56" fill="#8b1e1e">O₂·4</text>
          <text x="18" y="98" fill="#6b2121" fontSize="8">
            ГИПЕРТРОФИЯ ОСТЕОЦИТОВ И МЫШЕЧНЫХ ВОЛОКОН (x4.2)
          </text>
        </g>
      </svg>
    );
  }

  if (serumId === 'pattern-m') {
    return (
      <svg viewBox="0 0 360 120" className={`w-full ${hClass} select-none`} aria-label="Схема Паттерн-М">
        <g stroke="#2a241d" strokeWidth="1.5" fill="none">
          <path d="M 24,35 C 55,18 85,75 115,35 C 145,18 175,75 205,35" />
          <path d="M 24,65 C 55,82 85,25 115,65 C 145,82 175,25 205,65" stroke="#8b1e1e" />
          <line x1="205" y1="50" x2="245" y2="50" />
          <polygon points="245,35 280,35 292,50 280,65 245,65" />
        </g>
        <g fill="#2a241d" fontFamily="monospace" fontSize="9" fontWeight="700">
          <text x="251" y="53">mRNA</text>
          <text x="18" y="102" fill="#52483c" fontSize="8">
            ВЕКТОРНАЯ ПЕРЕСТРОЙКА ДНК // КОНТУР «ПАТТЕРН»
          </text>
        </g>
      </svg>
    );
  }

  if (serumId === 'tonus-d' || serumId === 'gamma-0') {
    return (
      <svg viewBox="0 0 360 120" className={`w-full ${hClass} select-none`} aria-label="Базовая формула">
        <g stroke="#2a241d" strokeWidth="1.5" fill="none">
          <polygon points="36,42 54,30 72,42 72,64 54,76 36,64" />
          <line x1="72" y1="53" x2="108" y2="53" />
          <polyline points="108,53 124,35 144,35 160,53 190,53" />
          <circle cx="212" cy="53" r="18" />
        </g>
        <g fill="#2a241d" fontFamily="monospace" fontSize="9" fontWeight="700">
          <text x="122" y="29">COOH</text>
          <text x="200" y="56">B₁₂</text>
          <text x="22" y="102" fill="#52483c" fontSize="8">
            РАННЯЯ СТАБИЛИЗИРУЮЩАЯ ПРОБА // ЛАБ. БЛОК «БЕТА»
          </text>
        </g>
      </svg>
    );
  }

  // gamma-3: утраченная формула + красная строка запрета
  return (
    <svg
      viewBox="0 0 360 120"
      className={`w-full ${hClass} select-none`}
      aria-label="Утраченная схема Гамма-3"
    >
      <g stroke="#2a241d" strokeWidth="1.5" fill="none" strokeDasharray="4 3">
        <polygon points="26,38 44,27 62,38 62,59 44,70 26,59" />
        <line x1="62" y1="48" x2="96" y2="48" />
        <polygon points="96,38 114,27 132,38 132,59 114,70 96,59" />
        <line x1="132" y1="48" x2="174" y2="48" />
      </g>
      {/* Рваный фрагмент / чернильное пятно */}
      <path
        d="M 164,18 C 195,12 225,22 252,16 L 342,20 L 336,74 C 292,70 238,80 170,72 Z"
        fill="#241e18"
        opacity="0.88"
      />
      <text
        x="253"
        y="48"
        textAnchor="middle"
        fill="#f0e6d2"
        fontFamily="monospace"
        fontSize="10"
        fontWeight="700"
      >
        [ФОРМУЛА УТРАЧЕНА]
      </text>
      {/* Красная запретительная линия поверх бланка */}
      <g transform="translate(14, 86)">
        <rect x="0" y="0" width="332" height="24" fill="#991b1b" fillOpacity="0.13" stroke="#991b1b" strokeWidth="1.4" />
        <text
          x="166"
          y="15"
          textAnchor="middle"
          fill="#8b1111"
          fontFamily="monospace"
          fontSize="8.5"
          fontWeight="700"
        >
          КРАСНАЯ СТРОКА: КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО ДЕТЯМ
        </text>
      </g>
    </svg>
  );
}

export function SerumScannedDocument({
  serum,
  variant = 'preview',
  onOpenZoom,
}: SerumScannedDocumentProps) {
  const isPreview = variant === 'preview';
  const docNumber = serum.scanDocument?.docNumber ?? DOC_SERIAL_BY_ID[serum.id] ?? 'БТ-00/000';
  const stampText = serum.scanDocument?.stampText ?? serum.statusTag;

  return (
    <div
      onClick={isPreview ? onOpenZoom : undefined}
      role={isPreview && onOpenZoom ? 'button' : undefined}
      tabIndex={isPreview && onOpenZoom ? 0 : undefined}
      onKeyDown={(e) => {
        if (isPreview && onOpenZoom && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpenZoom();
        }
      }}
      className={`relative overflow-hidden rounded border border-[#9b8d72] bg-gradient-to-br from-[#f5eedc] via-[#ece1c6] to-[#dfd0ae] text-[#241f19] shadow-lg transition-transform ${
        isPreview && onOpenZoom
          ? 'cursor-zoom-in hover:-translate-y-0.5 hover:shadow-emerald-950/40'
          : ''
      } ${isPreview ? 'p-3.5 sm:p-4' : 'p-5 sm:p-7'}`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 85% 15%, rgba(139, 108, 66, 0.14), transparent 45%), repeating-linear-gradient(0deg, rgba(40,32,22,0.022) 0px, rgba(40,32,22,0.022) 1px, transparent 1px, transparent 3px)',
      }}
    >
      {/* Перфорация скоросшивателя слева */}
      <div className="pointer-events-none absolute top-0 bottom-0 left-1.5 flex flex-col justify-around py-6">
        <span className="h-2.5 w-2.5 rounded-full border border-[#8e8068] bg-[#14181f]/80 shadow-inner" />
        <span className="h-2.5 w-2.5 rounded-full border border-[#8e8068] bg-[#14181f]/80 shadow-inner" />
        <span className="h-2.5 w-2.5 rounded-full border border-[#8e8068] bg-[#14181f]/80 shadow-inner" />
      </div>

      {/* Горизонтальная линия сгиба бумаги */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-[#7a6b54]/35 to-transparent shadow-[0_1px_2px_rgba(0,0,0,0.12)]" />

      <div className="relative pl-4">
        {/* Шапка бумажного формуляра */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[#3a3228] pb-2">
          <div className="font-mono-tech">
            <div className="flex items-center gap-1.5 text-[9px] font-bold tracking-widest text-[#564b3e] uppercase">
              <FileText className="h-3 w-3" />
              <span>S.T.A.G. // ЛАБОРАТОРНЫЙ СКАН АРМ-04</span>
            </div>
            <div className="mt-0.5 text-xs font-extrabold tracking-wide text-[#1f1a14] uppercase sm:text-sm">
              ФОРМУЛЯР № {docNumber} — {serum.name}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex rotate-[-4deg] items-center gap-1 border-2 border-[#8c1d1d]/80 bg-[#8c1d1d]/5 px-1.5 py-0.5 font-mono-tech text-[8px] font-extrabold tracking-wider text-[#8c1d1d] uppercase sm:text-[9px]">
              <Stamp className="h-2.5 w-2.5" />
              <span>{stampText}</span>
            </span>
          </div>
        </div>

        {/* SVG-схема формулы / протокола */}
        <div className="mt-2.5 rounded border border-[#b4a588] bg-[#faf5e8]/80 px-2.5 py-2">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-[9px] font-bold text-[#5e5243] uppercase">
            <span>
              {serum.scanDocument?.formulaTitle ?? 'СХЕМА СОСТАВА И ДИНАМИКИ ВОЗДЕЙСТВИЯ'}
            </span>
            {serum.scanDocument?.molecularCode && (
              <span className="text-[#8c1d1d]">{serum.scanDocument.molecularCode}</span>
            )}
          </div>
          <ChemicalDiagramSvg serumId={serum.id} compact={isPreview} />
        </div>

        {/* Машинописные поля с бумаги */}
        <div
          className={`mt-2.5 space-y-1.5 font-mono-tech text-[#2a231c] ${
            isPreview ? 'text-[10px] leading-snug' : 'text-xs leading-relaxed'
          }`}
        >
          <div className="grid grid-cols-[95px_1fr] gap-2 border-b border-dashed border-[#b6a789] pb-1">
            <span className="font-bold text-[#5b4f41] uppercase">СОСТАВ:</span>
            <span>{serum.compositionOrMethod}</span>
          </div>
          <div className="grid grid-cols-[95px_1fr] gap-2 border-b border-dashed border-[#b6a789] pb-1">
            <span className="font-bold text-[#5b4f41] uppercase">РЕЖИМ:</span>
            <span>{serum.regimen}</span>
          </div>
          <div className="grid grid-cols-[95px_1fr] gap-2 border-b border-dashed border-[#b6a789] pb-1">
            <span className="font-bold text-[#5b4f41] uppercase">РИСКИ:</span>
            <span className="font-semibold text-[#7a1818]">{serum.sideEffects}</span>
          </div>

          {serum.scanDocument?.components && serum.scanDocument.components.length > 0 && (
            <div className="rounded border border-[#bfaF90] bg-[#efe5cd]/70 p-2">
              <div className="mb-1 text-[9px] font-bold text-[#564b3e] uppercase">
                ТИТРОВАНИЕ / КОМПОНЕНТЫ:
              </div>
              <div className="grid gap-1 sm:grid-cols-2">
                {serum.scanDocument.components.map((comp, idx) => (
                  <div key={idx} className="flex justify-between gap-2 text-[10px]">
                    <span className="text-[#4a4034]">{comp.label}:</span>
                    <span className="font-bold">{comp.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isPreview && (
            <div className="rounded border-l-2 border-[#8c1d1d] bg-[#8c1d1d]/5 px-2.5 py-2 text-[11px] text-[#3a2622]">
              <span className="font-bold text-[#8c1d1d] uppercase">Пометка на полях: </span>
              <span>
                {serum.scanDocument?.handwrittenNote ?? serum.detailedCard.archivalNote}
              </span>
            </div>
          )}
        </div>

        {/* Нижняя строка оцифровки */}
        <div className="mt-2.5 flex items-center justify-between border-t border-[#b8aa8f] pt-1.5 font-mono-tech text-[9px] text-[#665a4b]">
          <span>ОЦИФРОВКА: СКАНЕР-02 // БЛОК «БЕТА»</span>
          {isPreview && onOpenZoom && (
            <span className="inline-flex items-center gap-1 font-bold text-[#1f4d3a]">
              <Maximize2 className="h-3 w-3" />
              <span>Открыть скан</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
