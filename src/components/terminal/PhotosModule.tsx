import { useEffect, useState } from 'react';
import {
  X,
  MapPin,
  Calendar,
  Camera,
  User,
  Maximize2,
  Lock,
  Unlock,
} from 'lucide-react';
import { PhotoRecord, TERMINAL_CONFIG } from '../../config/terminalData';
import {
  ALLOWED_MINIMAL_PHOTO_IDS,
  shouldHideSpoilers,
} from '../../config/visibilityRules';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { SectionLockGate } from './SectionLockGate';

interface PhotosModuleProps {
  photos: PhotoRecord[];
  initialPhotoId?: string | null;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onOpenPerson: (personId: string) => void;
}

export function PhotosModule({
  photos,
  initialPhotoId,
  isUnlocked,
  onUnlock,
  onLock,
  onOpenPerson,
}: PhotosModuleProps) {
  const { trackFileOpen, effectiveIsAdmin, siteSettings } = usePlayerAuth();
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(initialPhotoId ?? null);

  const hideSpoilers = shouldHideSpoilers(effectiveIsAdmin, siteSettings.hiddenTabs);
  const visiblePhotos = hideSpoilers
    ? photos.filter((p) => ALLOWED_MINIMAL_PHOTO_IDS.has(p.id))
    : photos;

  useEffect(() => {
    if (initialPhotoId) {
      if (!hideSpoilers || ALLOWED_MINIMAL_PHOTO_IDS.has(initialPhotoId)) {
        setSelectedPhotoId(initialPhotoId);
      }
    }
  }, [initialPhotoId, hideSpoilers]);

  if (!isUnlocked) {
    return (
      <SectionLockGate
        title="Фотоархив полевых материалов"
        subtitle="Закрытый фонд фотографий и сканов плёнки с Оленьего острова. Требуется отдельный ключ доступа."
        badge="ФОТОАРХИВ // СЕКРЕТНО"
        sectionKey="photos"
        targetKey="PHOTOS"
        expectedPasswords={TERMINAL_CONFIG.passwords.photos}
        hintCode={TERMINAL_CONFIG.passwords.photos[0] ?? ''}
        onUnlock={onUnlock}
      />
    );
  }

  const activePhoto = visiblePhotos.find((p) => p.id === selectedPhotoId) ?? null;

  const resolveSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('data:') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
          <Unlock className="h-3.5 w-3.5" />
          <span>
            ФОТОАРХИВ РАСШИФРОВАН ({visiblePhotos.length} КАДРОВ · RAW / 35MM)
          </span>
        </div>
        <button
          onClick={() => {
            setSelectedPhotoId(null);
            onLock();
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
        >
          <Lock className="h-3 w-3" />
          <span>Закрыть фотоархив</span>
        </button>
      </div>

      {hideSpoilers && (
        <div className="mb-4 rounded border border-amber-500/40 bg-amber-950/20 px-4 py-3 font-mono-tech text-xs text-amber-200">
          СЛУЖЕБНОЕ ОГРАНИЧЕНИЕ S.T.A.G.: архив фотографий личного состава, охраны и мутантов (
          {photos.length - visiblePhotos.length} кадров) изъят. Доступен только базовый полевой
          минимум.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visiblePhotos.map((photo) => (
          <button
            key={photo.id}
            onClick={() => {
              setSelectedPhotoId(photo.id);
              trackFileOpen(`photo:${photo.id}`, photo.title);
            }}
            className="group flex cursor-pointer flex-col overflow-hidden rounded border border-slate-800 bg-[#0a0f14] text-left transition-all hover:border-emerald-500/60"
          >
            <div className="relative h-48 w-full overflow-hidden bg-black">
              <img
                src={resolveSrc(photo.src)}
                alt={photo.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              <div className="absolute top-2.5 right-2.5 rounded bg-black/75 p-1.5 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100">
                <Maximize2 className="h-3.5 w-3.5" />
              </div>
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between font-mono-tech text-[10px] text-emerald-300">
                <span>{photo.filename}</span>
                <span className="text-slate-300">{photo.date}</span>
              </div>
            </div>

            <div className="p-4">
              <h3 className="text-sm font-semibold text-white">{photo.title}</h3>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                <MapPin className="h-3 w-3 text-emerald-400" />
                <span className="truncate">{photo.sector}</span>
              </div>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
                {photo.description}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Lightbox Modal */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPhotoId(null)}
        >
          <div
            className="lab-panel max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="font-mono-tech text-xs text-emerald-400">
                {activePhoto.filename} // {activePhoto.sector}
              </div>
              <button
                onClick={() => setSelectedPhotoId(null)}
                className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid lg:grid-cols-12">
              <div className="bg-black lg:col-span-8">
                <img
                  src={resolveSrc(activePhoto.src)}
                  alt={activePhoto.title}
                  className="max-h-[70vh] w-full object-contain"
                />
              </div>
              <div className="flex flex-col justify-between p-5 lg:col-span-4">
                <div>
                  <h3 className="font-display text-xl font-bold tracking-wide text-white uppercase">
                    {activePhoto.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {activePhoto.description}
                  </p>

                  <div className="mt-5 space-y-2 border-t border-slate-800 pt-4 font-mono-tech text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Дата: {activePhoto.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Сектор: {activePhoto.sector}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Camera className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Автор: {activePhoto.photographer}</span>
                    </div>
                  </div>
                </div>

                {activePhoto.linkedPersonId && (
                  <button
                    onClick={() => {
                      const pid = activePhoto.linkedPersonId!;
                      setSelectedPhotoId(null);
                      onOpenPerson(pid);
                    }}
                    className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-emerald-600 px-4 py-2.5 font-mono-tech text-xs font-semibold text-white uppercase hover:bg-emerald-500"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>Перейти к личному делу</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
