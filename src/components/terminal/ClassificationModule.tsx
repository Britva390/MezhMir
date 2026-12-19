import { useState } from 'react';
import {
  Biohazard,
  ShieldAlert,
  Atom,
  Building2,
  Camera,
  CheckCircle2,
  AlertTriangle,
  Crosshair,
  Users,
  Cpu,
  Radio,
  Lock,
  ZoomIn,
} from 'lucide-react';
import {
  ALLOWED_MINIMAL_BIO_CODES,
  shouldHideSpoilers,
} from '../../config/visibilityRules';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import {
  InfectedClass,
  QuantumArchiveCallout,
  QuantumExperiment,
} from '../../config/quantumArchiveData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { QuantumNotebookScan, QuantumTeleportBlueprintSvg } from './ArchiveVisuals';
import { SectionLockGate } from './SectionLockGate';

const BIO_CLASS_MEDIA_MAP: Record<
  string,
  { src: string; caption: string; cns: number; light: number; lethality: number }
> = {
  'BIO-0': {
    src: 'images/patient-0847.jpg',
    caption: 'Эталонный носитель BIO-0 — соматическое поражение без мутации',
    cns: 22,
    light: 65,
    lethality: 10,
  },
  'BIO-Z1': {
    src: 'images/cell-zombie-0912.jpg',
    caption: 'Камера И-03 — стандартный некротический носитель BIO-Z1',
    cns: 78,
    light: 90,
    lethality: 72,
  },
  'BIO-M2': {
    src: 'images/mutant-1-tall.jpg',
    caption: 'Образец М-01 — гипертрофированная мутация класса BIO-M2',
    cns: 86,
    light: 82,
    lethality: 88,
  },
  'BIO-A3': {
    src: 'images/subject-88-symbiont.jpg',
    caption: 'Субъект 88 — аномальный нейро-симбиоз класса BIO-A3',
    cns: 92,
    light: 76,
    lethality: 90,
  },
  'BIO-OMEGA': {
    src: 'images/patient-baibak.webp',
    caption: 'Изолятор особого режима — субъект уровня угрозы ОМЕГА',
    cns: 98,
    light: 95,
    lethality: 100,
  },
  'QNT-SMOKE': {
    src: 'images/quantum-smokey.jpg',
    caption: 'Фиксация дымовой аномалии QNT-SMOKE на Оленьем острове',
    cns: 100,
    light: 88,
    lethality: 96,
  },
};

interface ClassificationModuleProps {
  onOpenPerson: (personId: string) => void;
  isQuantumUnlocked: boolean;
  onUnlockQuantum: () => void;
  onLockQuantum: () => void;
}

const BASE_INFECTED_CLASSES: InfectedClass[] = [
  {
    code: 'BIO-0',
    tier: 'КЛАСС I // НУЛЕВОЙ',
    title: 'Соматическое поражение (без мутации)',
    dangerLevel: 'НИЗКИЙ',
    badgeCls: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    agentOrVaccine: 'Комплекс «Тонус-Д», пробы Б-4, ранняя вакцина «Гамма-0»',
    symptoms: [
      'Ретроградная амнезия, светобоязнь, тремор рук.',
      'Тошнота, головокружение, круги под глазами и резкий упадок сил.',
      'Агрессия отсутствует; когнитивные функции сохранены.',
    ],
    containmentProtocol:
      'Изоляция в наблюдательном боксе, отмена препаратов, поддержание сна и светового покоя. Угрозы прорыва нет.',
    linkedSubjects: [
      { id: 'person-6235', label: 'Объект 6235 (Ваня)' },
      { id: 'person-0847', label: 'Пациент П-0847' },
    ],
  },
  {
    code: 'BIO-Z1',
    tier: 'КЛАСС II // СТАНДАРТ',
    title: 'Некротический зомбированный носитель',
    dangerLevel: 'ВЫСОКИЙ',
    badgeCls: 'border-lime-500/50 bg-lime-950/50 text-lime-300',
    agentOrVaccine: 'Вакцина «Альфа-7» (серия R-12) и аэрозоль апреля 2025 г.',
    symptoms: [
      'Отмирание коры головного мозга на 5–6 сутки, некроз кожных покровов.',
      'Полная утрата речи и личности, судорожная походка.',
      'Резкая агрессивная реакция на свет фонаря, громкий звук и шаги.',
    ],
    containmentProtocol:
      'Блокировка стальными дверями. Отделу безопасности S.T.A.G. предписано подавление с дистанции, запрет вскрытия камер без спецснаряжения.',
    linkedSubjects: [
      { id: 'person-0912', label: 'Камера И-03 (П-0912)' },
      { id: 'staff-u03', label: 'У-03 Др. Зхаров' },
      { id: 'guard-o03', label: 'О-03 Фельдшер Смирнова' },
      { id: 'guard-o09', label: 'О-09 Кинолог Лапин' },
    ],
  },
];

export function ClassificationModule({
  onOpenPerson,
  isQuantumUnlocked,
  onUnlockQuantum,
  onLockQuantum,
}: ClassificationModuleProps) {
  const { effectiveIsAdmin, siteSettings, loreBundle } = usePlayerAuth();
  const [subTab, setSubTab] = useState<'infected' | 'quantum' | 'stag'>('infected');
  const [dangerFilter, setDangerFilter] = useState<string>('ALL');
  const [quantumView, setQuantumView] = useState<'archive' | 'experiments'>('archive');
  const [archiveId, setArchiveId] = useState<string>('');
  const [quantumFilter, setQuantumFilter] = useState<string>('ALL');
  const [zoomedImage, setZoomedImage] = useState<{ src: string; caption: string } | null>(null);

  const quantumArchiveSections = loreBundle.quantum.archiveSections;
  const quantumExperiments: QuantumExperiment[] = loreBundle.quantum.experiments;

  const activeArchive =
    quantumArchiveSections.find((s) => s.id === archiveId) ?? quantumArchiveSections[0];

  const resolveMedia = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path}`;

  const resolveArchiveHeroImage = (sec: (typeof quantumArchiveSections)[number]) => {
    if (sec.heroImage) return sec.heroImage;
    if (sec.subsections?.some((s) => Boolean(s.image))) return null;
    const key = `${sec.id} ${sec.navGroup} ${sec.navLabel} ${sec.pageTitle}`.toLowerCase();
    if (key.includes('фаза 1') || key.includes('кратер') || key.includes('камера 1')) {
      return {
        src: 'images/quantum-crater.jpg',
        caption: 'Архивный снимок // Южный кратер и сферическая Камера №1 S.T.A.G.',
      };
    }
    if (key.includes('фаза 2') || key.includes('склеп') || key.includes('арктик')) {
      return {
        src: 'images/quantum-crypt.jpg',
        caption: 'Архивный снимок // Замороженный ледяной склеп и контур Квантового ядра',
      };
    }
    return {
      src: 'images/quantum-crypt.jpg',
      caption: 'Архивная фотофиксация // Подземный квантовый комплекс Оленьего острова',
    };
  };

  const resolveQuantumExpImage = (exp: QuantumExperiment, idx: number) => {
    if (exp.image) return exp.image;
    const key = `${exp.code} ${exp.codename} ${exp.sector}`.toLowerCase();
    if (key.includes('кратер') || key.includes('камера 1') || key.includes('q01')) {
      return {
        src: 'images/quantum-crater.jpg',
        caption: `Фотофиксация // ${exp.code} (${exp.codename})`,
      };
    }
    if (key.includes('склеп') || key.includes('kmuc') || key.includes('арктик') || key.includes('q02')) {
      return {
        src: 'images/quantum-crypt.jpg',
        caption: `Фотофиксация // ${exp.code} (${exp.codename})`,
      };
    }
    if (key.includes('бур') || key.includes('storm') || key.includes('q03')) {
      return {
        src: 'images/quantum-storm.jpg',
        caption: `Фотофиксация // ${exp.code} (${exp.codename})`,
      };
    }
    if (key.includes('камера 3') || key.includes('№3') || key.includes('плам') || key.includes('q04')) {
      return {
        src: 'images/quantum-chamber3.jpg',
        caption: `Фотофиксация // ${exp.code} (${exp.codename})`,
      };
    }
    if (key.includes('дым') || key.includes('smok') || key.includes('q05')) {
      return {
        src: 'images/quantum-smokey.jpg',
        caption: `Фотофиксация // ${exp.code} (${exp.codename})`,
      };
    }
    if (key.includes('суперпоз') || key.includes('хронал') || key.includes('89') || key.includes('q06')) {
      return {
        src: 'images/quantum-superposition.jpg',
        caption: `Фотофиксация // ${exp.code} (${exp.codename})`,
      };
    }
    const fallbackPool = [
      'images/quantum-crater.jpg',
      'images/quantum-crypt.jpg',
      'images/quantum-storm.jpg',
      'images/quantum-chamber3.jpg',
      'images/quantum-smokey.jpg',
      'images/quantum-superposition.jpg',
    ];
    return {
      src: fallbackPool[idx % fallbackPool.length],
      caption: `Фотофиксация // ${exp.code} (${exp.codename})`,
    };
  };

  const renderCallout = (c: QuantumArchiveCallout) => {
    const cls =
      c.tone === 'red'
        ? 'border-red-500/45 bg-red-950/20 text-red-100'
        : c.tone === 'cyan'
          ? 'border-cyan-500/45 bg-cyan-950/20 text-cyan-100'
          : 'border-amber-500/45 bg-amber-950/20 text-amber-100';
    const titleCls =
      c.tone === 'red'
        ? 'text-red-300'
        : c.tone === 'cyan'
          ? 'text-cyan-300'
          : 'text-amber-300';
    return (
      <div className={`rounded border p-4 font-mono-tech text-xs leading-relaxed ${cls}`}>
        {c.title && (
          <div className={`mb-2 text-[11px] font-bold tracking-wider uppercase ${titleCls}`}>
            {c.title}
          </div>
        )}
        {c.paragraphs?.map((p, idx) => (
          <p key={idx} className={idx > 0 ? 'mt-2' : ''}>
            {p}
          </p>
        ))}
        {c.bullets && c.bullets.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {c.bullets.map((b, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-80" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        )}
        {c.source && (
          <div className="mt-2 text-right text-[10px] opacity-75">Источник: {c.source}</div>
        )}
      </div>
    );
  };

  const hideSpoilers = shouldHideSpoilers(effectiveIsAdmin, siteSettings.hiddenTabs);
  const allInfectedClasses = [
    ...BASE_INFECTED_CLASSES,
    ...loreBundle.classificationInfected.filter(
      (c) => !BASE_INFECTED_CLASSES.some((b) => b.code === c.code)
    ),
  ];
  const visibleClasses = hideSpoilers
    ? allInfectedClasses.filter((c) => ALLOWED_MINIMAL_BIO_CODES.has(c.code))
    : allInfectedClasses;

  const filteredClasses =
    dangerFilter === 'ALL'
      ? visibleClasses
      : visibleClasses.filter((c) => c.dangerLevel === dangerFilter);

  const filteredQuantum =
    quantumFilter === 'ALL'
      ? quantumExperiments
      : quantumExperiments.filter((q) => q.status === quantumFilter);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-md border border-red-500/35 bg-gradient-to-r from-[#0d1115] via-[#130b0e] to-[#0a0f14] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-mono-tech flex items-center gap-2 text-[11px] font-semibold tracking-widest text-red-400 uppercase">
              <Biohazard className="h-4 w-4" />
              <span>S.T.A.G. INDUSTRIES // ЕДИНЫЙ СТАНДАРТ БИО- И КВАНТОВЫХ УГРОЗ</span>
            </div>
            <h2 className="font-display mt-1.5 text-2xl font-bold tracking-wide text-white uppercase sm:text-3xl">
              Система стандартизации и классификации заражённых
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Science. Technology. Assurance. Growth — Наука. Технология. Гарантия. Процветание.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSubTab('infected')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3 py-2 font-mono-tech text-xs font-semibold uppercase transition-colors ${
                subTab === 'infected'
                  ? 'border-red-500/60 bg-red-600 text-white'
                  : 'border-slate-700 bg-black/50 text-slate-300 hover:border-slate-500'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Заражённые (BIO)</span>
            </button>
            <button
              onClick={() => setSubTab('quantum')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3 py-2 font-mono-tech text-xs font-semibold uppercase transition-colors ${
                subTab === 'quantum'
                  ? 'border-cyan-500/60 bg-cyan-600 text-white'
                  : 'border-slate-700 bg-black/50 text-slate-300 hover:border-slate-500'
              }`}
            >
              {isQuantumUnlocked ? (
                <Atom className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span>
                Квантовые опыты ({isQuantumUnlocked ? quantumExperiments.length : 'LOCK'})
              </span>
            </button>
            <button
              onClick={() => setSubTab('stag')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3 py-2 font-mono-tech text-xs font-semibold uppercase transition-colors ${
                subTab === 'stag'
                  ? 'border-emerald-500/60 bg-emerald-600 text-white'
                  : 'border-slate-700 bg-black/50 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>О корпорации S.T.A.G.</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: INFECTED CLASSIFICATION */}
      {subTab === 'infected' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-[#0a0f14] px-4 py-3">
            <span className="font-mono-tech mr-2 text-[11px] text-slate-400 uppercase">
              Фильтр угрозы:
            </span>
            {(hideSpoilers
              ? ['ALL', 'НИЗКИЙ', 'ВЫСОКИЙ']
              : ['ALL', 'НИЗКИЙ', 'ВЫСОКИЙ', 'КРИТИЧЕСКИЙ', 'ЭКСТРЕМАЛЬНЫЙ', 'ОМЕГА']
            ).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setDangerFilter(lvl)}
                className={`cursor-pointer rounded px-2.5 py-1 font-mono-tech text-[10px] uppercase transition-colors ${
                  dangerFilter === lvl
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-800/70 text-slate-400 hover:text-white'
                }`}
              >
                {lvl === 'ALL' ? `Все классы (${visibleClasses.length})` : lvl}
              </button>
            ))}
          </div>

          {hideSpoilers && (
            <div className="rounded border border-amber-500/40 bg-amber-950/20 px-4 py-3 font-mono-tech text-xs text-amber-200">
              СЛУЖЕБНОЕ ОГРАНИЧЕНИЕ S.T.A.G.: детальные протоколы по высшим мутантам и аномалиям
              (BIO-M2, BIO-A3, BIO-OMEGA) засекречены. Показан базовый минимум.
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {filteredClasses.map((item) => {
              const bioMedia = BIO_CLASS_MEDIA_MAP[item.code];
              return (
              <div
                key={item.code}
                className="flex flex-col justify-between rounded border border-slate-800 bg-[#0a0f14] p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-xs font-bold text-emerald-400">
                      {item.code} · {item.tier}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-semibold uppercase ${item.badgeCls}`}
                    >
                      УГРОЗА: {item.dangerLevel}
                    </span>
                  </div>

                  <h3 className="font-display mt-2 text-xl font-bold text-white uppercase">
                    {item.title}
                  </h3>

                  {bioMedia && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-[150px_1fr] sm:items-center">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedImage({
                            src: resolveMedia(bioMedia.src),
                            caption: `${item.code}: ${bioMedia.caption}`,
                          })
                        }
                        className="group relative h-32 w-full cursor-zoom-in overflow-hidden rounded border border-slate-700 bg-black"
                      >
                        <img
                          src={resolveMedia(bioMedia.src)}
                          alt={bioMedia.caption}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 font-mono-tech text-[9px] text-emerald-300">
                          <ZoomIn className="h-2.5 w-2.5" />
                          <span>Фото</span>
                        </span>
                      </button>

                      <div className="space-y-1.5 rounded border border-slate-800/80 bg-black/40 p-2.5 font-mono-tech text-[10px]">
                        {[
                          { label: 'Поражение ЦНС', val: bioMedia.cns, cls: 'bg-red-500' },
                          { label: 'Реакция на свет', val: bioMedia.light, cls: 'bg-amber-400' },
                          { label: 'Опасность / летальность', val: bioMedia.lethality, cls: 'bg-emerald-400' },
                        ].map((bar) => (
                          <div key={bar.label}>
                            <div className="mb-0.5 flex justify-between text-slate-300">
                              <span>{bar.label}</span>
                              <span>{bar.val}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div className={`h-full ${bar.cls}`} style={{ width: `${bar.val}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 rounded border border-slate-800/80 bg-black/40 px-3 py-2 text-xs">
                    <span className="font-mono-tech text-[10px] text-slate-400 uppercase">
                      Штамм / Вакцина:{' '}
                    </span>
                    <span className="text-slate-200">{item.agentOrVaccine}</span>
                  </div>

                  <div className="mt-3.5">
                    <div className="font-mono-tech mb-1.5 text-[10px] font-semibold text-amber-300 uppercase">
                      Признаки и клиническая картина
                    </div>
                    <ul className="space-y-1 text-xs leading-relaxed text-slate-300">
                      {item.symptoms.map((sym, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-red-400" />
                          <span>{sym}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-3.5 rounded border border-red-500/25 bg-red-950/15 p-3 text-xs leading-relaxed text-red-100/85">
                    <span className="font-mono-tech block text-[10px] font-semibold text-red-300 uppercase">
                      Протокол сдерживания S.T.A.G.
                    </span>
                    <span className="mt-1 block">{item.containmentProtocol}</span>
                  </div>
                </div>

                {item.linkedSubjects && item.linkedSubjects.length > 0 && (
                  <div className="mt-4 border-t border-slate-800 pt-3">
                    <div className="font-mono-tech mb-2 text-[10px] text-slate-500 uppercase">
                      Зафиксированные носители в базе:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.linkedSubjects.map((sub) => (
                        <button
                          key={sub.id}
                          onClick={() => onOpenPerson(sub.id)}
                          className="cursor-pointer rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono-tech text-[11px] text-emerald-300 transition-colors hover:bg-emerald-500/20"
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: S.T.A.G. QUANTUM EXPERIMENTS */}
      {subTab === 'quantum' && !isQuantumUnlocked && (
        <SectionLockGate
          title="Квантовые опыты S.T.A.G."
          subtitle="Закрытые отчёты Квантового отдела по телепортации материи, буферам MZP/MSB, нано-дронам NRDs и аномалиям QFP."
          badge="QIT-06 // КВАНТОВЫЙ ОТДЕЛ"
          sectionKey="quantum"
          targetKey="QUANTUM"
          expectedPasswords={TERMINAL_CONFIG.passwords.quantum}
          hintCode={TERMINAL_CONFIG.passwords.quantum[0] ?? '—'}
          onUnlock={onUnlockQuantum}
        />
      )}

      {subTab === 'quantum' && isQuantumUnlocked && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-cyan-500/30 bg-[#070d12] p-4">
            <div className="flex items-start gap-3">
              <Cpu className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
              <div className="text-xs leading-relaxed text-slate-300">
                <strong className="text-cyan-200">
                  Квантовый комплекс S.T.A.G. на Оленьем острове // Архивный терминал 04:
                </strong>{' '}
                реконструированная база данных проекта телепортации (Камеры 1–3, KMUC, Файл 89) и
                реестр опытов QIT / MSM.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setQuantumView('archive')}
                className={`cursor-pointer rounded border px-3 py-1.5 font-mono-tech text-[11px] font-semibold uppercase transition-colors ${
                  quantumView === 'archive'
                    ? 'border-cyan-400 bg-cyan-600 text-white'
                    : 'border-slate-700 bg-black/50 text-slate-300 hover:border-cyan-500/50'
                }`}
              >
                Архивный терминал 04
              </button>
              <button
                type="button"
                onClick={() => setQuantumView('experiments')}
                className={`cursor-pointer rounded border px-3 py-1.5 font-mono-tech text-[11px] font-semibold uppercase transition-colors ${
                  quantumView === 'experiments'
                    ? 'border-cyan-400 bg-cyan-600 text-white'
                    : 'border-slate-700 bg-black/50 text-slate-300 hover:border-cyan-500/50'
                }`}
              >
                Опыты EXP-Q ({quantumExperiments.length})
              </button>
              <button
                type="button"
                onClick={onLockQuantum}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 font-mono-tech text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
              >
                <Lock className="h-3 w-3" />
                <span>Закрыть раздел</span>
              </button>
            </div>
          </div>

          {quantumView === 'archive' && (
            <div className="overflow-hidden rounded-md border border-cyan-500/35 bg-[#05080b]">
              {/* Top terminal strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/40 bg-[#071017] px-4 py-2.5 font-mono-tech">
                <div>
                  <div className="text-xs font-bold tracking-widest text-cyan-300 uppercase">
                    S.T.A.G. INDUSTRIES
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase">
                    КВАНТОВЫЙ КОМПЛЕКС НА ОЛЕНЬЕМ ОСТРОВЕ // АРХИВНЫЙ ТЕРМИНАЛ 04
                  </div>
                </div>
                <span className="text-[10px] font-semibold tracking-wider text-red-400 uppercase">
                  СОВЕРШЕННО СЕКРЕТНО // УРОВЕНЬ ДОПУСКА 5
                </span>
              </div>

              <div className="grid lg:grid-cols-[270px_1fr]">
                {/* Left Sidebar Navigation */}
                <aside className="border-b border-slate-800 bg-[#070b10] p-2.5 lg:border-r lg:border-b-0">
                  <div className="space-y-1">
                    {quantumArchiveSections.map((sec) => {
                      const active = sec.id === activeArchive?.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => setArchiveId(sec.id)}
                          className={`w-full cursor-pointer rounded border px-3 py-2.5 text-left font-mono-tech transition-colors ${
                            active
                              ? 'border-cyan-400/60 bg-cyan-950/55 text-white'
                              : 'border-transparent bg-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900/50 hover:text-slate-200'
                          }`}
                        >
                          <div className="text-[9px] tracking-wider text-cyan-400/90 uppercase">
                            {sec.navGroup}
                          </div>
                          <div className="mt-0.5 text-[11px] font-semibold uppercase">
                            {sec.navLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </aside>

                {/* Main Terminal Content */}
                {activeArchive ? (() => {
                  const archiveHero = resolveArchiveHeroImage(activeArchive);
                  return (
                <div className="space-y-5 p-5 sm:p-6">
                  <div className="border-b border-slate-800 pb-3">
                    <h3 className="font-mono-tech text-lg font-bold tracking-wider text-cyan-300 uppercase sm:text-xl">
                      {activeArchive.pageTitle}
                    </h3>
                  </div>

                  {archiveHero && (
                    <figure className="overflow-hidden rounded border border-cyan-500/35 bg-black/50">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedImage({
                            src: resolveMedia(archiveHero.src),
                            caption: archiveHero.caption,
                          })
                        }
                        className="group relative block w-full cursor-zoom-in overflow-hidden"
                      >
                        <img
                          src={resolveMedia(archiveHero.src)}
                          alt={archiveHero.caption}
                          loading="lazy"
                          className="max-h-72 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="absolute right-2 bottom-2 flex items-center gap-1 rounded border border-cyan-500/40 bg-black/75 px-2 py-0.5 font-mono-tech text-[9px] text-cyan-200">
                          <ZoomIn className="h-3 w-3" />
                          <span>Увеличить</span>
                        </div>
                      </button>
                      <figcaption className="border-t border-slate-800 px-3 py-2 font-mono-tech text-[10px] text-slate-400">
                        {archiveHero.caption} (нажмите для увеличения)
                      </figcaption>
                    </figure>
                  )}

                  {activeArchive.introParagraphs?.map((p, idx) => (
                    <p key={idx} className="font-mono-tech text-xs leading-relaxed text-slate-200">
                      {p}
                    </p>
                  ))}

                  {activeArchive.leadBanner && renderCallout(activeArchive.leadBanner)}

                  {activeArchive.subsections?.map((sub, idx) => (
                    <div key={idx} className="space-y-3 border-t border-slate-800/70 pt-4 first:border-t-0 first:pt-0">
                      <h4 className="border-l-2 border-cyan-400 pl-3 font-mono-tech text-sm font-bold text-white uppercase">
                        {sub.heading}
                      </h4>

                      {sub.paragraphs?.map((p, pIdx) => (
                        <p key={pIdx} className="font-mono-tech text-xs leading-relaxed text-slate-300">
                          {p}
                        </p>
                      ))}

                      {sub.bullets && sub.bullets.length > 0 && (
                        <ul className="space-y-1.5 font-mono-tech text-xs leading-relaxed text-slate-300">
                          {sub.bullets.map((b, bIdx) => (
                            <li key={bIdx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-cyan-400" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {sub.image && (
                        <figure className="overflow-hidden rounded border border-cyan-500/35 bg-black/50">
                          <button
                            type="button"
                            onClick={() =>
                              setZoomedImage({
                                src: resolveMedia(sub.image!.src),
                                caption: sub.image!.caption,
                              })
                            }
                            className="block w-full cursor-zoom-in"
                          >
                            <img
                              src={resolveMedia(sub.image.src)}
                              alt={sub.image.caption}
                              loading="lazy"
                              className="max-h-72 w-full object-cover"
                            />
                          </button>
                          <figcaption className="border-t border-slate-800 px-3 py-2 font-mono-tech text-[10px] text-slate-400">
                            {sub.image.caption} (нажмите для увеличения)
                          </figcaption>
                        </figure>
                      )}

                      {sub.callout && renderCallout(sub.callout)}

                      {sub.quote && (
                        <blockquote className="border-l-2 border-red-500 bg-red-950/20 px-4 py-3 font-mono-tech text-xs italic leading-relaxed text-red-100/90">
                          <div>{sub.quote.text}</div>
                          {sub.quote.source && (
                            <footer className="mt-1.5 text-right text-[10px] not-italic text-cyan-300">
                              Источник: {sub.quote.source}
                            </footer>
                          )}
                        </blockquote>
                      )}
                    </div>
                  ))}

                  {(() => {
                    const tKey = `${activeArchive.id} ${activeArchive.navLabel} ${activeArchive.pageTitle}`.toLowerCase();
                    if (
                      tKey.includes('суперпоз') ||
                      tKey.includes('89') ||
                      tKey.includes('теор') ||
                      tKey.includes('фаза 4') ||
                      tKey.includes('машина')
                    ) {
                      return <QuantumNotebookScan sectionTitle={activeArchive.pageTitle} />;
                    }
                    return null;
                  })()}
                </div>
                  );
                })() : (
                  <div className="p-6 font-mono-tech text-xs text-slate-400">
                    Загрузка квантового архива...
                  </div>
                )}
              </div>
            </div>
          )}

          {quantumView === 'experiments' && (
            <>
              <div className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-[#0a0f14] px-4 py-3">
            <span className="font-mono-tech mr-2 text-[11px] text-slate-400 uppercase">
              Статус опытов:
            </span>
            {['ALL', '98.7% УСПЕХ', 'АНОМАЛИЯ QFP', 'КРИТИЧЕСКИЙ СБОЙ', 'ЗАСЕКРЕЧЕНО'].map(
              (st) => (
                <button
                  key={st}
                  onClick={() => setQuantumFilter(st)}
                  className={`cursor-pointer rounded px-2.5 py-1 font-mono-tech text-[10px] uppercase transition-colors ${
                    quantumFilter === st
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-800/70 text-slate-400 hover:text-white'
                  }`}
                >
                  {st === 'ALL' ? `Все (${quantumExperiments.length})` : st}
                </button>
              )
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {filteredQuantum.map((exp, expIdx) => {
              const expImg = resolveQuantumExpImage(exp, expIdx);
              return (
              <div
                key={exp.id}
                className="flex flex-col justify-between rounded border border-slate-800 bg-[#080d12] p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-xs font-bold text-cyan-400">
                      {exp.code} // {exp.sector}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-semibold uppercase ${exp.statusCls}`}
                    >
                      {exp.status}
                    </span>
                  </div>

                  <h3 className="font-display mt-2 text-xl font-bold text-white uppercase">
                    {exp.codename}
                  </h3>
                  <div className="mt-1 font-mono-tech text-[11px] text-slate-400">
                    Руководитель: {exp.lead}
                  </div>

                  {expImg && (
                    <figure className="mt-3 overflow-hidden rounded border border-cyan-500/30 bg-black/60">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedImage({
                            src: resolveMedia(expImg.src),
                            caption: expImg.caption,
                          })
                        }
                        className="group relative block w-full cursor-zoom-in overflow-hidden"
                      >
                        <img
                          src={resolveMedia(expImg.src)}
                          alt={expImg.caption}
                          loading="lazy"
                          className="h-48 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                        <div className="absolute top-2 left-2 flex items-center gap-1 rounded border border-cyan-500/45 bg-black/75 px-2 py-0.5 font-mono-tech text-[9px] font-semibold text-cyan-300 uppercase">
                          <Camera className="h-3 w-3" />
                          <span>АРХИВ // {exp.code}</span>
                        </div>
                        <div className="absolute right-2 bottom-2 flex items-center gap-1 rounded border border-slate-700 bg-black/75 px-2 py-0.5 font-mono-tech text-[9px] text-slate-200">
                          <ZoomIn className="h-3 w-3 text-cyan-400" />
                          <span>Увеличить</span>
                        </div>
                      </button>
                      <figcaption className="border-t border-slate-800/90 px-3 py-1.5 font-mono-tech text-[10px] text-slate-400">
                        {expImg.caption}
                      </figcaption>
                    </figure>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {exp.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded border border-cyan-500/30 bg-cyan-950/30 px-2 py-0.5 font-mono-tech text-[10px] text-cyan-200"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3.5 space-y-2.5 text-xs leading-relaxed">
                    <div>
                      <span className="font-mono-tech text-[10px] font-semibold text-slate-400 uppercase">
                        Цель:{' '}
                      </span>
                      <span className="text-slate-200">{exp.objective}</span>
                    </div>
                    <div>
                      <span className="font-mono-tech text-[10px] font-semibold text-slate-400 uppercase">
                        Ход испытания:{' '}
                      </span>
                      <span className="text-slate-300">{exp.procedure}</span>
                    </div>
                    <div>
                      <span className="font-mono-tech text-[10px] font-semibold text-emerald-400 uppercase">
                        Результат:{' '}
                      </span>
                      <span className="text-emerald-100/90">{exp.findings}</span>
                    </div>
                  </div>

                  <div className="mt-3.5 rounded border border-amber-500/30 bg-amber-950/20 p-3 text-xs leading-relaxed text-amber-100/90">
                    <div className="font-mono-tech mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-amber-300 uppercase">
                      <Radio className="h-3.5 w-3.5" />
                      <span>Зафиксированная аномалия / Побочный эффект</span>
                    </div>
                    <span>{exp.anomalyNote}</span>
                  </div>
                </div>

                {exp.linkedSubjects && exp.linkedSubjects.length > 0 && (
                  <div className="mt-4 border-t border-slate-800 pt-3">
                    <div className="font-mono-tech mb-2 text-[10px] text-slate-500 uppercase">
                      Связанные лица и объекты:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {exp.linkedSubjects.map((sub) => (
                        <button
                          key={sub.id}
                          onClick={() => onOpenPerson(sub.id)}
                          className="cursor-pointer rounded border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 font-mono-tech text-[11px] text-cyan-200 transition-colors hover:bg-cyan-500/20"
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: S.T.A.G. CORPORATION & DEERISLE TELEPORTATION STUDY */}
      {subTab === 'stag' && (
        <div className="space-y-5">
          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5 sm:p-6">
            <div className="font-mono-tech text-xs font-semibold text-emerald-400 uppercase">
              S.T.A.G. INDUSTRIES // ОБЩИЙ КОНЦЕПТ КОРПОРАЦИИ
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              <strong className="text-white">S.T.A.G. INDUSTRIES</strong> — глобальная
              научно-технологическая корпорация, пережившая зомби-апокалипсис и ставшая ключевой
              организацией выживания. Изначально созданная как передовой конгломерат, после
              катастрофы она трансформировалась в полностью автономную структуру, объединяющую
              научные исследования и производство жизненно важных препаратов.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Корпорация придерживается <strong className="text-emerald-300">строгого нейтралитета</strong>{' '}
              в отношениях с внешними группами: не вступает в союзы и не навязывает свою волю
              выжившим, позволяя жить бок о бок — но любые провокации, нападения или саботаж
              подавляются безотлагательно.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
              <div className="font-mono-tech mb-3 flex items-center gap-2 text-xs font-semibold text-red-400 uppercase">
                <AlertTriangle className="h-4 w-4" />
                <span>Реагирование на внешние угрозы (4 этапа)</span>
              </div>
              <ol className="space-y-2.5 text-xs leading-relaxed text-slate-300">
                <li>
                  <strong className="text-white">1. Обнаружение:</strong> сеть агентов фиксирует
                  подозрительную активность вокруг объектов или отрядов корпорации.
                </li>
                <li>
                  <strong className="text-white">2. Предупреждение:</strong> нарушителю направляют
                  официальный ультиматум — прекратить действия и извиниться, указываются срок и
                  последствия.
                </li>
                <li>
                  <strong className="text-white">3. Подавление:</strong> охрана или спецназ
                  нейтрализуют угрозу — задерживают, вытесняют или уничтожают.
                </li>
                <li>
                  <strong className="text-white">4. Наказание:</strong> против организаторов и их
                  базы применяются показательные меры. О них сообщают публично (радио, листовки,
                  торговые посты), усиливают патрули и демонстрируют тяжёлое вооружение.
                </li>
              </ol>
            </div>

            <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
              <div className="font-mono-tech mb-3 flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase">
                <CheckCircle2 className="h-4 w-4" />
                <span>Основные направления деятельности</span>
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
                <li>
                  <strong className="text-white">1. Медицина:</strong> изучает, разрабатывает,
                  производит и продаёт препараты.
                </li>
                <li>
                  <strong className="text-white">2. Платные медицинские услуги:</strong> квалифицированная
                  помощь выжившим на коммерческой основе.
                </li>
                <li>
                  <strong className="text-white">3. Научные исследования:</strong> изучение вируса,
                  разработка систем защиты и биоматериалов, продажа разработок.
                </li>
                <li>
                  <strong className="text-white">4. Производство:</strong> выпуск медикаментов,
                  оборудования, запчастей, продовольствия и энергии для собственных нужд и продажи.
                </li>
                <li>
                  <strong className="text-white">5. Безопасность:</strong> охрана объектов силами
                  частных подразделений, платное сопровождение грузов, ведение реестра угроз.
                </li>
              </ul>
            </div>
          </div>

          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-3 flex items-center gap-2 text-xs font-semibold text-amber-300 uppercase">
              <Users className="h-4 w-4" />
              <span>Подразделения корпорации S.T.A.G. INDUSTRIES</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded border border-slate-800 bg-black/40 p-3.5 text-xs">
                <div className="font-semibold text-white">1. Научно-исследовательский блок</div>
                <p className="mt-1 text-slate-400">
                  Лабораторное изучение вируса, квантовых и биологических проектов.
                </p>
              </div>
              <div className="rounded border border-slate-800 bg-black/40 p-3.5 text-xs">
                <div className="font-semibold text-white">2. Производственный блок</div>
                <p className="mt-1 text-slate-400">
                  Выпуск медикаментов, запчастей, продовольствия и энергообеспечения.
                </p>
              </div>
              <div className="rounded border border-red-500/30 bg-red-950/15 p-3.5 text-xs">
                <div className="font-semibold text-red-200">3. Отдел безопасности</div>
                <p className="mt-1 text-slate-300">
                  Охрана научных и производственных объектов. Униформа: полный комплект
                  STAG-формы (чёрно-красный или чёрный с символикой S.T.A.G.).
                </p>
              </div>
              <div className="rounded border border-red-500/40 bg-red-950/25 p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-red-200">
                  <Crosshair className="h-3.5 w-3.5 text-red-400" />
                  <span>4. Группа специального назначения S.T.A.G.</span>
                </div>
                <p className="mt-1 text-slate-300">
                  Спецзадачи за пределами регионов влияния. Униформа: <strong>ERGL</strong>{' '}
                  (красно-белая пятнистая форма: рубашка + штаны, остальное — на выбор).
                </p>
              </div>
            </div>
          </div>

          <div className="rounded border border-cyan-500/30 bg-[#070d12] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="font-mono-tech flex items-center gap-2 text-xs font-semibold text-cyan-300 uppercase">
                <Atom className="h-4 w-4" />
                <span>АРХИВ LATEST STUDIES // DEERISLE (Д-р С. Купер)</span>
              </div>
              <span className="font-mono-tech text-[10px] text-slate-500">
                info.stagindustries.org
              </span>
            </div>

            <h3 className="font-display mt-3 text-xl font-bold text-white uppercase">
              Установка декомпозиции и реконструкции частиц (проект телепортации на Оленьем острове)
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Исследование <strong className="text-cyan-200">Д-ра С. Купера (S.T.A.G. Industries, Deerisle)</strong>{' '}
              по применению Теории квантовой реализации (QIT) и Механики молекулярной стабилизации
              (MSM) для разбора и сборки материи.
            </p>

            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded border border-slate-800 bg-black/45 p-3">
                <div className="font-mono-tech text-[10px] text-cyan-400 uppercase">
                  Выбор площадки (QTD)
                </div>
                <div className="mt-1 text-slate-300">
                  <strong>Ледяной склеп (Icy Crypt)</strong> на Deerisle выбран по принципу
                  квантовой термодинамики: холод и толща льда снижают тепловой и квантовый шум.
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-black/45 p-3">
                <div className="font-mono-tech text-[10px] text-cyan-400 uppercase">
                  Камера и экранирование
                </div>
                <div className="mt-1 text-slate-300">
                  <strong>Hyper-Resonance Chamber (HRC)</strong> удерживает разобранные частицы, а
                  трёхслойное ферроквантовое покрытие (<strong>TFC/TLFC</strong>) защищает от
                  внешних помех.
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-black/45 p-3">
                <div className="font-mono-tech text-[10px] text-cyan-400 uppercase">
                  Сканеры и передача
                </div>
                <div className="mt-1 text-slate-300">
                  <strong>QAS</strong> строит квантовый чертёж (QB) и передаёт его через
                  запутанные маяки (<strong>QERBs</strong>) в точку сборки в{' '}
                  <strong>Южном кратере</strong>.
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-black/45 p-3">
                <div className="font-mono-tech text-[10px] text-cyan-400 uppercase">
                  Протоколы безопасности
                </div>
                <div className="mt-1 text-slate-300">
                  <strong>Molecular State Buffer (MSB/MZP)</strong> хранит резервную копию
                  состояния, а нано-дроны (<strong>NRDs</strong>) исправляют смещения атомов.
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-black/45 p-3 sm:col-span-2">
                <div className="font-mono-tech text-[10px] text-amber-300 uppercase">
                  Результаты тестов и аномалия QFP
                </div>
                <div className="mt-1 text-slate-300">
                  Первые тесты на небиологических объектах дали точность <strong>98.7%</strong>.
                  Ошибки в 1.3% вызваны эффектом квантовых флуктуаций (<strong>QFP</strong>) —
                  применительно к живым людям даже малейшее отклонение критично.
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <QuantumTeleportBlueprintSvg />

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    setZoomedImage({
                      src: resolveMedia('images/quantum-crypt.jpg'),
                      caption: 'Площадка Ледяного склепа (QTD) — охлаждённый квантовый резонатор',
                    })
                  }
                  className="group relative overflow-hidden rounded border border-cyan-500/35 bg-black/60 text-left cursor-zoom-in"
                >
                  <img
                    src={resolveMedia('images/quantum-crypt.jpg')}
                    alt="Ледяной склеп"
                    loading="lazy"
                    className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="border-t border-slate-800 px-3 py-2 font-mono-tech text-[10px] text-cyan-200">
                    Площадка 1: Ледяной склеп (QTD / HRC) — нажмите для увеличения
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoomedImage({
                      src: resolveMedia('images/quantum-crater.jpg'),
                      caption: 'Площадка Южного кратера — приёмная сфера реконструкции QB',
                    })
                  }
                  className="group relative overflow-hidden rounded border border-cyan-500/35 bg-black/60 text-left cursor-zoom-in"
                >
                  <img
                    src={resolveMedia('images/quantum-crater.jpg')}
                    alt="Южный кратер"
                    loading="lazy"
                    className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="border-t border-slate-800 px-3 py-2 font-mono-tech text-[10px] text-cyan-200">
                    Площадка 2: Южный кратер (точка сборки) — нажмите для увеличения
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {zoomedImage && (
        <div
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl overflow-hidden rounded-lg border border-cyan-500/50 bg-[#070b10] shadow-2xl"
          >
            <img
              src={zoomedImage.src}
              alt={zoomedImage.caption}
              className="max-h-[80vh] w-full object-contain"
            />
            <div className="flex items-center justify-between gap-3 border-t border-slate-800 px-4 py-2.5 font-mono-tech text-xs text-slate-300">
              <span>{zoomedImage.caption}</span>
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                className="cursor-pointer rounded border border-slate-700 bg-black/50 px-2.5 py-1 text-[11px] text-slate-200 hover:border-cyan-500"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
