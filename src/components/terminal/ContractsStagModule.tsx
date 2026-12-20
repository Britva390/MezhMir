import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileSignature,
  PlusCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
  Eraser,
  Award,
} from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  adminCreateContract,
  adminDeleteContract,
  adminReviewContract,
  adminSendStagOffer,
  ContractStatus,
  fetchPdaContracts,
  fetchPdaRecipients,
  fetchStagOffers,
  PdaContractItem,
  PdaRecipientOption,
  respondToStagOffer,
  StagOfferItem,
  submitContractReport,
  takeContract,
} from '../../services/tacticalPdaService';

const STATUS_META: Record<ContractStatus, { label: string; cls: string }> = {
  open: {
    label: 'Открыт',
    cls: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200',
  },
  in_progress: {
    label: 'В работе',
    cls: 'border-amber-500/50 bg-amber-500/15 text-amber-200',
  },
  submitted: {
    label: 'Отчёт на проверке',
    cls: 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200',
  },
  completed: {
    label: 'Зачтён',
    cls: 'border-fuchsia-500/50 bg-fuchsia-500/15 text-fuchsia-200',
  },
};

export function ContractsStagModule() {
  const { profile, effectiveIsAdmin, refreshProfile } = usePlayerAuth();
  const [subTab, setSubTab] = useState<'contracts' | 'stag'>('contracts');
  const [contracts, setContracts] = useState<PdaContractItem[]>([]);
  const [offers, setOffers] = useState<StagOfferItem[]>([]);
  const [players, setPlayers] = useState<PdaRecipientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Player report draft per contract
  const [reportDrafts, setReportDrafts] = useState<Record<string, string>>({});
  // Admin comment draft per contract
  const [adminComments, setAdminComments] = useState<Record<string, string>>({});

  // Admin create contract form
  const [newIssuer, setNewIssuer] = useState('S.T.A.G.');
  const [newTitle, setNewTitle] = useState('');
  const [newSector, setNewSector] = useState('Район 42 / Кратер');
  const [newReward, setNewReward] = useState('Рекомендация S.T.A.G. + допуск');
  const [newDesc, setNewDesc] = useState('');

  // Admin send STAG offer form
  const [offerUserId, setOfferUserId] = useState('');
  const [offerPos, setOfferPos] = useState('Полевой агент-консультант S.T.A.G.');
  const [offerClearance, setOfferClearance] = useState('УРОВЕНЬ II // ПОЛЕВОЙ КОНТУР');
  const [offerTerms, setOfferTerms] = useState(
    'Исполнитель обязуется выполнять поручения оперативного штаба S.T.A.G. на Оленьем острове, фиксировать квантовые и биологические аномалии, не разглашать закрытые материалы контура «МежМир» третьим лицам и передавать добытые носители данных куратору штаба.'
  );
  const [offerClause, setOfferClause] = useState(
    'Выдаётся статус официального сотрудника контура S.T.A.G. и доступ к приоритетным поручениям.'
  );

  // Player signature pad for STAG offer
  const [signedCallsign, setSignedCallsign] = useState(profile?.username ?? '');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasDrawnSig, setHasDrawnSig] = useState(false);

  const loadAll = useCallback(async () => {
    const [cRes, oRes, pList] = await Promise.all([
      fetchPdaContracts(),
      fetchStagOffers(),
      fetchPdaRecipients(),
    ]);
    setContracts(cRes.contracts);
    setOffers(oRes.offers);
    setPlayers(pList);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (profile?.username && !signedCallsign) {
      setSignedCallsign(profile.username);
    }
  }, [profile?.username, signedCallsign]);

  const completedCount = contracts.filter(
    (c) => c.assignedUserId === profile?.id && c.status === 'completed'
  ).length;

  const isStagAgent = Boolean(
    profile?.stagAgent ||
      profile?.tags?.includes('АГЕНТ S.T.A.G.') ||
      offers.some((o) => o.targetUserId === profile?.id && o.status === 'signed')
  );

  /* ---------- Canvas Signature Pad Handlers ---------- */
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onSigDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const pt = getCanvasPoint(e);
    drawingRef.current = true;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const onSigMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    setHasDrawnSig(true);
  };

  const onSigUp = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnSig(false);
  };

  /* ---------- Actions ---------- */
  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDesc.trim()) return;
    setErrorMsg('');
    setStatusMsg('');
    const res = await adminCreateContract({
      issuer: newIssuer,
      title: newTitle.trim(),
      description: newDesc.trim(),
      sector: newSector.trim() || 'Олений остров',
      reward: newReward.trim() || 'Поощрение',
      createdBy: profile?.username ?? 'Штаб',
    });
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setNewTitle('');
    setNewDesc('');
    setStatusMsg('Контракт опубликован на бирже.');
    void loadAll();
  };

  const handleTake = async (id: string) => {
    if (!profile) return;
    setErrorMsg('');
    const res = await takeContract(id, profile.id, profile.username);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setStatusMsg('Вы приняли контракт в работу.');
    void loadAll();
  };

  const handleSubmitReport = async (id: string) => {
    const text = (reportDrafts[id] ?? '').trim();
    if (!text) {
      setErrorMsg('Опишите выполненную работу в полевом отчёте.');
      return;
    }
    setErrorMsg('');
    const res = await submitContractReport(id, text);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setStatusMsg('Отчёт отправлен куратору на проверку.');
    void loadAll();
  };

  const handleAdminReview = async (
    id: string,
    status: ContractStatus,
    resetAssignee = false
  ) => {
    setErrorMsg('');
    const res = await adminReviewContract(
      id,
      status,
      adminComments[id] ?? '',
      resetAssignee
    );
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setStatusMsg('Статус контракта обновлён.');
    void loadAll();
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerUserId) {
      setErrorMsg('Выберите игрока, которому отправляется договор S.T.A.G.');
      return;
    }
    const target = players.find((p) => p.id === offerUserId);
    if (!target) return;
    setErrorMsg('');
    const res = await adminSendStagOffer({
      targetUserId: target.id,
      targetUsername: target.username,
      positionTitle: offerPos.trim(),
      clearanceLevel: offerClearance.trim(),
      termsText: offerTerms.trim(),
      specialClause: offerClause.trim(),
      issuedBy: profile?.username ?? 'Штаб S.T.A.G.',
    });
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setStatusMsg(`Персональный договор S.T.A.G. направлен игроку ${target.username}.`);
    void loadAll();
  };

  const handleSignOffer = async (offerId: string, action: 'sign' | 'decline') => {
    setErrorMsg('');
    setStatusMsg('');
    if (action === 'sign') {
      if (!signedCallsign.trim() || !hasDrawnSig || !canvasRef.current) {
        setErrorMsg('Введите ваш позывной/ФИО и поставьте роспись пером на бланке.');
        return;
      }
    }
    const signatureData =
      action === 'sign' && canvasRef.current
        ? canvasRef.current.toDataURL('image/png')
        : '';

    const res = await respondToStagOffer({
      offerId,
      action,
      signedCallsign: signedCallsign.trim(),
      signatureData,
    });
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setStatusMsg(
      action === 'sign'
        ? 'Договор подписан! Вам официально присвоен статус АГЕНТ S.T.A.G.'
        : 'Предложение о найме отклонено.'
    );
    await refreshProfile();
    void loadAll();
  };

  const myOffers = offers.filter((o) => o.targetUserId === profile?.id);
  const pendingMyOffers = myOffers.filter((o) => o.status === 'pending');

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/35 bg-gradient-to-r from-[#130f07] via-[#100d07] to-[#070b0f] p-4">
        <div>
          <div className="font-mono-tech flex items-center gap-2 text-[11px] font-bold tracking-widest text-amber-400 uppercase">
            <Briefcase className="h-3.5 w-3.5" />
            <span>ОПЕРАТИВНЫЕ ЗАДАНИЯ // КОНТРАКТЫ И ВЕРБОВКА S.T.A.G.</span>
          </div>
          <h2 className="font-display mt-1 text-xl font-bold text-white uppercase sm:text-2xl">
            Биржа контрактов и Договор S.T.A.G.
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Берите поручения от Лагеря [LV] и корпорации S.T.A.G., сдавайте полевые отчёты и заслужите официальный контракт агента.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded border border-slate-700 bg-black/60 px-3 py-1.5 font-mono-tech text-xs text-slate-300">
            Выполнено: <strong className="text-emerald-300">{completedCount}</strong>
          </div>
          {isStagAgent && (
            <div className="inline-flex items-center gap-1.5 rounded border border-cyan-400/60 bg-cyan-500/20 px-3 py-1.5 font-mono-tech text-xs font-bold text-cyan-200 uppercase shadow-[0_0_12px_rgba(34,211,238,0.25)]">
              <Award className="h-4 w-4 text-cyan-300" />
              <span>АГЕНТ S.T.A.G.</span>
            </div>
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('contracts')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-bold uppercase ${
            subTab === 'contracts'
              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
              : 'border-slate-800 bg-[#070b0f] text-slate-400 hover:text-slate-200'
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          <span>Биржа контрактов ({contracts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('stag')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-bold uppercase ${
            subTab === 'stag'
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-800 bg-[#070b0f] text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileSignature className="h-3.5 w-3.5" />
          <span>Договор S.T.A.G.</span>
          {pendingMyOffers.length > 0 && (
            <span className="animate-pulse rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] text-white">
              {pendingMyOffers.length}
            </span>
          )}
        </button>
      </div>

      {statusMsg && (
        <div className="rounded border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2 font-mono-tech text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded border border-red-500/40 bg-red-950/30 px-3.5 py-2 font-mono-tech text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded border border-slate-800 bg-[#070b0f] p-6 text-center font-mono-tech text-xs text-slate-400">
          Синхронизация базы поручений...
        </div>
      ) : subTab === 'contracts' ? (
        <div className="space-y-4">
          {effectiveIsAdmin && (
            <form
              onSubmit={handleCreateContract}
              className="space-y-3 rounded-md border border-amber-500/40 bg-[#0b0e13] p-4"
            >
              <div className="font-mono-tech flex items-center gap-1.5 text-xs font-bold text-amber-300 uppercase">
                <PlusCircle className="h-4 w-4" />
                <span>Разместить новый контракт (Администрация)</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <select
                  value={newIssuer}
                  onChange={(e) => setNewIssuer(e.target.value)}
                  className="font-mono-tech rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-amber-200"
                >
                  <option value="S.T.A.G.">Заказчик: S.T.A.G.</option>
                  <option value="Лагерь [LV]">Заказчик: Лагерь [LV]</option>
                  <option value="Военный контур [VOEN]">Заказчик: Военный контур [VOEN]</option>
                  <option value="Анонимный куратор">Заказчик: Анонимный куратор</option>
                </select>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Название задания..."
                  required
                  className="font-mono-tech rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={newSector}
                  onChange={(e) => setNewSector(e.target.value)}
                  placeholder="Сектор / Локация..."
                  className="font-mono-tech rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-slate-200"
                />
                <input
                  type="text"
                  value={newReward}
                  onChange={(e) => setNewReward(e.target.value)}
                  placeholder="Награда / Допуск..."
                  className="font-mono-tech rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-emerald-200"
                />
              </div>
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                rows={2}
                required
                placeholder="Брифинг задания: что нужно разведать, сфотографировать или доставить..."
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-slate-200"
              />
              <button
                type="submit"
                className="cursor-pointer rounded bg-amber-500 px-4 py-1.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
              >
                Опубликовать контракт
              </button>
            </form>
          )}

          {contracts.length === 0 ? (
            <div className="rounded border border-slate-800 bg-[#070b0f] p-8 text-center font-mono-tech text-xs text-slate-500">
              Активных контрактов на бирже пока нет. Загляните позже.
            </div>
          ) : (
            <div className="grid gap-3">
              {contracts.map((c) => {
                const st = STATUS_META[c.status];
                const isMine = c.assignedUserId === profile?.id;
                return (
                  <div
                    key={c.id}
                    className="rounded-md border border-slate-800 bg-[#070b0f] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded border border-slate-700 bg-black/70 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-amber-300 uppercase">
                            {c.issuer}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${st.cls}`}
                          >
                            {st.label}
                          </span>
                          <span className="font-mono-tech text-[10px] text-slate-400">
                            Сектор: {c.sector}
                          </span>
                        </div>
                        <h3 className="font-display mt-1.5 text-lg font-bold text-white uppercase">
                          {c.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono-tech text-[10px] text-emerald-200">
                          Награда: {c.reward}
                        </span>
                        {effectiveIsAdmin && (
                          <button
                            type="button"
                            onClick={() => void adminDeleteContract(c.id).then(loadAll)}
                            className="cursor-pointer rounded border border-red-500/40 p-1.5 text-red-300 hover:bg-red-500/20"
                            title="Удалить контракт"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">
                      {c.description}
                    </p>

                    {c.assignedUsername && (
                      <div className="mt-2 font-mono-tech text-xs text-slate-400">
                        Исполнитель:{' '}
                        <strong className="text-cyan-300">{c.assignedUsername}</strong>
                      </div>
                    )}

                    {c.reportText && (
                      <div className="mt-3 rounded border border-cyan-500/30 bg-cyan-950/20 p-3 font-mono-tech text-xs text-cyan-100">
                        <div className="mb-1 text-[10px] font-bold text-cyan-400 uppercase">
                          Полевой отчёт исполнителя:
                        </div>
                        <div className="whitespace-pre-wrap">{c.reportText}</div>
                      </div>
                    )}

                    {c.adminComment && (
                      <div className="mt-2 rounded border border-amber-500/30 bg-amber-950/20 p-2.5 font-mono-tech text-xs text-amber-200">
                        Комментарий куратора: {c.adminComment}
                      </div>
                    )}

                    {/* Player Controls */}
                    {c.status === 'open' && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => void handleTake(c.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-emerald-500 px-3.5 py-1.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-emerald-400"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Взять контракт</span>
                        </button>
                      </div>
                    )}

                    {isMine && c.status === 'in_progress' && (
                      <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
                        <textarea
                          rows={2}
                          value={reportDrafts[c.id] ?? c.reportText}
                          onChange={(e) =>
                            setReportDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          placeholder="Полевой отчёт: координаты, найденные улики, результат..."
                          className="font-mono-tech w-full rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSubmitReport(c.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-cyan-500 px-3.5 py-1.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-cyan-400"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Сдать отчёт на проверку</span>
                        </button>
                      </div>
                    )}

                    {/* Admin Review Controls */}
                    {effectiveIsAdmin && c.status !== 'open' && (
                      <div className="mt-3 space-y-2 border-t border-amber-500/20 pt-3">
                        <input
                          type="text"
                          value={adminComments[c.id] ?? c.adminComment}
                          onChange={(e) =>
                            setAdminComments((prev) => ({
                              ...prev,
                              [c.id]: e.target.value,
                            }))
                          }
                          placeholder="Резолюция куратора (необязательно)..."
                          className="font-mono-tech w-full rounded border border-slate-700 bg-black/75 px-3 py-1.5 text-xs text-amber-100"
                        />
                        <div className="flex flex-wrap gap-2">
                          {c.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => void handleAdminReview(c.id, 'completed')}
                              className="cursor-pointer rounded bg-emerald-600 px-3 py-1 font-mono-tech text-[10px] font-bold text-white uppercase hover:bg-emerald-500"
                            >
                              Зачесть контракт
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleAdminReview(c.id, 'in_progress')}
                            className="cursor-pointer rounded border border-amber-500/50 bg-amber-500/15 px-3 py-1 font-mono-tech text-[10px] font-bold text-amber-200 uppercase"
                          >
                            На доработку
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAdminReview(c.id, 'open', true)}
                            className="cursor-pointer rounded border border-red-500/50 bg-red-500/15 px-3 py-1 font-mono-tech text-[10px] font-bold text-red-200 uppercase"
                          >
                            Снять исполнителя
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ================== STAG EMPLOYMENT CONTRACT TAB ================== */
        <div className="space-y-5">
          {/* Player View of their STAG Offers */}
          {myOffers.length === 0 ? (
            <div className="rounded-md border border-slate-800 bg-[#070b0f] p-6">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-400" />
                <div>
                  <h3 className="font-display text-lg font-bold text-white uppercase">
                    Персональный договор вербовки пока не поступил
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">
                    Корпорация <strong>S.T.A.G.</strong> не принимает случайных людей с улицы. Берите и выполняйте поручения на вкладке «Биржа контрактов», передавайте сведения по делу «МежМир» — когда куратор штаба оценит вашу надёжность, сюда придёт официальный договор на подпись.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            myOffers.map((offer) => (
              <div
                key={offer.id}
                className="overflow-hidden rounded-md border-2 border-cyan-500/40 bg-[#f4efe4] text-slate-900 shadow-2xl"
              >
                {/* Official S.T.A.G. Paper Document Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-900/20 bg-slate-900 px-5 py-3 text-white">
                  <div className="font-mono-tech flex items-center gap-2 text-xs font-bold tracking-widest text-cyan-300 uppercase">
                    <ShieldCheck className="h-4 w-4" />
                    <span>КОРПОРАЦИЯ S.T.A.G. // КАДРОВЫЙ ДОГОВОР №ST-{offer.id}</span>
                  </div>
                  <span
                    className={`rounded px-2.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                      offer.status === 'signed'
                        ? 'bg-emerald-500 text-slate-950'
                        : offer.status === 'declined'
                          ? 'bg-red-600 text-white'
                          : 'animate-pulse bg-amber-400 text-slate-950'
                    }`}
                  >
                    {offer.status === 'signed'
                      ? 'ПОДПИСАН // ДЕЙСТВУЕТ'
                      : offer.status === 'declined'
                        ? 'ОТКЛОНЁН'
                        : 'ОЖИДАЕТ ПОДПИСИ'}
                  </span>
                </div>

                <div className="space-y-4 p-5 sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-900/15 pb-4">
                    <div>
                      <div className="font-mono-tech text-[11px] font-bold text-slate-500 uppercase">
                        Трудовой контракт особого назначения
                      </div>
                      <h3 className="font-display mt-1 text-2xl font-bold text-slate-950 uppercase">
                        {offer.positionTitle}
                      </h3>
                      <div className="mt-1 font-mono-tech text-xs text-slate-700">
                        Кандидат: <strong>{offer.targetUsername}</strong> · Допуск:{' '}
                        <strong>{offer.clearanceLevel}</strong>
                      </div>
                    </div>
                    <div className="rounded border-2 border-red-700/70 px-3 py-1.5 font-mono-tech text-[11px] font-bold text-red-800 uppercase -rotate-2">
                      СЕКРЕТНО // МЕЖМИР
                    </div>
                  </div>

                  <div className="space-y-2 text-sm leading-relaxed text-slate-800">
                    <p className="whitespace-pre-wrap">{offer.termsText}</p>
                    {offer.specialClause && (
                      <div className="rounded border border-slate-900/20 bg-slate-900/5 p-3 font-mono-tech text-xs text-slate-800">
                        <strong>Особое условие:</strong> {offer.specialClause}
                      </div>
                    )}
                  </div>

                  {offer.status === 'pending' ? (
                    <div className="space-y-3 rounded border border-slate-900/20 bg-white/75 p-4">
                      <div className="font-mono-tech text-xs font-bold text-slate-900 uppercase">
                        Раздел подписания сотрудником
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-mono-tech text-[11px] font-semibold text-slate-700">
                            Позывной / ФИО на бланке:
                          </label>
                          <input
                            type="text"
                            value={signedCallsign}
                            onChange={(e) => setSignedCallsign(e.target.value)}
                            placeholder="Ваш позывной..."
                            className="font-mono-tech w-full rounded border border-slate-400 bg-white px-3 py-2 text-sm text-slate-950 focus:border-cyan-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <div className="mb-1 flex items-center justify-between font-mono-tech text-[11px] font-semibold text-slate-700">
                            <span>Личная подпись пером (мышью или пальцем):</span>
                            <button
                              type="button"
                              onClick={clearSignature}
                              className="inline-flex cursor-pointer items-center gap-1 text-red-700 hover:underline"
                            >
                              <Eraser className="h-3 w-3" />
                              Стереть
                            </button>
                          </div>
                          <canvas
                            ref={canvasRef}
                            width={380}
                            height={110}
                            onPointerDown={onSigDown}
                            onPointerMove={onSigMove}
                            onPointerUp={onSigUp}
                            onPointerCancel={onSigUp}
                            className="h-[100px] w-full touch-none cursor-crosshair rounded border-2 border-dashed border-slate-400 bg-[#fffdf8]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleSignOffer(offer.id, 'sign')}
                          className="inline-flex cursor-pointer items-center gap-2 rounded bg-slate-900 px-5 py-2.5 font-mono-tech text-xs font-bold text-cyan-300 uppercase hover:bg-slate-800"
                        >
                          <FileSignature className="h-4 w-4" />
                          <span>Подписать договор и вступить в S.T.A.G.</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSignOffer(offer.id, 'decline')}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-700/40 bg-red-50 px-4 py-2 font-mono-tech text-xs font-bold text-red-800 uppercase hover:bg-red-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Отклонить</span>
                        </button>
                      </div>
                    </div>
                  ) : offer.status === 'signed' ? (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-emerald-700/30 bg-emerald-50/80 p-4">
                      <div>
                        <div className="font-mono-tech text-xs font-bold text-emerald-900 uppercase">
                          Подписано в электронном реестре S.T.A.G.
                        </div>
                        <div className="mt-1 font-mono-tech text-xs text-slate-700">
                          Подписант: <strong>{offer.signedCallsign}</strong> ·{' '}
                          {offer.signedAt
                            ? new Date(offer.signedAt).toLocaleString('ru-RU')
                            : ''}
                        </div>
                      </div>
                      {offer.signatureData && (
                        <div className="rounded border border-slate-300 bg-white p-1.5">
                          <img
                            src={offer.signatureData}
                            alt="Подпись агента"
                            className="h-14 w-auto object-contain"
                          />
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            ))
          )}

          {/* Admin Panel for Sending & Auditing STAG Contracts */}
          {effectiveIsAdmin && (
            <div className="space-y-4 rounded-md border border-cyan-500/40 bg-[#080d14] p-4">
              <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-cyan-300 uppercase">
                <FileSignature className="h-4 w-4" />
                <span>Штаб S.T.A.G.: Направить персональный договор игроку</span>
              </div>

              <form onSubmit={handleSendOffer} className="space-y-3">
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <select
                    value={offerUserId}
                    onChange={(e) => setOfferUserId(e.target.value)}
                    required
                    className="font-mono-tech rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-cyan-200"
                  >
                    <option value="">-- Выбрать кандидата --</option>
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.username}
                        {p.stagAgent ? ' [УЖЕ В S.T.A.G.]' : ''}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={offerPos}
                    onChange={(e) => setOfferPos(e.target.value)}
                    placeholder="Должность..."
                    required
                    className="font-mono-tech rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={offerClearance}
                    onChange={(e) => setOfferClearance(e.target.value)}
                    placeholder="Уровень допуска..."
                    required
                    className="font-mono-tech rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-slate-200"
                  />
                </div>
                <textarea
                  rows={3}
                  value={offerTerms}
                  onChange={(e) => setOfferTerms(e.target.value)}
                  required
                  className="font-mono-tech w-full rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-slate-200"
                />
                <input
                  type="text"
                  value={offerClause}
                  onChange={(e) => setOfferClause(e.target.value)}
                  placeholder="Особое условие..."
                  className="font-mono-tech w-full rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs text-emerald-200"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded bg-cyan-500 px-4 py-2 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-cyan-400"
                >
                  Отправить бланк договора на подпись
                </button>
              </form>

              {offers.length > 0 && (
                <div className="border-t border-slate-800 pt-3">
                  <div className="mb-2 font-mono-tech text-[11px] font-bold text-slate-400 uppercase">
                    Реестр отправленных договоров ({offers.length}):
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {offers.map((o) => (
                      <div
                        key={o.id}
                        className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-black/50 p-2.5 font-mono-tech text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">{o.targetUsername}</div>
                          <div className="text-[10px] text-slate-400">{o.positionTitle}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          {o.signatureData && (
                            <img
                              src={o.signatureData}
                              alt="Роспись"
                              className="h-8 w-auto rounded bg-white p-0.5"
                            />
                          )}
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              o.status === 'signed'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : o.status === 'declined'
                                  ? 'bg-red-500/20 text-red-300'
                                  : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {o.status === 'signed'
                              ? 'Подписан'
                              : o.status === 'declined'
                                ? 'Отклонён'
                                : 'Ждёт'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
