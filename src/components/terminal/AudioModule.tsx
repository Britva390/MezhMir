import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Radio,
  MapPin,
  User,
  FileAudio,
  Lock,
  Unlock,
} from 'lucide-react';
import { AudioLog, TERMINAL_CONFIG } from '../../config/terminalData';
import { tapeSynth } from '../../utils/tapeSynth';
import { SectionLockGate } from './SectionLockGate';
import { ScrambleText } from './ScrambleText';

interface AudioModuleProps {
  logs: AudioLog[];
  selectedId: string;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onSelectLog: (id: string) => void;
  onOpenPerson: (personId: string) => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function AudioModule({
  logs,
  selectedId,
  isUnlocked,
  onUnlock,
  onLock,
  onSelectLog,
  onOpenPerson,
}: AudioModuleProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'staff' | 'mutants' | 'speech'>('all');
  const filteredLogs = logs.filter((l) => {
    if (filterMode === 'staff') return l.code.startsWith('STF-');
    if (filterMode === 'mutants') return l.code.startsWith('BIO-');
    if (filterMode === 'speech') return !l.code.startsWith('BIO-') && !l.code.startsWith('STF-');
    return true;
  });
  const activeLog = logs.find((l) => l.id === selectedId) ?? filteredLogs[0] ?? logs[0];
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(activeLog?.durationSec ?? 45);
  const [volume, setVolume] = useState(0.6);
  const [muted, setMuted] = useState(false);
  const [spectrumTick, setSpectrumTick] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setSpectrumTick((t) => (t + 1) % 10000);
    }, 90);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const deckRef = useRef<HTMLDivElement | null>(null);
  const synthTimerRef = useRef<number | null>(null);

  const hasRealAudio = Boolean(activeLog?.audioUrl?.trim());

  const stopAll = () => {
    setIsPlaying(false);
    tapeSynth.stopTapeAmbience();
    if (synthTimerRef.current !== null) {
      clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
  };

  useEffect(() => {
    stopAll();
    setCurrentTime(0);
    setDuration(activeLog?.durationSec ?? 45);
    return () => {
      stopAll();
    };
  }, [activeLog?.id, isUnlocked]);

  useEffect(() => {
    const effective = muted ? 0 : volume;
    tapeSynth.setVolume(effective);
    if (audioRef.current) {
      audioRef.current.volume = effective;
    }
  }, [volume, muted]);

  if (!isUnlocked) {
    return (
      <SectionLockGate
        title="Архив аудиозаписей и допросов"
        subtitle="Закрытый звуковой фонд спецблока. Требуется отдельный ключ доступа."
        badge="АУДИОАРХИВ // СЕКРЕТНО"
        sectionKey="audio"
        targetKey="AUDIO"
        expectedPasswords={TERMINAL_CONFIG.passwords.audio}
        hintCode={TERMINAL_CONFIG.passwords.audio[0] ?? ''}
        onUnlock={onUnlock}
      />
    );
  }

  const togglePlay = () => {
    if (!activeLog) return;

    if (isPlaying) {
      stopAll();
      tapeSynth.playClick(380);
      return;
    }

    setIsPlaying(true);

    if (hasRealAudio && audioRef.current) {
      tapeSynth.playClick(540);
      audioRef.current.currentTime = currentTime;
      void audioRef.current.play();
    } else {
      tapeSynth.startTapeAmbience(muted ? 0 : volume);
      synthTimerRef.current = window.setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + 0.25;
          if (next >= activeLog.durationSec) {
            stopAll();
            return 0;
          }
          return next;
        });
      }, 250);
    }
  };

  const handleSeek = (newTime: number) => {
    setCurrentTime(newTime);
    if (hasRealAudio && audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const resolveAudioSrc = (path: string) =>
    path.startsWith('http') || path.startsWith('/')
      ? path
      : `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;

  const activeLineIndex = activeLog
    ? activeLog.transcript.reduce(
        (acc, line, idx) => (currentTime >= line.time ? idx : acc),
        0
      )
    : 0;

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-[#0a0f14] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
          <Unlock className="h-3.5 w-3.5" />
          <span>АУДИОАРХИВ РАСШИФРОВАН ({logs.length} ЗАП.)</span>
        </div>
        <button
          onClick={() => {
            stopAll();
            onLock();
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
        >
          <Lock className="h-3 w-3" />
          <span>Закрыть аудиоархив</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `Все записи (${logs.length})` },
              {
                id: 'staff',
                label: `Персонал (${logs.filter((l) => l.code.startsWith('STF-')).length})`,
              },
              {
                id: 'mutants',
                label: `Мутанты и опыты (${logs.filter((l) => l.code.startsWith('BIO-')).length})`,
              },
              {
                id: 'speech',
                label: `События и радио (${logs.filter((l) => !l.code.startsWith('BIO-') && !l.code.startsWith('STF-')).length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterMode(tab.id)}
              className={`cursor-pointer rounded border px-3 py-1.5 font-mono-tech text-[11px] transition-colors ${
                filterMode === tab.id
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Playlist */}
        <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1 lg:col-span-5 lg:max-h-[680px]">
          {filteredLogs.map((log) => {
            const selected = activeLog?.id === log.id;
            return (
              <button
                key={log.id}
                onClick={() => {
                  onSelectLog(log.id);
                  if (window.innerWidth < 1024) {
                    setTimeout(() => {
                      deckRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }, 50);
                  }
                }}
                className={`w-full cursor-pointer rounded border p-3.5 text-left transition-all ${
                  selected
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-slate-800 bg-[#0a0f14] hover:border-slate-700 hover:bg-[#0e151c]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[11px] font-bold text-emerald-400">
                    {log.code}
                  </span>
                  <span className="font-mono-tech text-[10px] text-slate-400">
                    {formatTime(log.durationSec)} · {log.signalQuality}
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-white">{log.title}</div>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                  <span className="truncate">{log.speaker}</span>
                  <span className="font-mono-tech shrink-0 text-[10px] text-slate-500">
                    {log.date}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Tape Deck & Transcript */}
        {activeLog && (
          <div
            ref={deckRef}
            className="scroll-mt-28 rounded border border-slate-800 bg-[#0a0f14] p-4 sm:p-6 lg:col-span-7"
          >
            {hasRealAudio && (
              <audio
                ref={audioRef}
                src={resolveAudioSrc(activeLog.audioUrl)}
                onLoadedMetadata={() => {
                  if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
                    setDuration(audioRef.current.duration);
                  }
                }}
                onTimeUpdate={() => {
                  if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
              />
            )}

            <div className="border-b border-slate-800 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech inline-flex items-center gap-1.5 text-xs text-emerald-400">
                  <Radio className="h-3.5 w-3.5" />
                  <span>
                    {activeLog.code} // {activeLog.signalQuality}
                  </span>
                </span>
                <span className="font-mono-tech text-xs text-slate-400">{activeLog.date}</span>
              </div>

              <h3 className="font-display mt-2 text-2xl font-bold tracking-wide text-white uppercase">
                <ScrambleText text={activeLog.title} durationMs={420} />
              </h3>

              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{activeLog.speaker}</span>
                </span>
                <span className="flex items-center gap-1.5 text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{activeLog.location}</span>
                </span>
                {activeLog.speakerId && (
                  <button
                    onClick={() => onOpenPerson(activeLog.speakerId!)}
                    className="cursor-pointer font-mono-tech text-[11px] text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
                  >
                    Открыть досье
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5 rounded border border-slate-800 bg-black/55 p-4">
              <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px]">
                <span
                  className={`inline-flex items-center gap-1.5 font-bold uppercase ${
                    isPlaying ? 'text-red-400' : 'text-slate-500'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isPlaying ? 'animate-pulse bg-red-500 shadow-[0_0_8px_#ef4444]' : 'bg-slate-600'
                    }`}
                  />
                  {isPlaying ? 'REC ● ВОСПРОИЗВЕДЕНИЕ СИГНАЛА' : 'ОЖИДАНИЕ КАНАЛА'}
                </span>
                <span className="text-slate-500">44.1 kHz // МОНО-ЛЕНТА</span>
              </div>
              <div className="mb-4 flex h-14 items-end justify-between gap-1 overflow-hidden rounded border border-slate-800/80 bg-[#05080b] px-3 py-2">
                {Array.from({ length: 36 }).map((_, idx) => {
                  const seed = ((idx * 17 + activeLog.title.length * 7) % 10) / 10;
                  const activeBar = (idx / 36) * 100 <= progressPct;
                  const phase = spectrumTick * 0.45 + currentTime * 6;
                  const wave =
                    (Math.sin(phase + idx * 0.55) * 0.5 + 0.5) * 0.65 +
                    (Math.cos(phase * 1.3 - idx * 0.3) * 0.5 + 0.5) * 0.35;
                  const dynamicHeight = isPlaying
                    ? 16 + Math.round(wave * 78)
                    : 14 + Math.round(seed * 42);
                  return (
                    <div
                      key={idx}
                      className={`w-full rounded-sm transition-all duration-100 ${
                        isPlaying
                          ? activeBar
                            ? 'bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.5)]'
                            : 'bg-emerald-500/45'
                          : activeBar
                            ? 'bg-emerald-400'
                            : 'bg-slate-700/70'
                      }`}
                      style={{ height: `${dynamicHeight}%` }}
                    />
                  );
                })}
              </div>

              <div className="mb-3">
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={0.25}
                  value={currentTime}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-emerald-500"
                />
                <div className="mt-1 flex justify-between font-mono-tech text-[11px] text-slate-400">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={togglePlay}
                    className="inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-4 py-2 font-mono-tech text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-emerald-500"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="h-4 w-4" />
                        <span>Пауза</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        <span>Воспроизвести</span>
                      </>
                    )}
                  </button>

                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-slate-400">
                    <FileAudio className="h-3.5 w-3.5 text-slate-500" />
                    <span>
                      {hasRealAudio ? 'Аудиофайл (.mp3/.wav)' : 'Эмуляция ленты + стенограмма'}
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setMuted((m) => !m)}
                    className="cursor-pointer p-1.5 text-slate-400 hover:text-white"
                    aria-label="Звук"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(e) => {
                      setMuted(false);
                      setVolume(Number(e.target.value));
                    }}
                    className="w-20 cursor-pointer accent-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5">
              <div className="font-mono-tech mb-2.5 text-xs font-semibold text-emerald-400 uppercase">
                Стенограмма (клик по строке — перемотка)
              </div>
              <div className="max-h-96 space-y-1.5 overflow-y-auto rounded border border-slate-800 bg-black/30 p-3.5">
                {activeLog.transcript.map((line, idx) => {
                  const isCurrent = isPlaying && idx === activeLineIndex;
                  return (
                    <button
                      key={`${line.time}-${idx}`}
                      onClick={() => handleSeek(line.time)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded px-2.5 py-2 text-left text-sm transition-colors ${
                        isCurrent
                          ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="font-mono-tech mt-0.5 shrink-0 text-xs text-emerald-400">
                        [{formatTime(line.time)}]
                      </span>
                      <span className="leading-relaxed">{line.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
