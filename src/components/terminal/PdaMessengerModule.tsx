import { useCallback, useEffect, useState } from 'react';
import {
  Radio,
  Send,
  AlertOctagon,
  Lock,
  EyeOff,
  Trash2,
  RefreshCw,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  deletePdaMessage,
  fetchPdaMessages,
  fetchPdaRecipients,
  PdaMessageItem,
  PdaRecipientOption,
  sendPdaMessage,
} from '../../services/tacticalPdaService';

const ADMIN_ALIASES = [
  { id: 'self', label: 'Мой позывной', badge: 'ШТАБ' },
  { id: 'S.T.A.G. Штаб', label: 'S.T.A.G. Штаб', badge: 'КОРПОРАЦИЯ S.T.A.G.' },
  { id: 'Д-р Купер (НИИ)', label: 'Д-р Купер (НИИ)', badge: 'НАУЧНЫЙ ОТДЕЛ' },
  { id: 'Смотритель [LV]', label: 'Смотритель [LV]', badge: 'ЛАГЕРЬ ВЫЖИВШИХ' },
  { id: 'ВОЕННЫЙ КОНТУР [VOEN]', label: 'ВОЕННЫЙ КОНТУР [VOEN]', badge: 'ВОЕННЫЕ' },
];

export function PdaMessengerModule() {
  const { profile, effectiveIsAdmin } = usePlayerAuth();
  const [tab, setTab] = useState<'global' | 'dm'>('global');
  const [messages, setMessages] = useState<PdaMessageItem[]>([]);
  const [recipients, setRecipients] = useState<PdaRecipientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // Composer state
  const [body, setBody] = useState('');
  const [gridSector, setGridSector] = useState('');
  const [isSos, setIsSos] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [recipientId, setRecipientId] = useState('');
  const [adminAlias, setAdminAlias] = useState('self');

  const loadMessages = useCallback(async () => {
    const mRes = await fetchPdaMessages();
    setMessages(mRes.messages);
    if (mRes.error && !mRes.error.includes('does not exist')) {
      setError(mRes.error);
    }
    setLoading(false);
  }, []);

  const loadRecipients = useCallback(async () => {
    const recList = await fetchPdaRecipients();
    setRecipients(recList.filter((r) => r.id !== profile?.id));
  }, [profile?.id]);

  const loadAll = useCallback(async () => {
    await Promise.all([loadMessages(), loadRecipients()]);
  }, [loadMessages, loadRecipients]);

  useEffect(() => {
    void loadAll();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadMessages();
      }
    }, 25000);
    return () => window.clearInterval(timer);
  }, [loadAll, loadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !body.trim()) return;
    if (tab === 'dm' && !recipientId) {
      setError('Выберите получателя для личного сообщения.');
      return;
    }

    setSending(true);
    setError('');

    const rec = recipients.find((r) => r.id === recipientId) ?? null;
    const aliasObj = ADMIN_ALIASES.find((a) => a.id === adminAlias);

    const senderName =
      effectiveIsAdmin && adminAlias !== 'self'
        ? adminAlias
        : profile.username;

    const senderBadge =
      effectiveIsAdmin && adminAlias !== 'self'
        ? aliasObj?.badge ?? 'ШТАБ'
        : effectiveIsAdmin
          ? 'ОПЕРАТОР'
          : '';

    const res = await sendPdaMessage({
      channel: tab,
      senderId: profile.id,
      senderName,
      senderBadge,
      recipientId: tab === 'dm' ? recipientId : null,
      recipientName: tab === 'dm' ? rec?.username ?? 'Выживший' : null,
      isAnonymous: tab === 'dm' ? isAnonymous : false,
      isSos: tab === 'global' ? isSos : false,
      gridSector: gridSector.trim().toUpperCase(),
      body: body.trim(),
    });

    setSending(false);
    if (res.error) {
      setError(
        `Не удалось отправить (примените migration_v19_tactical_pda.sql): ${res.error}`
      );
      return;
    }

    setBody('');
    setIsSos(false);
    void loadAll();
  };

  const handleDelete = async (id: string) => {
    const res = await deletePdaMessage(id);
    if (res.error) {
      setError(res.error);
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const visibleMessages = messages.filter((m) => m.channel === tab);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/35 bg-gradient-to-r from-[#07120e] via-[#091511] to-[#070b0f] p-4">
        <div>
          <div className="font-mono-tech flex items-center gap-2 text-[11px] font-bold tracking-widest text-emerald-400 uppercase">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            <span>КПК-МЕССЕНДЖЕР // ШИФРОВАННАЯ СЕТЬ ОСТРОВА</span>
          </div>
          <h2 className="font-display mt-1 text-xl font-bold text-white uppercase sm:text-2xl">
            Волна 104.2 МГц и Личные каналы
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Оперативная связь между выжившими, передача сигналов SOS с квадратом и анонимные сбросы.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono-tech text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Обновить</span>
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('global')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-bold uppercase transition-colors ${
            tab === 'global'
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
              : 'border-slate-800 bg-[#070b0f] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          <span>Общая волна 104.2 МГц</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('dm')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-bold uppercase transition-colors ${
            tab === 'dm'
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-800 bg-[#070b0f] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Lock className="h-3.5 w-3.5" />
          <span>Личные и анонимные каналы</span>
        </button>
      </div>

      {error && (
        <div className="rounded border border-red-500/40 bg-red-950/30 px-3.5 py-2 font-mono-tech text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="space-y-3 rounded-md border border-slate-800 bg-[#070b0f] p-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          {tab === 'dm' && (
            <select
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              className="font-mono-tech min-w-[200px] flex-1 rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-cyan-200 focus:border-cyan-400 focus:outline-none"
            >
              <option value="">-- Кому отправить сигнал --</option>
              {recipients.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.username}
                  {effectiveIsAdmin && r.stagAgent ? ' [АГЕНТ S.T.A.G.]' : ''}
                </option>
              ))}
            </select>
          )}

          {effectiveIsAdmin && (
            <select
              value={adminAlias}
              onChange={(e) => setAdminAlias(e.target.value)}
              className="font-mono-tech rounded border border-amber-500/40 bg-amber-950/20 px-3 py-2 text-xs text-amber-200 focus:border-amber-400 focus:outline-none"
              title="Отправка от имени NPC / фракции (только для администрации)"
            >
              {ADMIN_ALIASES.map((a) => (
                <option key={a.id} value={a.id}>
                  От лица: {a.label}
                </option>
              ))}
            </select>
          )}

          <input
            type="text"
            value={gridSector}
            onChange={(e) => setGridSector(e.target.value)}
            placeholder="Сектор (напр. D-4)"
            maxLength={12}
            className="font-mono-tech w-36 rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-emerald-200 uppercase focus:border-emerald-400 focus:outline-none"
          />

          {tab === 'global' ? (
            <button
              type="button"
              onClick={() => setIsSos((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-2 font-mono-tech text-xs font-bold uppercase ${
                isSos
                  ? 'border-red-400 bg-red-600 text-white shadow-[0_0_12px_rgba(239,68,68,0.65)]'
                  : 'border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20'
              }`}
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              <span>SOS</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsAnonymous((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-2 font-mono-tech text-xs font-bold uppercase ${
                isAnonymous
                  ? 'border-fuchsia-400 bg-fuchsia-600 text-white'
                  : 'border-slate-700 bg-black/50 text-slate-300 hover:text-white'
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>{isAnonymous ? 'Анонимно: ВКЛ' : 'Анонимно'}</span>
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={1000}
            placeholder={
              tab === 'global'
                ? 'Передать сообщение на волну 104.2 МГц...'
                : 'Зашифрованное личное сообщение...'
            }
            className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-emerald-500 px-4 py-2 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{sending ? 'Передача...' : 'В эфир'}</span>
          </button>
        </div>
      </form>

      {/* Feed */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="rounded border border-slate-800 bg-[#070b0f] p-6 text-center font-mono-tech text-xs text-slate-400">
            Настройка приёмника КПК...
          </div>
        ) : visibleMessages.length === 0 ? (
          <div className="rounded border border-slate-800 bg-[#070b0f] p-8 text-center font-mono-tech text-xs text-slate-500">
            <MessageSquare className="mx-auto mb-2 h-6 w-6 text-slate-600" />
            В этом канале пока тишина. Станьте первым, кто выйдет на связь.
          </div>
        ) : (
          visibleMessages.map((m) => {
            const isMine = m.senderId === profile?.id;
            const canDelete = effectiveIsAdmin || isMine;
            const hideSender = m.isAnonymous && !effectiveIsAdmin && !isMine;
            const displaySender = hideSender ? 'АНОНИМНЫЙ СИГНАЛ' : m.senderName;

            return (
              <div
                key={m.id}
                className={`rounded-md border p-3.5 transition-colors ${
                  m.isSos
                    ? 'border-red-500/60 bg-red-950/25 shadow-[0_0_16px_rgba(239,68,68,0.12)]'
                    : m.channel === 'dm'
                      ? 'border-cyan-500/30 bg-[#071018]'
                      : 'border-slate-800 bg-[#070b0f]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {m.isSos && (
                      <span className="animate-pulse rounded bg-red-600 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-white uppercase">
                        SOS СИГНАЛ
                      </span>
                    )}
                    <span className="font-mono-tech text-xs font-bold text-emerald-300">
                      {displaySender}
                    </span>
                    {!hideSender && m.senderBadge && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-amber-200 uppercase">
                        <ShieldCheck className="h-2.5 w-2.5" />
                        {m.senderBadge}
                      </span>
                    )}
                    {m.channel === 'dm' && m.recipientName && (
                      <span className="font-mono-tech text-[10px] text-cyan-300">
                        → {m.recipientName}
                      </span>
                    )}
                    {m.gridSector && (
                      <span className="rounded border border-slate-700 bg-black/60 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-300">
                        КВ. {m.gridSector}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-[10px] text-slate-500">
                      {new Date(m.createdAt).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(m.id)}
                        title="Удалить сообщение"
                        className="cursor-pointer text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                  {m.body}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
