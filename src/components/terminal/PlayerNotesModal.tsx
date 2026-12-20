import { useEffect, useState } from 'react';
import { StickyNote, Save, X, CheckCircle2 } from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { getLocalPlayerNotesFallback } from '../../services/playerAuthService';

interface PlayerNotesModalProps {
  open: boolean;
  onClose: () => void;
}

export function PlayerNotesModal({ open, onClose }: PlayerNotesModalProps) {
  const { profile, impersonatedPlayer, savePlayerNotes } = usePlayerAuth();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const isReadOnlyPreview = Boolean(impersonatedPlayer);

  useEffect(() => {
    if (!open || !profile) return;
    const initial = isReadOnlyPreview
      ? profile.playerNotes || ''
      : profile.playerNotes || getLocalPlayerNotesFallback(profile.id) || '';
    setText(initial);
    setSavedNotice('');
  }, [open, profile?.id, profile?.playerNotes, isReadOnlyPreview]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !profile) return null;

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice('');
    const res = await savePlayerNotes(text);
    setSaving(false);
    if (res.error) {
      setSavedNotice('Сохранено локально в браузере (для облака выполните migration_v5_rp_suite.sql)');
    } else {
      setSavedNotice('Заметки сохранены в КПК!');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-md border border-emerald-500/45 bg-[#080d12] p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <StickyNote className="h-5 w-5 text-amber-300" />
            <div>
              <div className="font-mono-tech text-[10px] tracking-[0.2em] text-amber-400 uppercase">
                ЛИЧНЫЙ БЛОКНОТ КПК // {profile.username}
                {isReadOnlyPreview ? ' [ПРОСМОТР АДМИНА]' : ''}
              </div>
              <h3 className="font-display text-lg font-bold text-white uppercase sm:text-xl">
                Полевые заметки и найденные ключи
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-slate-700 bg-black/50 p-1.5 text-slate-400 hover:border-red-500/50 hover:text-red-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 font-mono-tech text-[11px] text-slate-400">
          {isReadOnlyPreview
            ? `Вы просматриваете личные заметки и автозаписанные ключи игрока «${profile.username}» (только чтение).`
            : 'Записывайте сюда обрывки паролей, координаты схронов, частоты радиоэфира и контакты. Удачно введённые ключи доступа автоматически сохраняются сюда с указанием, куда они подошли. Заметки привязаны к вашему аккаунту (видите только вы).'}
        </p>

        <textarea
          value={text}
          readOnly={isReadOnlyPreview}
          onChange={(e) => {
            if (isReadOnlyPreview) return;
            setText(e.target.value.slice(0, 6000));
            if (savedNotice) setSavedNotice('');
          }}
          rows={11}
          placeholder={
            isReadOnlyPreview
              ? 'Игрок пока не оставил заметок и не активировал ключей.'
              : 'Например:\n- Код флешки: ...\n- Встреча в кв. Д-4 в 21:00\n- Позывной информатора...'
          }
          className="font-mono-tech mt-3 w-full resize-y rounded border border-slate-700 bg-[#04070a] p-3.5 text-xs leading-relaxed text-emerald-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono-tech text-[11px] text-slate-400">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{savedNotice}</span>
              </span>
            ) : (
              <span>Символов: {text.length} / 6000</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded border border-slate-700 bg-black/50 px-3.5 py-2 font-mono-tech text-xs text-slate-300 hover:border-slate-500"
            >
              Закрыть
            </button>
            {!isReadOnlyPreview && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-4 py-2 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Сохранение...' : 'Сохранить'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
