import { useState } from 'react';
import {
  Biohazard,
  ShieldAlert,
  Atom,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Crosshair,
  Users,
} from 'lucide-react';

interface ClassificationModuleProps {
  onOpenPerson: (personId: string) => void;
}

interface InfectedClass {
  code: string;
  tier: string;
  title: string;
  dangerLevel: 'НИЗКИЙ' | 'ВЫСОКИЙ' | 'КРИТИЧЕСКИЙ' | 'ЭКСТРЕМАЛЬНЫЙ' | 'ОМЕГА';
  badgeCls: string;
  agentOrVaccine: string;
  symptoms: string[];
  containmentProtocol: string;
  linkedSubjects: { id: string; label: string }[];
}

const INFECTED_CLASSES: InfectedClass[] = [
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
      { id: 'staff-u03', label: 'У-03 Др. Захаров' },
      { id: 'guard-o03', label: 'О-03 Фельдшер Смирнова' },
      { id: 'guard-o09', label: 'О-09 Кинолог Лапин' },
    ],
  },
  {
    code: 'BIO-Z2',
    tier: 'КЛАСС III // УСИЛЕННЫЙ',
    title: 'Гипертрофированный агрессивный мутант',
    dangerLevel: 'ЭКСТРЕМАЛЬНЫЙ',
    badgeCls: 'border-red-500/50 bg-red-950/60 text-red-300',
    agentOrVaccine: 'Сыворотка «Нейро-Х» + комплекс «Гема-4»',
    symptoms: [
      'Отключение болевых рецепторов и неконтролируемая гипертрофия мышц.',
      'Физическая сила, достаточная для разрушения армированного стекла.',
      'Реакция на запах крови и низкочастотную вибрацию.',
    ],
    containmentProtocol:
      'Подавление силами Группы специального назначения S.T.A.G. (форма ERGL). Одиночный контакт смертельно опасен.',
    linkedSubjects: [{ id: 'person-0945', label: 'Камера И-06 (П-0945)' }],
  },
  {
    code: 'BIO-P',
    tier: 'КЛАСС IV // ПАТТЕРН',
    title: 'Когнитивный депривационный носитель',
    dangerLevel: 'КРИТИЧЕСКИЙ',
    badgeCls: 'border-orange-500/50 bg-orange-950/50 text-orange-300',
    agentOrVaccine: 'Препарат «Паттерн-М» + длительная сенсорная депривация',
    symptoms: [
      'Длительное кататоническое стояние лицом к стене в полной темноте.',
      'Эхолалия (механическое повторение чужих фраз) и внезапные судороги.',
      'Мгновенный бросок к решётке при появлении прямого луча света.',
    ],
    containmentProtocol:
      'Двойной периметр изоляции, запрет аудиоконтакта и прямой засветки без прикрытия.',
    linkedSubjects: [{ id: 'person-1004', label: 'Камера И-09 (П-1004)' }],
  },
  {
    code: 'BIO-Ω',
    tier: 'КЛАСС V // ОМЕГА',
    title: 'Особые аномалии и нейро-психологические объекты',
    dangerLevel: 'ОМЕГА',
    badgeCls: 'border-purple-500/50 bg-purple-950/50 text-purple-300',
    agentOrVaccine: 'Секретный протокол «Паттерн-0» и седация «Омега-С»',
    symptoms: [
      'Тяжёлая диссоциация личности (отделение имени от номера объекта).',
      'Необъяснимые акустические и летальные инциденты при нарушении изоляции.',
      'Материалы дел переведены в категорию высшей секретности.',
    ],
    containmentProtocol:
      'Доступ исключительно с санкции руководства S.T.A.G. INDUSTRIES. Полевое вмешательство запрещено.',
    linkedSubjects: [
      { id: 'person-1332', label: 'Объект 1332 (Д-р Соколова)' },
      { id: 'person-1338', label: 'Объект 1338 (Саша)' },
    ],
  },
];

export function ClassificationModule({ onOpenPerson }: ClassificationModuleProps) {
  const [subTab, setSubTab] = useState<'infected' | 'stag'>('infected');
  const [dangerFilter, setDangerFilter] = useState<string>('ALL');

  const filteredClasses =
    dangerFilter === 'ALL'
      ? INFECTED_CLASSES
      : INFECTED_CLASSES.filter((c) => c.dangerLevel === dangerFilter);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-md border border-red-500/35 bg-gradient-to-r from-[#0d1115] via-[#130b0e] to-[#0a0f14] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-mono-tech flex items-center gap-2 text-[11px] font-semibold tracking-widest text-red-400 uppercase">
              <Biohazard className="h-4 w-4" />
              <span>S.T.A.G. INDUSTRIES // ЕДИНЫЙ СТАНДАРТ БИО-УГРОЗ</span>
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
              className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase transition-colors ${
                subTab === 'infected'
                  ? 'border-red-500/60 bg-red-600 text-white'
                  : 'border-slate-700 bg-black/50 text-slate-300 hover:border-slate-500'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Классификация заражённых</span>
            </button>
            <button
              onClick={() => setSubTab('stag')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase transition-colors ${
                subTab === 'stag'
                  ? 'border-emerald-500/60 bg-emerald-600 text-white'
                  : 'border-slate-700 bg-black/50 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Корпорация S.T.A.G. и Deerisle</span>
            </button>
          </div>
        </div>
      </div>

      {subTab === 'infected' ? (
        <div className="space-y-4">
          {/* Danger Level Filter */}
          <div className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-[#0a0f14] px-4 py-3">
            <span className="font-mono-tech mr-2 text-[11px] text-slate-400 uppercase">
              Фильтр угрозы:
            </span>
            {['ALL', 'НИЗКИЙ', 'ВЫСОКИЙ', 'КРИТИЧЕСКИЙ', 'ЭКСТРЕМАЛЬНЫЙ', 'ОМЕГА'].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setDangerFilter(lvl)}
                className={`cursor-pointer rounded px-2.5 py-1 font-mono-tech text-[10px] uppercase transition-colors ${
                  dangerFilter === lvl
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-800/70 text-slate-400 hover:text-white'
                }`}
              >
                {lvl === 'ALL' ? 'Все классы (5)' : lvl}
              </button>
            ))}
          </div>

          {/* Classification Cards */}
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredClasses.map((item) => (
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

                {/* Linked Subjects */}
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
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* General Concept */}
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
            {/* 4 Stages of Threat Response */}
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

            {/* 5 Core Activities */}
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

          {/* 4 Divisions */}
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

          {/* Latest Studies from s-t-a-g-industries.jimdosite.com/latest-studies/ */}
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
          </div>
        </div>
      )}
    </div>
  );
}
