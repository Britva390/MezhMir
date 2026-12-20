import { useCallback, useEffect, useState } from 'react';
import {
  Radio,
  RefreshCw,
  Send,
  Trash2,
  AlertTriangle,
  Info,
  Siren,
  Volume2,
  Lock,
  Compass,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { shouldHideSpoilers } from '../../config/visibilityRules';
import { tapeSynth } from '../../utils/tapeSynth';
import { InvictusArea42Evidence } from './InvictusArea42Evidence';
import {
  adminCreateRadioPost,
  adminDeleteRadioPost,
  fetchRadioFeed,
  RadioFeedItem,
} from '../../services/playerAuthService';

export function RadioFeedModule() {
  const { profile, effectiveIsAdmin, siteSettings, loreBundle } = usePlayerAuth();
  const quantumRadioIntercepts = loreBundle.quantumRadio;
  const [items, setItems] = useState<RadioFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeArchiveId, setActiveArchiveId] = useState<string | null>(null);
  const [showInvictusRecon, setShowInvictusRecon] = useState(false);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ src: string; caption: string } | null>(null);
  const hideSpoilers = shouldHideSpoilers(effectiveIsAdmin, siteSettings.hiddenTabs);

  // Admin composer
  const [frequency, setFrequency] = useState('142.850 МГц');
  const [sender, setSender] = useState('S.T.A.G. Штаб');
  const [level, setLevel] = useState<'info' | 'warning' | 'alert'>('warning');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    const res = await fetchRadioFeed();
    setItems(res.items);
    setErrorMsg(res.error ?? '');
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    setErrorMsg('');
    const res = await adminCreateRadioPost({
      frequency,
      sender,
      title,
      body,
      level,
      createdBy: profile?.username ?? 'Админ',
    });
    setSubmitting(false);
    if (res.error) {
      setErrorMsg(
        `Ошибка публикации (проверьте supabase/migration_v5_rp_suite.sql): ${res.error}`
      );
      return;
    }
    setTitle('');
    setBody('');
    void loadFeed();
  };

  const handleDelete = async (id: string) => {
    const res = await adminDeleteRadioPost(id);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-cyan-500/40 bg-[#0a1016] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded border border-cyan-500/40 bg-cyan-500/15 text-cyan-300">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] text-cyan-400 uppercase">
              РАДИОМОНИТОРИНГ // ОЛЕНИЙ ОСТРОВ
            </div>
            <h2 className="font-display text-xl font-bold text-white uppercase sm:text-2xl">
              Радиоэфир и оперативные сводки
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadFeed()}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-black/50 px-3 py-1.5 font-mono-tech text-xs text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Сканировать эфир</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded border border-amber-500/45 bg-amber-950/20 px-4 py-3 font-mono-tech text-xs text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* Admin Publisher */}
      {effectiveIsAdmin && (
        <form
          onSubmit={handlePublish}
          className="space-y-3 rounded-md border border-amber-500/40 bg-[#0c1117] p-4"
        >
          <div className="font-mono-tech text-xs font-bold text-amber-300 uppercase">
            Передача сообщения в общий радиоэфир (Админ)
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              placeholder="Частота (напр. 142.850 МГц)"
              className="font-mono-tech rounded border border-slate-700 bg-black/65 px-3 py-2 text-xs text-cyan-200 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              placeholder="Позывной / Отправитель"
              className="font-mono-tech rounded border border-slate-700 bg-black/65 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
            <select
              value={level}
              onChange={(e) =>
                setLevel(e.target.value as 'info' | 'warning' | 'alert')
              }
              className="font-mono-tech rounded border border-slate-700 bg-black/65 px-3 py-2 text-xs text-amber-200 focus:border-cyan-400 focus:outline-none"
            >
              <option value="info">Инфо / Перехват</option>
              <option value="warning">Предупреждение</option>
              <option value="alert">ТРЕВОГА / СОС</option>
            </select>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Заголовок сводки (напр. Замечен патруль S.T.A.G. у Северного склона)"
            className="font-mono-tech w-full rounded border border-slate-700 bg-black/65 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
          />

          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder="Текст радиосообщения или перехвата..."
            className="font-mono-tech w-full rounded border border-slate-700 bg-black/65 px-3 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={submitting || !title.trim() || !body.trim()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-cyan-600 px-4 py-2 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-cyan-500 disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Выйти в эфир</span>
          </button>
        </form>
      )}

      {/* Feed List */}
      {loading && items.length === 0 ? (
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-8 text-center font-mono-tech text-xs text-slate-400">
          Сканирование частот Оленьего острова...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-8 text-center font-mono-tech text-xs text-slate-500">
          В эфире пока тишина. Администрация может публиковать здесь оперативные RP-сводки и
          перехваты.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((post) => {
            const borderCls =
              post.level === 'alert'
                ? 'border-red-500/60 bg-red-950/20'
                : post.level === 'warning'
                  ? 'border-amber-500/50 bg-amber-950/15'
                  : 'border-cyan-500/35 bg-[#0a0f14]';
            const LevelIcon =
              post.level === 'alert'
                ? Siren
                : post.level === 'warning'
                  ? AlertTriangle
                  : Info;
            return (
              <div key={post.id} className={`rounded-md border p-4 ${borderCls}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                  <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
                    <LevelIcon
                      className={`h-4 w-4 ${
                        post.level === 'alert'
                          ? 'text-red-400'
                          : post.level === 'warning'
                            ? 'text-amber-300'
                            : 'text-cyan-400'
                      }`}
                    />
                    <span className="rounded border border-cyan-500/40 bg-black/50 px-2 py-0.5 font-bold text-cyan-300">
                      {post.frequency}
                    </span>
                    <span className="font-bold text-white">{post.sender}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-[10px] text-slate-400">
                      {new Date(post.createdAt).toLocaleString('ru-RU')}
                    </span>
                    {effectiveIsAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(post.id)}
                        title="Удалить сообщение"
                        className="cursor-pointer rounded border border-slate-700 p-1 text-slate-400 hover:border-red-500/60 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="font-display mt-2.5 text-lg font-bold text-white uppercase">
                  {post.title}
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-200 sm:text-sm">
                  {post.body}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Archived S.T.A.G. Deer Isle Quantum Radio Intercepts */}
      <div className="space-y-3 rounded-md border border-cyan-500/35 bg-[#070c12] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] text-cyan-400 uppercase">
              ЧЁРНЫЕ ЯЩИКИ И АРХИВ ЧАСТОТ // DEER ISLE
            </div>
            <h3 className="font-display text-lg font-bold text-white uppercase">
              Перехваченные радиосигналы комплекса S.T.A.G.
            </h3>
          </div>
          <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-0.5 font-mono-tech text-[10px] text-cyan-200 uppercase">
            {hideSpoilers ? 'ЗАШИФРОВАНО' : `${quantumRadioIntercepts.length} ПЕРЕХВАТ.`}
          </span>
        </div>

        {hideSpoilers ? (
          <div className="flex items-center gap-2 rounded border border-amber-500/40 bg-amber-950/20 px-4 py-3 font-mono-tech text-xs text-amber-200">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Архивные частоты по инцидентам Склепа, KMUC и борта STAG-755 скрыты режимом
              ограничения спойлеров.
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {quantumRadioIntercepts.map((rec) => {
              const isOpen = activeArchiveId === rec.id;
              const borderCls =
                rec.level === 'alert'
                  ? 'border-red-500/50 bg-red-950/15'
                  : rec.level === 'warning'
                    ? 'border-amber-500/45 bg-amber-950/10'
                    : 'border-cyan-500/35 bg-black/40';
              const IconComp =
                rec.level === 'alert'
                  ? Siren
                  : rec.level === 'warning'
                    ? AlertTriangle
                    : Info;

              return (
                <div key={rec.id} className={`rounded border p-3.5 transition-colors ${borderCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
                      <IconComp
                        className={`h-4 w-4 ${
                          rec.level === 'alert'
                            ? 'text-red-400'
                            : rec.level === 'warning'
                              ? 'text-amber-300'
                              : 'text-cyan-400'
                        }`}
                      />
                      <span className="rounded border border-cyan-500/40 bg-black/60 px-2 py-0.5 font-bold text-cyan-300">
                        {rec.frequency}
                      </span>
                      <span className="font-bold text-white">{rec.sender}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[10px] text-slate-400">
                        {rec.timestampLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isOpen) {
                            if (rec.level === 'alert') tapeSynth.playAlertBeep();
                            else tapeSynth.playTabSwitch();
                          } else {
                            tapeSynth.playClick(480);
                          }
                          setActiveArchiveId(isOpen ? null : rec.id);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-cyan-500/45 bg-cyan-500/15 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-cyan-200 uppercase hover:bg-cyan-500/25"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>{isOpen ? 'Скрыть расшифровку' : 'Принять сигнал'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="font-display mt-2 text-base font-bold text-white uppercase">
                    {rec.title}
                  </div>

                  {isOpen && (
                    <div className="mt-2.5 rounded border border-slate-800 bg-black/60 p-3 font-mono-tech text-xs leading-relaxed text-cyan-100/95">
                      {rec.transcript}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Оперативная заметка разведки: Инцидент на USS Invictus и Сектор 42 */}
      <div className="space-y-3 rounded-md border border-amber-500/40 bg-[#0a0f14] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <div className="font-mono-tech flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-400 uppercase">
              <Compass className="h-3.5 w-3.5" />
              <span>ОТЧЁТ РАЗВЕДКИ // ПАЛУБА USS INVICTUS → МАЯК</span>
            </div>
            <h3 className="font-display mt-1 text-lg font-bold text-white uppercase">
              Зашифрованный след неизвестного агента (Сектор 42)
            </h3>
          </div>
          <span className="rounded border border-amber-500/45 bg-amber-500/15 px-2.5 py-0.5 font-mono-tech text-[10px] font-bold text-amber-200 uppercase">
            {hideSpoilers ? 'ЗАШИФРОВАНО' : 'УЛИКИ // ПОЛЕВОЙ ПОИСК'}
          </span>
        </div>

        {hideSpoilers ? (
          <div className="flex items-center gap-2 rounded border border-amber-500/40 bg-amber-950/20 px-4 py-3 font-mono-tech text-xs text-amber-200">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Сводка разведки по борту USS Invictus и Сектору 42 скрыта режимом ограничения
              спойлеров.
            </span>
          </div>
        ) : (
          <>
            <div className="space-y-2 rounded border border-slate-800 bg-black/45 p-3.5 text-xs leading-relaxed text-slate-300">
              <p>
                <strong className="text-amber-300">Оперативная заметка:</strong> На палубе
                авианосца <strong>USS Invictus</strong> неизвестный сталкер или бывший агент
                оставил прибитую колышком бумагу с выжженной меткой <strong>X</strong> и
                английской фразой про <em>«7,5 миллионов лет, потраченных на вычисление следующей
                цели»</em>. По заключению аналитиков, эта отсылка указывает на подземную
                аномалию в <strong>Секторе 42 (Area 42)</strong>.
              </p>
              <p className="text-slate-400">
                Одновременно с этим наблюдатель на маяке зафиксировал в снегу на поляне живую
                изгородь в форме гигантской латинской литеры. Оба снимка подшиты к делу —
                объедините подсказки в единый составной ключ для расшифровки протокола.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                tapeSynth.playTabSwitch();
                setShowInvictusRecon((v) => !v);
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded border border-cyan-500/45 bg-cyan-500/15 px-3 py-2 font-mono-tech text-xs font-bold text-cyan-200 uppercase hover:bg-cyan-500/25"
            >
              {showInvictusRecon ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
              <span>
                {showInvictusRecon
                  ? 'Скрыть снимки и терминал расшифровки'
                  : 'Открыть снимки улик и ввести шифр Сектора 42'}
              </span>
            </button>

            {showInvictusRecon && (
              <InvictusArea42Evidence compact onZoomImage={setZoomedPhoto} />
            )}
          </>
        )}
      </div>

      {zoomedPhoto && (
        <div
          onClick={() => setZoomedPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl overflow-hidden rounded-lg border border-cyan-500/50 bg-[#070b10] shadow-2xl"
          >
            <img
              src={zoomedPhoto.src}
              alt={zoomedPhoto.caption}
              className="max-h-[80vh] w-full object-contain"
            />
            <div className="flex items-center justify-between gap-3 border-t border-slate-800 px-4 py-2.5 font-mono-tech text-xs text-slate-300">
              <span>{zoomedPhoto.caption}</span>
              <button
                type="button"
                onClick={() => setZoomedPhoto(null)}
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
