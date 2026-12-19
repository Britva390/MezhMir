import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Biohazard,
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  FileText,
  FileWarning,
  FlaskConical,
  FolderLock,
  History,
  Info,
  Layers,
  Lock,
  Network,
  ShieldAlert,
  ZoomIn,
} from 'lucide-react';
import {
  EMPTY_REGISTRY_PAYLOAD,
  EXPERIMENT_GROUPS,
  ExperimentGroupId,
  InfectionTierColor,
  REGISTRY_SECTIONS,
  RegistrySectionId,
  SerumEntry,
} from '../../config/archiveRegistryData';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { BunkerBlueprintSvg } from './ArchiveVisuals';
import { SectionLockGate } from './SectionLockGate';
import { SerumScannedDocument } from './SerumScannedDocument';

const resolveFacilityPhoto = (code: string, name: string, idx: number) => {
  const key = `${code} ${name}`.toLowerCase();
  if (key.includes('альфа')) {
    return {
      src: 'images/bunker-ruins-alpha.jpg',
      caption: 'Блок «Альфа» — коридор изоляторов №1–№6 после инцидента',
    };
  }
  if (key.includes('бета')) {
    return {
      src: 'images/facility-beta-lab.jpg',
      caption: 'Блок «Бета» — лаборатория синтеза сывороток и криохранилище',
    };
  }
  if (key.includes('гамма')) {
    return {
      src: 'images/facility-gamma-sector.jpg',
      caption: 'Блок «Гамма» — гермозатвор III–IV класса и сектор утилизации',
    };
  }
  if (key.includes('служеб') || key.includes('арм-04')) {
    return {
      src: 'images/facility-arm04-server.jpg',
      caption: 'Узел АРМ-04 «Горизонт» — автономный серверный зал и катушки перехватов',
    };
  }
  const pool = [
    { src: 'images/deer-isle-camp.jpg', caption: 'Олений остров — внешняя площадка и маскпостройки' },
    { src: 'images/bunker-ruins-alpha.jpg', caption: 'Блок «Альфа»' },
    { src: 'images/facility-beta-lab.jpg', caption: 'Блок «Бета»' },
    { src: 'images/facility-gamma-sector.jpg', caption: 'Блок «Гамма»' },
    { src: 'images/facility-arm04-server.jpg', caption: 'Узел АРМ-04' },
  ];
  return pool[idx % pool.length];
};

const INCIDENT_STEP_PHOTO: Record<string, { src: string; caption: string }> = {
  '01': {
    src: 'images/exp-serum-gamma3.jpg',
    caption: 'Улика 01 // Партии сывороток в криоконтейнере Блока «Бета»',
  },
  '03': {
    src: 'images/patient-1332-vera.jpg',
    caption: 'Улика 03 // Доктор В. А. Соколова до отстранения',
  },
  '05': {
    src: 'images/exp-lab-isolation.jpg',
    caption: 'Улика 05 // Изолятор №4 и цикл инфузий «Омега-С»',
  },
  '06': {
    src: 'images/bunker-ruins-alpha.jpg',
    caption: 'Улика 06 // Коридор изоляторов Блока «Альфа» после вскрытия двери №4',
  },
  '08': {
    src: 'images/facility-arm04-server.jpg',
    caption: 'Улика 08 // Серверная АРМ-04 в режиме консервации «Тишина»',
  },
  '09': {
    src: 'images/facility-gamma-sector.jpg',
    caption: 'Улика 09 // Опущенные гермопереборки и прекращение исходящего трафика',
  },
};

const EXPERIMENT_PHOTO_MAP: Record<string, { src: string; caption: string }> = {
  'П-0401': {
    src: 'images/exp-interrogation-light.jpg',
    caption: 'Допросная №2 («Свет»), Блок «Альфа» — установка пучка 4500 лм',
  },
  'П-0407': {
    src: 'images/bunker-ruins-alpha.jpg',
    caption: 'Звукоизолированный контур Блока «Альфа» (акустическая депривация)',
  },
  'П-0411': {
    src: 'images/guard-smirnova.jpg',
    caption: 'Фиксация О-03 Смирновой на фоне трансляции белого шума 65 дБ',
  },
  'П-0512': {
    src: 'images/exp-lab-isolation.jpg',
    caption: 'Изолятор №4 — стойка инфузии «Омега-С» (схема 6/6) и ЭЭГ-контроль',
  },
  'П-0520': {
    src: 'images/guard-o09-lapin.jpg',
    caption: 'Полевые испытания «Альфа-7» у внешних вольеров (О-09 Лапин)',
  },
  'П-0533': {
    src: 'images/exp-serum-gamma3.jpg',
    caption: 'Криоконтейнер с опытными ампулами серии «Гамма-3» до изъятия формулы',
  },
  'П-0540': {
    src: 'images/biohazard-zone.jpg',
    caption: 'Биохимический шлюз Блока «Бета» — зона титрования доз',
  },
  'П-0602': {
    src: 'images/patient-1332-vera.jpg',
    caption: 'Дело №1332 — фотофиксация перед прорывом изолятора №4',
  },
  'П-0610': {
    src: 'images/cell-zombie-1004.jpg',
    caption: 'Групповой бокс наблюдения после синхронизации речевых маркеров',
  },
  'П-0618': {
    src: 'images/subject-101-chronometer.jpg',
    caption: 'Мониторинг сменного цикла 6/6 у гермозатвора Д-3',
  },
  'П-0703': {
    src: 'images/subject-60-weeper.jpg',
    caption: 'Протокол «Изъятие» — изолятор №2 после серии сенсорной депривации',
  },
  'П-0711': {
    src: 'images/subject-33-empty.jpg',
    caption: 'Субъект 33 — фиксация замещения имени в световой камере',
  },
  'П-0719': {
    src: 'images/subject-114-double.jpg',
    caption: 'Лаборатория 3 — проверка устойчивости показаний по протоколу «Паттерн»',
  },
  'П-0805': {
    src: 'images/cell-zombie-0912.jpg',
    caption: 'Камера И-03 — проба снижения болевого порога на III стадии',
  },
  'П-0812': {
    src: 'images/guard-kotov.jpg',
    caption: 'Проект «Паттерн» — наблюдение депривации сна (О-05 Котов)',
  },
  'П-0820': {
    src: 'images/subject-12-carrier.jpg',
    caption: 'Температурная серия Блока «Бета» — выброс спор у вентшахты',
  },
  'П-0901': {
    src: 'images/subject-07-cell.jpg',
    caption: 'Остаточный кадр бокса Блока «Гамма» — Субъект 07 (до изъятия дела)',
  },
  'П-0907': {
    src: 'images/guard-o02-melnikov.jpg',
    caption: 'Хирургический контур «Наследник» (О-02 Мельников, инцидент в оперблоке)',
  },
  'П-0912': {
    src: 'images/cell-zombie-0945.jpg',
    caption: 'Попытка обратного вывода в усиленном боксе И-06 (необратимая фаза)',
  },
  'П-1004': {
    src: 'images/subject-88-symbiont.jpg',
    caption: 'Субъект 88 («Симбионт») — интеграция с вентшахтой Блока «Гамма»',
  },
  'П-1005': {
    src: 'images/subject-45-golem.jpg',
    caption: 'Субъект 45 («Голем») — разгромленный усиленный изолятор после «Альфа-7»',
  },
  'П-1006': {
    src: 'images/subject-51-vessel.jpg',
    caption: 'Субъект 51 («Сосуд») — нейро-интерфейс в аппаратной Блока «Бета»',
  },
  'П-1007': {
    src: 'images/subject-99-mirror.jpg',
    caption: 'Свинцовый бокс протокола «Горизонт» — Субъект 99 («Зеркало»)',
  },
  'П-1008': {
    src: 'images/subject-121-frost-man.jpg',
    caption: 'Крио-адаптация (-22 °C) — Субъект 121 на внешнем периметре',
  },
  'П-1009': {
    src: 'images/subject-122-frost-woman.jpg',
    caption: 'Термобарьер — Субъект 122 на заснеженном склоне у бункера',
  },
  'П-1010': {
    src: 'images/mutant-1-tall.jpg',
    caption: 'Образец М-01 — остео-мутация после ударного курса «Гема-4»',
  },
  'П-1011': {
    src: 'images/mutant-2-tendril.jpg',
    caption: 'Образец М-02 — перекрёстный нейро-микозный синтез («Паттерн-М»)',
  },
  'П-1012': {
    src: 'images/mutant-3-riot.jpg',
    caption: 'Образец М-03 — гипертрофия в штурмовом комплекте POLICE',
  },
  'П-1013': {
    src: 'images/patient-baibak.webp',
    caption: 'Проект «ГРЕХ» // Объект «Лень» (БайБак) — бронированный изолятор',
  },
};

interface ArchiveRegistryModuleProps {
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onOpenPerson: (personId: string) => void;
  initialSection?: RegistrySectionId;
}

const TIER_COLOR_MAP: Record<
  InfectionTierColor,
  { badge: string; border: string; dot: string; label: string }
> = {
  green: {
    badge: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
    border: 'border-emerald-500/35',
    dot: 'bg-emerald-400',
    label: 'ЗЕЛЁНЫЙ',
  },
  yellow: {
    badge: 'border-amber-400/50 bg-amber-400/15 text-amber-200',
    border: 'border-amber-400/35',
    dot: 'bg-amber-300',
    label: 'ЖЁЛТЫЙ',
  },
  orange: {
    badge: 'border-orange-500/50 bg-orange-500/15 text-orange-300',
    border: 'border-orange-500/35',
    dot: 'bg-orange-400',
    label: 'ОРАНЖЕВЫЙ',
  },
  red: {
    badge: 'border-red-500/55 bg-red-500/20 text-red-300',
    border: 'border-red-500/40',
    dot: 'bg-red-500',
    label: 'КРАСНЫЙ',
  },
};

export function ArchiveRegistryModule({
  isUnlocked,
  onUnlock,
  onLock,
  onOpenPerson,
  initialSection = 'overview',
}: ArchiveRegistryModuleProps) {
  const { trackFileOpen, loreBundle, loreLoading } = usePlayerAuth();
  const [activeSection, setActiveSection] = useState<RegistrySectionId>(initialSection);
  const [expGroup, setExpGroup] = useState<ExperimentGroupId | 'all'>('all');
  const [sealedNoticeOpen, setSealedNoticeOpen] = useState(false);
  const [expandedSerum, setExpandedSerum] = useState<string>('omega-c');
  const [zoomedScanSerum, setZoomedScanSerum] = useState<SerumEntry | null>(null);
  const [zoomedExpPhoto, setZoomedExpPhoto] = useState<{
    src: string;
    caption: string;
    code: string;
  } | null>(null);

  const resolveMedia = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path}`;

  if (!isUnlocked) {
    return (
      <SectionLockGate
        title="Сводный реестр дампа комплекса"
        subtitle="Восстановленные протоколы экспериментов, сывороток, объектов и хронология инцидента на Оленьем острове."
        badge="ДАМП-09 // СВОДНЫЙ РЕЕСТР"
        sectionKey="registry"
        targetKey="REGISTRY"
        expectedPasswords={TERMINAL_CONFIG.passwords.registry}
        hintCode={TERMINAL_CONFIG.passwords.registry[0] ?? '—'}
        onUnlock={onUnlock}
      />
    );
  }

  if (!loreBundle.registry) {
    return (
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-6 font-mono-tech text-xs text-slate-400">
        {loreLoading ? 'Загрузка сводного реестра дампа...' : 'Данные сводного реестра пока недоступны.'}
      </div>
    );
  }

  const {
    overview: OVERVIEW_DATA,
    experiments: DUMP_EXPERIMENTS,
    experimentCrosslinks: EXPERIMENT_CROSSLINKS,
    serums: SERUMS_DATA,
    diagnosticSigns: DIAGNOSTIC_SIGNS,
    infectedClasses: DUMP_INFECTED_CLASSES,
    facilities: FACILITIES_DATA,
    securityProtocols: SECURITY_PROTOCOLS,
    incidentTimeline: INCIDENT_TIMELINE,
    relatedOrganizations: RELATED_ORGANIZATIONS,
    reconstruction: STAG_RECONSTRUCTION,
  } = loreBundle.registry ?? EMPTY_REGISTRY_PAYLOAD;

  const filteredExperiments =
    expGroup === 'all'
      ? DUMP_EXPERIMENTS
      : DUMP_EXPERIMENTS.filter((e) => e.group === expGroup);

  return (
    <div className="space-y-5">
      {/* Top Archive Dump Banner + Navigation Back to Object 1332 */}
      <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-mono-tech flex items-center gap-2 text-[11px] font-semibold tracking-wider text-emerald-400 uppercase">
              <FolderLock className="h-4 w-4" />
              <span>АРМ-04 «ГОРИЗОНТ» // СВОДНЫЙ АРХИВНЫЙ ДАМП (ВОССТАНОВЛЕННЫЕ ФРАГМЕНТЫ)</span>
            </div>
            <h2 className="font-display mt-1.5 text-2xl font-bold tracking-wide text-white uppercase sm:text-3xl">
              Сводный реестр дампа комплекса
            </h2>
            <p className="mt-1 font-mono-tech text-xs text-slate-400">
              Разрозненные служебные материалы, протоколы и сводки по площадке на Оленьем острове.
              Часть сведений удалена либо не подтверждена.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLock}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-3 py-2 font-mono-tech text-xs text-slate-300 hover:border-red-500/50 hover:text-red-300"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Закрыть реестр</span>
            </button>
            <button
              onClick={() => onOpenPerson('person-1332')}
              className="inline-flex cursor-pointer items-center gap-2 rounded border border-red-500/45 bg-red-500/15 px-3.5 py-2 font-mono-tech text-xs font-semibold text-red-200 uppercase transition-colors hover:bg-red-500/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>К объекту 1332</span>
            </button>
          </div>
        </div>

        {/* Section Tabs Grid */}
        <div className="mt-4 grid grid-cols-1 gap-1.5 border-t border-slate-800 pt-4 sm:grid-cols-3">
          {REGISTRY_SECTIONS.map((sec) => {
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => {
                  setActiveSection(sec.id);
                  trackFileOpen(`registry:${sec.id}`, sec.label);
                }}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-3 py-2 text-left transition-all ${
                  active
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                    : 'border-slate-800/90 bg-black/35 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <span className="truncate font-mono-tech text-xs">
                  <span className="mr-1.5 text-emerald-400">[{sec.code}]</span>
                  <span>{sec.label}</span>
                </span>
                <span className="shrink-0 rounded bg-black/60 px-1.5 py-0.5 font-mono-tech text-[9px] text-slate-400 uppercase">
                  {sec.statusTag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 01: ОБЩАЯ ИНФОРМАЦИЯ */}
      {activeSection === 'overview' && (
        <div className="space-y-4">
          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-3 flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase">
              <Info className="h-4 w-4" />
              <span>01 // ПАСПОРТ ПЛОЩАДКИ И СТАТУС МОДУЛЯ</span>
            </div>
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded border border-slate-800 bg-black/40 p-3.5">
                <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                  Обозначение модуля
                </div>
                <div className="mt-1 font-semibold text-white">{OVERVIEW_DATA.designation}</div>
              </div>
              <div className="rounded border border-slate-800 bg-black/40 p-3.5">
                <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                  Локация
                </div>
                <div className="mt-1 font-semibold text-white">{OVERVIEW_DATA.location}</div>
              </div>
              <div className="rounded border border-slate-800 bg-black/40 p-3.5">
                <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                  Назначение узла
                </div>
                <div className="mt-1 text-slate-300">{OVERVIEW_DATA.moduleType}</div>
              </div>
              <div className="rounded border border-slate-800 bg-black/40 p-3.5">
                <div className="font-mono-tech text-[10px] text-slate-500 uppercase">
                  Официальное прикрытие
                </div>
                <div className="mt-1 text-slate-300">{OVERVIEW_DATA.coverStory}</div>
              </div>
            </div>
          </div>

          {/* Уровни допуска */}
          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-3 text-xs font-semibold text-amber-300 uppercase">
              УРОВНИ ДОПУСКА В КОНТУРЕ АРМ-04
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {OVERVIEW_DATA.clearanceLevels.map((lvl) => (
                <div
                  key={lvl.level}
                  className="rounded border border-slate-800 bg-black/40 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech font-bold text-emerald-300">{lvl.level}</span>
                    <span className="font-mono-tech text-[10px] text-slate-500">{lvl.note}</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-slate-300">{lvl.scope}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Руководство и подразделения */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
              <div className="font-mono-tech mb-3 text-xs font-semibold text-emerald-400 uppercase">
                РУКОВОДСТВО И КУРАТОРСТВО
              </div>
              <div className="space-y-2.5 text-xs">
                {OVERVIEW_DATA.leadership.map((item) => (
                  <div
                    key={item.role}
                    className="rounded border border-slate-800/80 bg-black/35 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tech text-[10px] text-slate-400 uppercase">
                        {item.role}
                      </span>
                      <span className="font-mono-tech font-semibold text-white">
                        {item.person}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-400">{item.remark}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
                <div className="font-mono-tech mb-3 text-xs font-semibold text-emerald-400 uppercase">
                  ПОДРАЗДЕЛЕНИЯ КОМПЛЕКСА
                </div>
                <div className="space-y-2 text-xs">
                  {OVERVIEW_DATA.divisions.map((div) => (
                    <div
                      key={div.name}
                      className="rounded border border-slate-800/80 bg-black/35 p-2.5"
                    >
                      <span className="font-semibold text-white">{div.name}: </span>
                      <span className="text-slate-300">{div.purpose}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
                <div className="font-mono-tech mb-2.5 text-xs font-semibold text-slate-300 uppercase">
                  ОБЯЗАННОСТИ И ЗАДАЧИ ПЕРСОНАЛА
                </div>
                <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                  {OVERVIEW_DATA.tasksAndDuties.map((task, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
                      <span>{task}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 02: STAG (РЕКОНСТРУКЦИЯ ДЕЛА) */}
      {activeSection === 'stag' && (
        <div className="space-y-4">
          <div className="rounded border border-amber-500/40 bg-amber-950/20 p-4 text-xs leading-relaxed text-amber-100/90">
            <div className="font-mono-tech mb-1 flex items-center gap-2 font-semibold text-amber-300 uppercase">
              <AlertTriangle className="h-4 w-4" />
              <span>СТАТУС МАТЕРИАЛА: РЕКОНСТРУКЦИЯ // НЕ ПОДТВЕРЖДЕНО</span>
            </div>
            <p>{STAG_RECONSTRUCTION.disclaimer}</p>
          </div>

          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech text-xs font-semibold text-emerald-400 uppercase">
              02 // ОПРЕДЕЛЕНИЕ СТРУКТУРЫ (ПО ОБРЫВКАМ ДОКУМЕНТОВ)
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {STAG_RECONSTRUCTION.definition}
            </p>
          </div>

          {/* История по периодам */}
          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-3 text-xs font-semibold text-emerald-400 uppercase">
              ИСТОРИЯ ПРИСУТСТВИЯ ПО ПЕРИОДАМ (ЧАСТИЧНАЯ РЕКОНСТРУКЦИЯ)
            </div>
            <div className="space-y-2.5">
              {STAG_RECONSTRUCTION.periods.map((p) => (
                <div
                  key={p.stage}
                  className="rounded border border-slate-800 bg-black/40 p-3.5 text-xs"
                >
                  <div className="font-mono-tech font-semibold text-amber-300 uppercase">
                    {p.stage}
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-300">{p.summary}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Структура и Направления */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
              <div className="font-mono-tech mb-3 text-xs font-semibold text-emerald-400 uppercase">
                РЕКОНСТРУИРОВАННЫЕ УРОВНИ УПРАВЛЕНИЯ
              </div>
              <div className="space-y-2.5 text-xs">
                {STAG_RECONSTRUCTION.structureLevels.map((lvl) => (
                  <div
                    key={lvl.tier}
                    className="rounded border border-slate-800 bg-black/40 p-3"
                  >
                    <div className="font-mono-tech font-semibold text-white">{lvl.tier}</div>
                    <p className="mt-1 leading-relaxed text-slate-300">{lvl.details}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
              <div className="font-mono-tech mb-3 text-xs font-semibold text-emerald-400 uppercase">
                НАПРАВЛЕНИЯ НАРАБОТОК (НЕ ПОДТВЕРЖДЕНО)
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
                {STAG_RECONSTRUCTION.researchDirections.map((dir, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded border border-slate-800/70 bg-black/30 p-2.5"
                  >
                    <span className="font-mono-tech text-emerald-400">0{i + 1}.</span>
                    <span>{dir}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Следы в дампе + Гипотезы */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
              <div className="font-mono-tech mb-3 text-xs font-semibold text-red-300 uppercase">
                СЛЕДЫ STAG В ТЕКУЩЕМ ДАМПЕ АРМ-04
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
                {STAG_RECONSTRUCTION.tracesInDump.map((trace, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                    <span>{trace}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
              <div className="font-mono-tech mb-3 text-xs font-semibold text-amber-300 uppercase">
                РАБОЧИЕ ГИПОТЕЗЫ О СУДЬБЕ СТРУКТУРЫ
              </div>
              <div className="space-y-2.5 text-xs">
                {STAG_RECONSTRUCTION.hypotheses.map((h) => (
                  <div
                    key={h.title}
                    className="rounded border border-slate-800 bg-black/40 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech font-semibold text-white">{h.title}</span>
                      <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono-tech text-[9px] text-amber-300">
                        {h.status}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-300">{h.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 03: КОМПЛЕКСЫ И ЛАБОРАТОРИИ */}
      {activeSection === 'facilities' && (
        <div className="space-y-4">
          <BunkerBlueprintSvg />

          <div className="grid gap-4 lg:grid-cols-2">
            {FACILITIES_DATA.map((fac, idx) => {
              const facPhoto = resolveFacilityPhoto(fac.code, fac.name, idx);
              return (
              <div
                key={fac.code}
                className="flex flex-col justify-between rounded border border-slate-800 bg-[#0a0f14] p-5"
              >
                <div>
                  <div className="font-mono-tech flex items-center gap-2 text-[11px] font-semibold text-emerald-400 uppercase">
                    <Building2 className="h-3.5 w-3.5" />
                    <span>{fac.code}</span>
                  </div>
                  <h3 className="font-display mt-1.5 text-xl font-bold text-white uppercase">
                    {fac.name}
                  </h3>
                  <div className="mt-1 font-mono-tech text-[11px] text-amber-300/90">
                    {fac.role}
                  </div>

                  {facPhoto && (
                    <figure className="mt-3 overflow-hidden rounded border border-slate-800 bg-black/60">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedExpPhoto({
                            src: resolveMedia(facPhoto.src),
                            caption: facPhoto.caption,
                            code: fac.code,
                          })
                        }
                        className="group relative block w-full cursor-zoom-in overflow-hidden"
                      >
                        <img
                          src={resolveMedia(facPhoto.src)}
                          alt={facPhoto.caption}
                          loading="lazy"
                          className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                        <div className="absolute right-2 bottom-2 flex items-center gap-1 rounded border border-slate-700 bg-black/75 px-2 py-0.5 font-mono-tech text-[9px] text-slate-200">
                          <ZoomIn className="h-3 w-3 text-emerald-400" />
                          <span>Увеличить</span>
                        </div>
                      </button>
                      <figcaption className="border-t border-slate-800/90 px-3 py-1.5 font-mono-tech text-[10px] text-slate-400">
                        {facPhoto.caption}
                      </figcaption>
                    </figure>
                  )}

                  <p className="mt-3 text-xs leading-relaxed text-slate-300">{fac.details}</p>
                </div>

                <div className="mt-4 border-t border-slate-800 pt-3">
                  <div className="font-mono-tech mb-2 text-[10px] text-slate-500 uppercase">
                    Учтённые помещения / узлы:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {fac.units.map((u) => (
                      <span
                        key={u}
                        className="rounded border border-slate-700 bg-black/50 px-2 py-0.5 font-mono-tech text-[10px] text-slate-300"
                      >
                        {u}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 04: КЛАССИФИКАЦИЯ ЗАРАЖЁННЫХ */}
      {activeSection === 'infected' && (
        <div className="space-y-4">
          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-2.5 flex items-center gap-2 text-xs font-semibold text-amber-300 uppercase">
              <Biohazard className="h-4 w-4" />
              <span>04 // ЗАФИКСИРОВАННЫЕ ПРИЗНАКИ ПОРАЖЕНИЯ (СВОДКА НАБЛЮДЕНИЙ)</span>
            </div>
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              {DIAGNOSTIC_SIGNS.map((sign, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 rounded border border-slate-800 bg-black/40 p-3 text-slate-300"
                >
                  <span className="font-mono-tech text-emerald-400">[{i + 1}]</span>
                  <span>{sign}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Responsive Table (Desktop) */}
          <div className="hidden overflow-x-auto rounded border border-slate-800 bg-[#0a0f14] md:block">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-black/50 font-mono-tech text-[10px] text-slate-400 uppercase">
                  <th className="px-4 py-3">Класс</th>
                  <th className="px-4 py-3">Признаки и клиника</th>
                  <th className="px-4 py-3">Условия содержания</th>
                  <th className="px-4 py-3">Требуемый допуск</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {DUMP_INFECTED_CLASSES.map((cls) => {
                  const style = TIER_COLOR_MAP[cls.color];
                  return (
                    <tr key={cls.roman} className="align-top hover:bg-white/[0.02]">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono-tech text-[11px] font-bold uppercase ${style.badge}`}
                        >
                          <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                          <span>
                            {cls.roman} «{cls.name}»
                          </span>
                        </span>
                        <div className="mt-1 font-mono-tech text-[9px] text-slate-500">
                          МЕТКА: {style.label}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 leading-relaxed text-slate-300">
                        <div>{cls.symptoms}</div>
                        <div className="mt-1 font-mono-tech text-[10px] text-slate-500">
                          {cls.notes}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 leading-relaxed text-slate-300">
                        {cls.containment}
                      </td>
                      <td className="px-4 py-3.5 font-mono-tech whitespace-nowrap text-amber-200">
                        {cls.clearance}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {DUMP_INFECTED_CLASSES.map((cls) => {
              const style = TIER_COLOR_MAP[cls.color];
              return (
                <div
                  key={cls.roman}
                  className={`rounded border bg-[#0a0f14] p-4 text-xs ${style.border}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono-tech text-[11px] font-bold uppercase ${style.badge}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                      <span>
                        {cls.roman} «{cls.name}»
                      </span>
                    </span>
                    <span className="font-mono-tech text-[10px] text-amber-200">
                      {cls.clearance}
                    </span>
                  </div>
                  <div className="mt-3 space-y-2 leading-relaxed text-slate-300">
                    <div>
                      <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Признаки:{' '}
                      </span>
                      {cls.symptoms}
                    </div>
                    <div>
                      <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Содержание:{' '}
                      </span>
                      {cls.containment}
                    </div>
                    <div className="font-mono-tech text-[10px] text-slate-500">{cls.notes}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 05: СЫВОРОТКИ И ПРЕПАРАТЫ */}
      {activeSection === 'serums' && (
        <div className="space-y-5">
          {/* Responsive Summary Table */}
          <div className="overflow-x-auto rounded border border-slate-800 bg-[#0a0f14]">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-black/50 font-mono-tech text-[10px] text-slate-400 uppercase">
                  <th className="px-4 py-3">Препарат / Серия</th>
                  <th className="px-4 py-3">Назначение</th>
                  <th className="px-4 py-3">Состав / Режим</th>
                  <th className="px-4 py-3">Побочные эффекты / Ограничения</th>
                  <th className="px-4 py-3 text-right">Оцифровка</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {SERUMS_DATA.map((s) => (
                  <tr key={s.id} className="align-top hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono-tech font-bold whitespace-nowrap text-emerald-300">
                      {s.name}
                    </td>
                    <td className="px-4 py-3 text-slate-200">{s.purpose}</td>
                    <td className="px-4 py-3 text-slate-300">
                      <div>{s.compositionOrMethod}</div>
                      <div className="mt-0.5 font-mono-tech text-[10px] text-slate-500">
                        {s.regimen}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-amber-100/90">{s.sideEffects}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setZoomedScanSerum(s)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-amber-500/45 bg-amber-500/10 px-2.5 py-1 font-mono-tech text-[10px] font-semibold text-amber-200 uppercase transition-colors hover:bg-amber-500/20"
                      >
                        <FileText className="h-3 w-3" />
                        <span>Скан формулы</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Detailed Serum Cards + Scanned Paper Formula Document */}
          <div className="space-y-4">
            {SERUMS_DATA.map((serum) => {
              const isOpen = expandedSerum === serum.id;
              return (
                <div
                  key={serum.id}
                  className="grid gap-5 rounded border border-slate-800 bg-[#0a0f14] p-5 lg:grid-cols-[1.05fr_1fr] lg:items-start"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono-tech text-sm font-bold text-emerald-300">
                        <FlaskConical className="h-4 w-4" />
                        <span>{serum.name}</span>
                      </div>
                      <span className="rounded border border-slate-700 bg-black/50 px-2 py-0.5 font-mono-tech text-[9px] text-amber-300 uppercase">
                        {serum.statusTag}
                      </span>
                    </div>

                    <div className="mt-1.5 text-xs font-medium text-white">{serum.purpose}</div>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                      {serum.detailedCard.overview}
                    </p>

                    <button
                      onClick={() => setExpandedSerum(isOpen ? '' : serum.id)}
                      className="mt-3 inline-flex cursor-pointer items-center gap-1.5 font-mono-tech text-[11px] text-emerald-400 hover:text-emerald-300"
                    >
                      {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      <span>{isOpen ? 'Свернуть выписку' : 'Развернуть архивную выписку'}</span>
                    </button>

                    {isOpen && (
                      <div className="mt-3 space-y-2 border-t border-slate-800 pt-3 text-xs leading-relaxed">
                        <div>
                          <span className="font-mono-tech text-[10px] text-slate-400 uppercase">
                            Применение:{' '}
                          </span>
                          <span className="text-slate-300">{serum.detailedCard.usageContext}</span>
                        </div>
                        <div className="rounded border border-amber-500/25 bg-amber-500/5 p-2.5 text-amber-100/90">
                          <span className="font-mono-tech block text-[10px] text-amber-300 uppercase">
                            Архивная пометка:
                          </span>
                          <span>{serum.detailedCard.archivalNote}</span>
                        </div>
                        {(serum.id === 'omega-c' || serum.id === 'p-1332' || serum.id === 'gamma-3') && (
                          <button
                            onClick={() => onOpenPerson('person-1332')}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 font-mono-tech text-[10px] text-red-200 hover:bg-red-500/20"
                          >
                            <span>К объекту 1332</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Оцифрованный бумажный документ формулы */}
                  <SerumScannedDocument
                    serum={serum}
                    variant="preview"
                    onOpenZoom={() => setZoomedScanSerum(serum)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 06: РЕЕСТР ЭКСПЕРИМЕНТОВ */}
      {activeSection === 'experiments' && (
        <div className="space-y-5">
          {/* Связь: Учёный — Пациент (5 программ дампа) */}
          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-3 flex items-center gap-2 text-xs font-semibold text-amber-300 uppercase">
              <Network className="h-4 w-4" />
              <span>СВЯЗЬ: УЧЁНЫЙ — ПАЦИЕНТ (РЕКОНСТРУКЦИЯ 5 ПРОГРАММ)</span>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {EXPERIMENT_CROSSLINKS.map((link) => (
                <div
                  key={link.id}
                  className="flex flex-col justify-between rounded border border-slate-800 bg-black/40 p-4 text-xs"
                >
                  <div>
                    <div className="font-mono-tech text-[10px] font-semibold text-emerald-400 uppercase">
                      {link.experimentCodes}
                    </div>
                    <h4 className="font-display mt-1 text-base font-bold text-white uppercase">
                      {link.programTitle}
                    </h4>
                    <p className="mt-2 leading-relaxed text-slate-300">{link.methodSummary}</p>
                    <p className="mt-1.5 leading-relaxed text-amber-100/85">
                      <span className="font-mono-tech text-[10px] text-amber-300 uppercase">
                        Итог:{' '}
                      </span>
                      {link.outcome}
                    </p>
                  </div>

                  <div className="mt-3 space-y-2 border-t border-slate-800 pt-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Кураторы:
                      </span>
                      {link.curators.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => onOpenPerson(c.id)}
                          className="cursor-pointer rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-emerald-300 hover:bg-emerald-500/20"
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Подопытные:
                      </span>
                      {link.subjects.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => onOpenPerson(s.id)}
                          className="cursor-pointer rounded border border-red-500/35 bg-red-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-red-200 hover:bg-red-500/20"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded border border-slate-800 bg-[#0a0f14] p-3">
            {EXPERIMENT_GROUPS.map((grp) => (
              <button
                key={grp.id}
                onClick={() => setExpGroup(grp.id)}
                className={`cursor-pointer rounded px-2.5 py-1.5 font-mono-tech text-[10px] uppercase transition-colors ${
                  expGroup === grp.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-black/40 text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>

          {sealedNoticeOpen && (
            <div className="rounded border border-red-500/50 bg-red-950/30 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-tech flex items-center gap-2 font-bold text-red-300 uppercase">
                  <Lock className="h-4 w-4" />
                  <span>ОШИБКА АРХИВА // ДОСТУП ЗАКРЫТ — ФАЙЛ П-0901 ИЗЪЯТ</span>
                </div>
                <button
                  onClick={() => setSealedNoticeOpen(false)}
                  className="cursor-pointer font-mono-tech text-[10px] text-slate-400 hover:text-white"
                >
                  [ЗАКРЫТЬ]
                </button>
              </div>
              <p className="mt-2 leading-relaxed text-red-100/90">
                Запрошенный документ «П-0901: Дети» удалён из индексного тома до запуска «Протокола
                Тишина». Единственная уцелевшая отсылка к данной серии содержится в материалах о
                «красной строке» доктора В. А. Соколовой (дело Объекта 1332).
              </p>
              <button
                onClick={() => onOpenPerson('person-1332')}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-500/50 bg-red-500/20 px-3 py-1.5 font-mono-tech text-[11px] font-semibold text-red-200 hover:bg-red-500/30"
              >
                <span>К объекту 1332</span>
              </button>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {filteredExperiments.map((exp) => {
              const expPhoto = exp.image ?? EXPERIMENT_PHOTO_MAP[exp.code];
              return (
              <div
                key={exp.code}
                className={`flex flex-col justify-between rounded border bg-[#0a0f14] p-4 ${
                  exp.isSealedFile ? 'border-red-500/45 bg-red-950/10' : 'border-slate-800'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-xs font-bold text-emerald-400">
                      {exp.code} · {exp.groupLabel}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase ${
                        exp.isSealedFile
                          ? 'border-red-500/60 bg-red-500/20 text-red-200'
                          : 'border-slate-700 bg-black/50 text-slate-300'
                      }`}
                    >
                      {exp.status}
                    </span>
                  </div>

                  <h3 className="font-display mt-1.5 text-lg font-bold text-white uppercase">
                    {exp.title}
                  </h3>

                  {expPhoto && (
                    <figure className="mt-3 overflow-hidden rounded border border-slate-800 bg-black/60">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedExpPhoto({
                            src: resolveMedia(expPhoto.src),
                            caption: expPhoto.caption,
                            code: exp.code,
                          })
                        }
                        className="group relative block w-full cursor-zoom-in overflow-hidden"
                      >
                        <img
                          src={resolveMedia(expPhoto.src)}
                          alt={expPhoto.caption}
                          loading="lazy"
                          className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />
                        <div className="absolute top-2 left-2 flex items-center gap-1 rounded border border-emerald-500/40 bg-black/75 px-2 py-0.5 font-mono-tech text-[9px] font-semibold text-emerald-300 uppercase">
                          <Camera className="h-3 w-3" />
                          <span>ФОТО // {exp.code}</span>
                        </div>
                        <div className="absolute right-2 bottom-2 flex items-center gap-1 rounded border border-slate-700 bg-black/75 px-2 py-0.5 font-mono-tech text-[9px] text-slate-200">
                          <ZoomIn className="h-3 w-3 text-emerald-400" />
                          <span>Увеличить</span>
                        </div>
                      </button>
                      <figcaption className="border-t border-slate-800/90 px-3 py-1.5 font-mono-tech text-[10px] text-slate-400">
                        {expPhoto.caption}
                      </figcaption>
                    </figure>
                  )}

                  <div className="mt-3 space-y-1.5 text-xs leading-relaxed">
                    <div>
                      <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Цель:{' '}
                      </span>
                      <span className="text-slate-200">{exp.goal}</span>
                    </div>
                    <div>
                      <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Методика:{' '}
                      </span>
                      <span className="text-slate-300">{exp.method}</span>
                    </div>
                    <div>
                      <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Субъекты:{' '}
                      </span>
                      <span className="text-slate-300">{exp.subjects}</span>
                    </div>
                    <div>
                      <span className="font-mono-tech text-[10px] text-slate-500 uppercase">
                        Результат:{' '}
                      </span>
                      <span className="text-amber-100/90">{exp.result}</span>
                    </div>
                  </div>
                </div>

                {(exp.isSealedFile ||
                  exp.is1332Linked ||
                  (exp.linkedSubjects && exp.linkedSubjects.length > 0)) && (
                  <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                    {exp.isSealedFile && (
                      <button
                        onClick={() => setSealedNoticeOpen(true)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-500/60 bg-red-500/15 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-red-200 uppercase hover:bg-red-500/25"
                      >
                        <FileWarning className="h-3.5 w-3.5" />
                        <span>ДОСТУП ЗАКРЫТ / ФАЙЛ ИЗЪЯТ</span>
                      </button>
                    )}
                    {exp.linkedSubjects?.map((sub) => (
                      <button
                        key={sub.id}
                        onClick={() => onOpenPerson(sub.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-mono-tech text-[10px] text-emerald-300 hover:bg-emerald-500/20"
                      >
                        <span>{sub.label}</span>
                      </button>
                    ))}
                    {exp.is1332Linked && (
                      <button
                        onClick={() => onOpenPerson('person-1332')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-black/50 px-2.5 py-1 font-mono-tech text-[10px] text-slate-300 hover:border-red-500/40 hover:text-red-200"
                      >
                        <span>К объекту 1332</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 07: ПРОТОКОЛЫ БЕЗОПАСНОСТИ */}
      {activeSection === 'protocols' && (
        <div className="space-y-4">
          {SECURITY_PROTOCOLS.map((prot) => (
            <div
              key={prot.code}
              className="rounded border border-slate-800 bg-[#0a0f14] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech flex items-center gap-2 text-xs font-bold text-red-400 uppercase">
                  <ShieldAlert className="h-4 w-4" />
                  <span>{prot.code}</span>
                </span>
                <span className="rounded border border-slate-700 bg-black/50 px-2 py-0.5 font-mono-tech text-[10px] text-slate-300 uppercase">
                  Инициатор: {prot.initiator}
                </span>
              </div>
              <h3 className="font-display mt-2 text-lg font-bold text-white uppercase">
                {prot.title}
              </h3>

              {/* Визуальная блок-схема срабатывания */}
              <div className="mt-3 flex flex-col gap-2 text-xs leading-relaxed md:flex-row md:items-stretch">
                <div className="flex-1 rounded border border-amber-500/35 bg-amber-950/15 p-3">
                  <div className="font-mono-tech text-[10px] font-bold text-amber-300 uppercase">
                    01 // ТРИГГЕР (ОСНОВАНИЕ)
                  </div>
                  <p className="mt-1 text-slate-200">{prot.trigger}</p>
                </div>

                <div className="flex items-center justify-center text-slate-500">
                  <ArrowRight className="h-4 w-4 rotate-90 md:rotate-0" />
                </div>

                <div className="flex-1 rounded border border-emerald-500/35 bg-emerald-950/15 p-3">
                  <div className="font-mono-tech text-[10px] font-bold text-emerald-400 uppercase">
                    02 // ПРЕДПИСАННЫЕ ДЕЙСТВИЯ
                  </div>
                  <p className="mt-1 text-slate-200">{prot.actions}</p>
                </div>

                <div className="flex items-center justify-center text-slate-500">
                  <ArrowRight className="h-4 w-4 rotate-90 md:rotate-0" />
                </div>

                <div className="flex-1 rounded border border-red-500/35 bg-red-950/15 p-3">
                  <div className="font-mono-tech text-[10px] font-bold text-red-300 uppercase">
                    03 // ИТОГ / ПРИМЕЧАНИЕ
                  </div>
                  <p className="mt-1 text-slate-300">{prot.note}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 08: СВЯЗАННЫЕ ОРГАНИЗАЦИИ */}
      {activeSection === 'organizations' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {RELATED_ORGANIZATIONS.map((org) => (
            <div
              key={org.name}
              className="rounded border border-slate-800 bg-[#0a0f14] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase">
                  <Network className="h-4 w-4" />
                  <span>{org.name}</span>
                </span>
                <span className="rounded border border-slate-700 bg-black/50 px-2 py-0.5 font-mono-tech text-[9px] text-slate-300 uppercase">
                  {org.relation}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-white">{org.role}</div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{org.description}</p>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 09: ИНЦИДЕНТ НА ОЛЕНЬЕМ ОСТРОВЕ */}
      {activeSection === 'incident' && (
        <div className="space-y-4">
          <div className="rounded border border-slate-800 bg-[#0a0f14] p-5">
            <div className="font-mono-tech mb-4 flex items-center gap-2 text-xs font-semibold text-red-400 uppercase">
              <History className="h-4 w-4" />
              <span>09 // ВОССТАНОВЛЕННАЯ ХРОНОЛОГИЯ ИНЦИДЕНТА (9 ЭТАПОВ)</span>
            </div>

            <div className="space-y-3">
              {INCIDENT_TIMELINE.map((item) => {
                const stepPhoto = INCIDENT_STEP_PHOTO[item.step];
                return (
                <div
                  key={item.step}
                  className="flex flex-col gap-3 rounded border border-slate-800 bg-black/40 p-4 sm:flex-row sm:items-start sm:gap-4"
                >
                  <div className="flex shrink-0 items-center gap-2 sm:w-44 sm:flex-col sm:items-start sm:gap-1">
                    <span className="rounded border border-red-500/40 bg-red-500/15 px-2 py-0.5 font-mono-tech text-xs font-bold text-red-300">
                      ШАГ {item.step}
                    </span>
                    <span className="font-mono-tech text-[9px] text-slate-500 uppercase">
                      {item.marker}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-display text-base font-bold text-white uppercase">
                      {item.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{item.detail}</p>
                  </div>
                  {stepPhoto && (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedExpPhoto({
                          src: resolveMedia(stepPhoto.src),
                          caption: stepPhoto.caption,
                          code: `ШАГ ${item.step}`,
                        })
                      }
                      className="group relative h-24 w-full shrink-0 cursor-zoom-in overflow-hidden rounded border border-slate-700 bg-black sm:w-40"
                    >
                      <img
                        src={resolveMedia(stepPhoto.src)}
                        alt={stepPhoto.caption}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                      <span className="absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 font-mono-tech text-[9px] text-emerald-300">
                        <ZoomIn className="h-2.5 w-2.5" />
                        <span>Улика</span>
                      </span>
                    </button>
                  )}
                </div>
                );
              })}
            </div>
          </div>

          <div className="rounded border border-amber-500/40 bg-amber-950/20 p-4 text-xs leading-relaxed text-amber-100/90">
            <div className="font-mono-tech mb-1 flex items-center gap-2 font-semibold text-amber-300 uppercase">
              <Layers className="h-4 w-4" />
              <span>АРХИВНОЕ ЗАКЛЮЧЕНИЕ ПО ДАМПУ</span>
            </div>
            <p>
              Причина инцидента в сохранившихся фрагментах не указана. Версии о судьбе Объекта 1332,
              исчезнувшей рабочей папки и последующих действиях структуры STAG не подтверждены.
            </p>
            <div className="mt-3">
              <button
                onClick={() => onOpenPerson('person-1332')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-500/45 bg-red-500/15 px-3 py-1.5 font-mono-tech text-[11px] font-semibold text-red-200 hover:bg-red-500/25"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>К объекту 1332</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно: Увеличенный оцифрованный бланк сыворотки */}
      {zoomedScanSerum && (
        <div
          onClick={() => setZoomedScanSerum(null)}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl space-y-2.5"
          >
            <SerumScannedDocument serum={zoomedScanSerum} variant="full" />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setZoomedScanSerum(null)}
                className="cursor-pointer rounded border border-slate-700 bg-[#0a0f14] px-3.5 py-1.5 font-mono-tech text-xs text-slate-200 hover:border-emerald-500"
              >
                Закрыть скан
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно: Фото эксперимента крупно */}
      {zoomedExpPhoto && (
        <div
          onClick={() => setZoomedExpPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl overflow-hidden rounded-lg border border-emerald-500/45 bg-[#070b10] shadow-2xl"
          >
            <img
              src={zoomedExpPhoto.src}
              alt={zoomedExpPhoto.caption}
              className="max-h-[80vh] w-full object-contain"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-4 py-2.5 font-mono-tech text-xs text-slate-300">
              <span>
                <strong className="mr-2 text-emerald-400">[{zoomedExpPhoto.code}]</strong>
                {zoomedExpPhoto.caption}
              </span>
              <button
                type="button"
                onClick={() => setZoomedExpPhoto(null)}
                className="cursor-pointer rounded border border-slate-700 bg-black/50 px-2.5 py-1 text-[11px] text-slate-200 hover:border-emerald-500"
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
