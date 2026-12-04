import { useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  ShieldAlert,
  StickyNote,
  Terminal,
  ShieldCheck,
} from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { tapeSynth } from '../../utils/tapeSynth';
import { CascadeCompleteResult, HackCascadeRunner } from './games/HackCascadeRunner';
import { HACK_GAMES_CATALOG, HackGameId } from './games/types';

interface SectionLockGateProps {
  title: string;
  subtitle: string;
  badge: string;
  sectionKey: 'audio' | 'photos' | 'staff' | 'patients' | 'special' | 'island' | 'stashes';
  targetKey?: string;
  expectedPasswords: string[];
  hintCode: string;
  onUnlock: () => void;
}

function pickSectionGames(count: number): HackGameId[] {
  return HACK_GAMES_CATALOG.map((g) => g.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, count);
}

export function SectionLockGate({
  title,
  subtitle,
  badge,
  sectionKey,
  targetKey,
  expectedPasswords,
  hintCode,
  onUnlock,
}: SectionLockGateProps) {
  const { verifyUnlock, flagCmdHackerFail, unlockSectionByHack } = usePlayerAuth();
  const [input, setInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const [checking, setChecking] = useState(false);

  const [hackMode, setHackMode] = useState(false);
  const [hackGames, setHackGames] = useState<HackGameId[]>([]);
  const stageCount = sectionKey === 'special' ? 4 : 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setChecking(true);
    try {
      const res = await verifyUnlock({
        scope: 'section',
        targetId: sectionKey,
        enteredPassword: input,
        logTargetKey: targetKey ?? badge,
        fallbackAllowedPasswords: expectedPasswords,
      });
      if (res.ok) {
        setError('');
        onUnlock();
        return;
      }

      setError(
        res.rateLimited
          ? `[ЗАЩИТА] ${res.error}`
          : '[ERR 403] ОТКАЗАНО В ДОСТУПЕ: НЕВЕРНЫЙ КЛЮЧ РАЗДЕЛА.'
      );
      setShaking(true);
      setTimeout(() => setShaking(false), 380);
    } finally {
      setChecking(false);
    }
  };

  const startSectionHack = () => {
    tapeSynth.playTabSwitch();
    setHackGames(pickSectionGames(stageCount));
    setHackMode(true);
  };

  const handleCascadeComplete = async (res: CascadeCompleteResult) => {
    await unlockSectionByHack(sectionKey, {
      perfect: res.perfect,
      isGhost: false,
    });
    setHackMode(false);
    onUnlock();
  };

  if (hackMode) {
    return (
      <div className="mx-auto my-4 max-w-4xl">
        <HackCascadeRunner
          title={`CMD // ВЗЛОМ СЕКТОРА: ${title.toUpperCase()} (${stageCount} ПРОТОКОЛА)`}
          subtitle={`Обход криптозащиты ${badge}. Чистое прохождение снижает розыск S.T.A.G. на −25%.`}
          gameIds={hackGames}
          onStageFail={(reason) => {
            void flagCmdHackerFail(`[${sectionKey.toUpperCase()}] ${reason}`);
          }}
          onComplete={handleCascadeComplete}
          onAbort={() => {
            tapeSynth.playClick(420);
            setHackMode(false);
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`mx-auto my-4 max-w-lg rounded-md border border-slate-800 bg-[#0a0f14] p-6 shadow-xl ${
        shaking ? 'animate-shake' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="font-mono-tech text-[10px] tracking-[0.2em] text-amber-400 uppercase">
            {badge} // ТРЕБУЕТСЯ ОТДЕЛЬНЫЙ КЛЮЧ
          </span>
          <h3 className="font-display mt-1 text-xl font-bold tracking-wide text-white uppercase sm:text-2xl">
            {title}
          </h3>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-red-500/40 bg-red-500/10 text-red-400">
          <Lock className="h-5 w-5" />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <div className="relative">
          <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-emerald-400" />
          <input
            type={showPass ? 'text' : 'password'}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (error) setError('');
            }}
            placeholder="Введите пароль доступа к разделу..."
            autoComplete="off"
            className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-3 pr-10 pl-10 text-xs tracking-wider text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer p-1 text-slate-500 hover:text-slate-200"
          >
            {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={checking}
          className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-emerald-600 px-4 py-2.5 text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-emerald-500 disabled:opacity-60"
        >
          <Lock className="h-3.5 w-3.5" />
          <span>{checking ? 'ПРОВЕРКА...' : 'Разблокировать раздел'}</span>
        </button>
      </form>

      {/* Emergency Multi-Game Hack Option */}
      <div className="mt-5 border-t border-slate-800 pt-4">
        <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px]">
          <span className="font-bold text-amber-400 uppercase">
            Нет пароля? Аварийный взлом ({stageCount} задачи)
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <ShieldCheck className="h-3 w-3" />
            −25% S.T.A.G. при 0 сбоев
          </span>
        </div>

        <button
          type="button"
          onClick={startSectionHack}
          className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-amber-500/45 bg-amber-500/10 px-4 py-2.5 text-xs font-bold tracking-wider text-amber-200 uppercase transition-colors hover:bg-amber-500/20"
        >
          <Terminal className="h-4 w-4" />
          <span>Запустить каскадный взлом ({stageCount} протокола)</span>
        </button>

        <p className="mt-1.5 text-center font-mono-tech text-[10px] text-slate-500">
          Внимание: сбой на любой из {stageCount} игр повышает пеленгацию S.T.A.G. (+25%).
        </p>
      </div>

      {TERMINAL_CONFIG.showDemoStickyNote && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-400/25 bg-amber-400/10 px-3 py-2.5 text-xs text-amber-100/85">
          <span className="flex items-center gap-2">
            <StickyNote className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              Тестовый ключ:{' '}
              <code className="font-mono-tech rounded bg-black/40 px-1.5 py-0.5 font-bold text-amber-200">
                {hintCode}
              </code>
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setInput(hintCode);
              setError('');
            }}
            className="cursor-pointer rounded border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 font-mono-tech text-[10px] font-semibold text-amber-200 uppercase hover:bg-amber-400/25"
          >
            Подставить
          </button>
        </div>
      )}
    </div>
  );
}
