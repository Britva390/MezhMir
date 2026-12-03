import { useState } from 'react';
import { X, Plus, Copy, Check } from 'lucide-react';
import {
  AudioLog,
  DossierCategory,
  PersonDossier,
  PersonStatus,
  PhotoRecord,
  TerminalDocument,
} from '../../config/terminalData';

type DraftKind = 'person' | 'audio' | 'photo' | 'doc';

interface DraftBuilderModalProps {
  open: boolean;
  onClose: () => void;
  onAddPerson: (item: PersonDossier) => void;
  onAddAudio: (item: AudioLog) => void;
  onAddPhoto: (item: PhotoRecord) => void;
  onAddDoc: (item: TerminalDocument) => void;
}

export function DraftBuilderModal({
  open,
  onClose,
  onAddPerson,
  onAddAudio,
  onAddPhoto,
  onAddDoc,
}: DraftBuilderModalProps) {
  const [kind, setKind] = useState<DraftKind>('person');
  const [copiedCode, setCopiedCode] = useState(false);
  const [generatedSnippet, setGeneratedSnippet] = useState('');

  // Person fields
  const [pCategory, setPCategory] = useState<DossierCategory>('special');
  const [pName, setPName] = useState('');
  const [pCallsign, setPCallsign] = useState('');
  const [pFaction, setPFaction] = useState('Спецблок АРМ-04 «Горизонт»');
  const [pRole, setPRole] = useState('');
  const [pStatus, setPStatus] = useState<PersonStatus>('ЗАСЕКРЕЧЕН / ИЗОЛЯЦИЯ');
  const [pPhoto, setPPhoto] = useState('images/patient-0847.jpg');
  const [pBio, setPBio] = useState('');
  const [pNote, setPNote] = useState('');

  // Audio fields
  const [aTitle, setATitle] = useState('');
  const [aSpeaker, setASpeaker] = useState('');
  const [aUrl, setAUrl] = useState('');
  const [aTranscript, setATranscript] = useState('');

  // Photo fields
  const [phTitle, setPhTitle] = useState('');
  const [phSector, setPhSector] = useState('Олений остров');
  const [phSrc, setPhSrc] = useState('images/deer-isle-camp.jpg');
  const [phDesc, setPhDesc] = useState('');

  // Doc fields
  const [dTitle, setDTitle] = useState('');
  const [dAuthor, setDAuthor] = useState('Д-р А. В. Ковалёв');
  const [dBody, setDBody] = useState('');

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const stamp = Date.now().toString().slice(-4);
    const today = new Date().toLocaleDateString('ru-RU');

    if (kind === 'person') {
      const obj: PersonDossier = {
        id: `person-draft-${stamp}`,
        code: `ОБЪЕКТ ${stamp}`,
        category: pCategory,
        subGroup: pCategory === 'staff' ? 'scientist' : undefined,
        name: pName.trim() || 'Новый объект',
        callsign: pCallsign.trim() || `Объект ${stamp}`,
        age: 'ЗАСЕКРЕЧЕНО',
        faction: pFaction.trim() || 'Не указано',
        role: pRole.trim() || 'Засекреченный пациент',
        status: pStatus,
        photo: pPhoto.trim() || 'images/patient-0847.jpg',
        lastSeen: 'Олений остров',
        infectionRisk: 'Требуется проверка',
        bio: pBio.trim() || 'Описание пока не заполнено.',
        scientistNote: pNote.trim() || 'Добавлено как полевой черновик.',
        tags: ['ЧЕРНОВИК'],
        linkedAudioIds: [],
        linkedPhotoIds: [],
      };
      onAddPerson(obj);
      setGeneratedSnippet(JSON.stringify(obj, null, 2));
    } else if (kind === 'audio') {
      const lines = (aTranscript.trim() || 'Начало записи.')
        .split('\n')
        .filter(Boolean)
        .map((text, idx) => ({ time: idx * 8, text }));
      const obj: AudioLog = {
        id: `audio-draft-${stamp}`,
        code: `REC-${stamp}`,
        title: aTitle.trim() || 'Новая аудиозапись',
        speaker: aSpeaker.trim() || 'Неизвестный голос',
        date: today,
        durationSec: Math.max(20, lines.length * 9),
        signalQuality: aUrl.trim() ? 'ФАЙЛ ЗАПИСИ' : 'ЧЕРНОВИК / ПЛЁНКА',
        location: 'Олений остров',
        audioUrl: aUrl.trim(),
        summary: aTitle.trim() || 'Новая запись',
        transcript: lines,
      };
      onAddAudio(obj);
      setGeneratedSnippet(JSON.stringify(obj, null, 2));
    } else if (kind === 'photo') {
      const obj: PhotoRecord = {
        id: `photo-draft-${stamp}`,
        filename: `IMG_${stamp}.RAW`,
        title: phTitle.trim() || 'Новый полевой снимок',
        date: today,
        sector: phSector.trim() || 'Олений остров',
        photographer: 'Оператор АРМ-04',
        src: phSrc.trim() || 'images/deer-isle-camp.jpg',
        description: phDesc.trim() || 'Полевой снимок из архива.',
      };
      onAddPhoto(obj);
      setGeneratedSnippet(JSON.stringify(obj, null, 2));
    } else {
      const obj: TerminalDocument = {
        id: `doc-draft-${stamp}`,
        filename: `DOC_${stamp}.txt`,
        title: dTitle.trim() || 'Новый секретный документ',
        category: 'report',
        classification: 'ЧЕРНОВИК // АРМ-04 «ГОРИЗОНТ»',
        author: dAuthor.trim() || 'Д-р Ковалёв',
        date: today,
        paragraphs: [
          {
            heading: dTitle.trim() || 'Текст документа',
            body: (dBody.trim() || 'Содержимое документа.').split('\n\n').filter(Boolean),
          },
        ],
      };
      onAddDoc(obj);
      setGeneratedSnippet(JSON.stringify(obj, null, 2));
    }
  };

  const copySnippet = async () => {
    if (!generatedSnippet) return;
    try {
      await navigator.clipboard.writeText(generatedSnippet);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="lab-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="font-mono-tech text-[11px] text-emerald-400 uppercase">
              КОНСТРУКТОР БАЗЫ // НАБРОСОК
            </div>
            <h3 className="font-display mt-1 text-2xl font-bold text-white uppercase">
              Добавить материал в терминал
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Запись сразу появится в интерфейсе (сохраняется в этом браузере) и выдаст готовый код
              для вставки в <code className="text-emerald-300">src/config/terminalData.ts</code>.
            </p>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Kind Switcher */}
        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              { id: 'person', label: 'Человек (Досье)' },
              { id: 'audio', label: 'Аудиозапись' },
              { id: 'photo', label: 'Фото' },
              { id: 'doc', label: 'Документ' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setKind(item.id);
                setGeneratedSnippet('');
              }}
              className={`cursor-pointer rounded border px-3 py-2 font-mono-tech text-xs transition-colors ${
                kind === item.id
                  ? 'border-emerald-500 bg-emerald-500/15 font-semibold text-emerald-300'
                  : 'border-slate-800 bg-black/30 text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          {kind === 'person' && (
            <>
              <select
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value as DossierCategory)}
                className="w-full rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="special">Категория: Особые Засекреченные</option>
                <option value="patients">Категория: Обычные пациенты</option>
                <option value="staff">Категория: Персонал [ЗАШИФРОВАНО]</option>
              </select>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="ФИО (например: Иванов Сергей)"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
                <input
                  value={pCallsign}
                  onChange={(e) => setPCallsign(e.target.value)}
                  placeholder="Номер / Позывной (например: Объект 1339)"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={pFaction}
                  onChange={(e) => setPFaction(e.target.value)}
                  placeholder="Отдел / Сектор"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
                <select
                  value={pStatus}
                  onChange={(e) => setPStatus(e.target.value as PersonStatus)}
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="ЗАСЕКРЕЧЕН / ИЗОЛЯЦИЯ">ЗАСЕКРЕЧЕН / ИЗОЛЯЦИЯ</option>
                  <option value="ПОД НАБЛЮДЕНИЕМ">ПОД НАБЛЮДЕНИЕМ</option>
                  <option value="ЗАРАЖЁН / ЗОМБИРОВАН">ЗАРАЖЁН / ЗОМБИРОВАН</option>
                  <option value="ПРОПАЛ БЕЗ ВЕСТИ">ПРОПАЛ БЕЗ ВЕСТИ</option>
                  <option value="ПОГИБ">ПОГИБ</option>
                  <option value="СТАТУС НЕИЗВЕСТЕН">СТАТУС НЕИЗВЕСТЕН</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={pRole}
                  onChange={(e) => setPRole(e.target.value)}
                  placeholder="Должность / Роль"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
                <input
                  value={pPhoto}
                  onChange={(e) => setPPhoto(e.target.value)}
                  placeholder="Путь к фото (images/patient-0847.jpg)"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={pBio}
                onChange={(e) => setPBio(e.target.value)}
                placeholder="Биография и информация по человеку..."
                className="w-full rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
              />
              <textarea
                rows={2}
                value={pNote}
                onChange={(e) => setPNote(e.target.value)}
                placeholder="Примечание куратора..."
                className="w-full rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
              />
            </>
          )}

          {kind === 'audio' && (
            <>
              <input
                value={aTitle}
                onChange={(e) => setATitle(e.target.value)}
                placeholder="Название записи"
                className="w-full rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={aSpeaker}
                  onChange={(e) => setASpeaker(e.target.value)}
                  placeholder="Кто говорит (ФИО / Позывной)"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
                <input
                  value={aUrl}
                  onChange={(e) => setAUrl(e.target.value)}
                  placeholder="Путь к .mp3 (или пусто для эмуляции)"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <textarea
                rows={4}
                value={aTranscript}
                onChange={(e) => setATranscript(e.target.value)}
                placeholder="Расшифровка (каждая реплика с новой строки)..."
                className="w-full rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
              />
            </>
          )}

          {kind === 'photo' && (
            <>
              <input
                value={phTitle}
                onChange={(e) => setPhTitle(e.target.value)}
                placeholder="Название снимка"
                className="w-full rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={phSector}
                  onChange={(e) => setPhSector(e.target.value)}
                  placeholder="Локация / Сектор"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
                <input
                  value={phSrc}
                  onChange={(e) => setPhSrc(e.target.value)}
                  placeholder="Путь или URL изображения"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={phDesc}
                onChange={(e) => setPhDesc(e.target.value)}
                placeholder="Описание фотографии..."
                className="w-full rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
              />
            </>
          )}

          {kind === 'doc' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={dTitle}
                  onChange={(e) => setDTitle(e.target.value)}
                  placeholder="Заголовок документа"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
                <input
                  value={dAuthor}
                  onChange={(e) => setDAuthor(e.target.value)}
                  placeholder="Автор"
                  className="rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <textarea
                rows={5}
                value={dBody}
                onChange={(e) => setDBody(e.target.value)}
                placeholder="Текст отчёта или документа..."
                className="w-full rounded border border-slate-700 bg-black/50 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
              />
            </>
          )}

          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-4 py-2.5 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            <span>Добавить в терминал и сгенерировать код</span>
          </button>
        </form>

        {generatedSnippet && (
          <div className="mt-5 border-t border-slate-800 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono-tech text-[11px] text-emerald-400">
                Добавлено! Код для src/config/terminalData.ts:
              </span>
              <button
                type="button"
                onClick={copySnippet}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-slate-800 px-2.5 py-1 font-mono-tech text-[11px] text-slate-200 hover:bg-slate-700"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Копировать JSON</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-44 overflow-auto rounded border border-slate-800 bg-black/60 p-3 font-mono-tech text-[11px] text-slate-300">
              {generatedSnippet}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
