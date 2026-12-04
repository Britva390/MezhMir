import { Check, Palette, Snowflake, Sun, Moon, Monitor, Sparkles, X } from 'lucide-react';
import { PDA_THEMES, PdaThemeId } from '../../utils/pdaTheme';
import { tapeSynth } from '../../utils/tapeSynth';

interface ThemePickerModalProps {
  open: boolean;
  currentTheme: PdaThemeId;
  onSelectTheme: (theme: PdaThemeId) => void;
  onClose: () => void;
}

export function ThemePickerModal({
  open,
  currentTheme,
  onSelectTheme,
  onClose,
}: ThemePickerModalProps) {
  if (!open) return null;

  const renderIcon = (id: PdaThemeId) => {
    switch (id) {
      case 'newyear':
        return <Snowflake className="h-4 w-4 text-sky-300" />;
      case 'white':
        return <Sun className="h-4 w-4 text-emerald-600" />;
      case 'oled':
        return <Moon className="h-4 w-4 text-slate-300" />;
      case 'standard':
        return <Monitor className="h-4 w-4 text-emerald-400" />;
      default:
        return <Sparkles className="h-4 w-4 text-amber-300" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#0a0f14] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-black/40 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Palette className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-base font-bold text-white uppercase sm:text-lg">
                Оформление и стиль устройства КПК
              </h2>
              <p className="font-mono-tech text-[10px] text-slate-400">
                Выбранная тема сохраняется локально на вашем устройстве
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-400 hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Themes Grid */}
        <div className="grid gap-3 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5">
          {PDA_THEMES.map((theme) => {
            const active = currentTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  tapeSynth.playTabSwitch();
                  onSelectTheme(theme.id);
                }}
                className={`group flex cursor-pointer flex-col justify-between rounded-md border p-3.5 text-left transition-all ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/50'
                    : 'border-slate-800 bg-black/45 hover:border-slate-600 hover:bg-black/65'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {renderIcon(theme.id)}
                      <span className="font-display text-sm font-bold text-white uppercase">
                        {theme.name}
                      </span>
                    </div>
                    {active ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950 uppercase">
                        <Check className="h-3 w-3" />
                        <span>Выбрана</span>
                      </span>
                    ) : (
                      <span className="rounded border border-slate-700 bg-black/50 px-1.5 py-0.5 font-mono-tech text-[9px] text-slate-400">
                        {theme.tag}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {theme.description}
                  </p>
                </div>

                {/* Mini Preview Strip */}
                <div
                  style={{
                    backgroundColor: theme.previewBg,
                    borderColor: theme.previewAccent,
                  }}
                  className="mt-3 flex items-center justify-between rounded border px-2.5 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: theme.previewAccent }}
                      className="h-2.5 w-2.5 rounded-full"
                    />
                    <span
                      style={{ color: theme.previewText }}
                      className="font-mono-tech text-[10px] font-semibold"
                    >
                      АРМ-04 // PREVIEW
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span
                      style={{ backgroundColor: theme.previewPanel }}
                      className="h-3 w-5 rounded border border-slate-500/40"
                    />
                    <span
                      style={{ backgroundColor: theme.previewAccent }}
                      className="h-3 w-3 rounded"
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
