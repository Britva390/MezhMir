import { useEffect, useMemo, useState } from 'react';
import { Activity, Cpu, Radar, ShieldCheck, Wifi } from 'lucide-react';

interface PdaTelemetryWidgetProps {
  tracePercent: number;
  onOpenDiagnostics: () => void;
}

export function PdaTelemetryWidget({
  tracePercent,
  onOpenDiagnostics,
}: PdaTelemetryWidgetProps) {
  const [phase, setPhase] = useState(0);
  const [pingMs, setPingMs] = useState(21);

  useEffect(() => {
    const t = window.setInterval(() => {
      setPhase((p) => (p + 1) % 360);
      if (Math.random() < 0.35) {
        const base = tracePercent >= 75 ? 42 : 18;
        setPingMs(base + Math.floor(Math.random() * 17));
      }
    }, 110);
    return () => window.clearInterval(t);
  }, [tracePercent]);

  const wavePoints = useMemo(() => {
    const pts: string[] = [];
    const amp = tracePercent >= 75 ? 10 : tracePercent > 0 ? 7.5 : 5;
    for (let x = 0; x <= 180; x += 6) {
      const noise = tracePercent >= 50 ? Math.sin(x * 0.7 + phase * 0.4) * 2.5 : 0;
      const y =
        16 +
        Math.sin((x + phase * 3) * 0.08) * amp +
        Math.cos((x - phase * 2) * 0.04) * 2.2 +
        noise;
      pts.push(`${x},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [phase, tracePercent]);

  const isAlert = tracePercent >= 75;
  const isWarn = tracePercent > 0 && tracePercent < 75;
  const strokeColor = isAlert ? '#f87171' : isWarn ? '#fbbf24' : '#34d399';

  return (
    <div className="mt-4 rounded-md border border-slate-800 bg-[#0a0f14] p-3">
      <div className="mb-2.5 flex items-center justify-between border-b border-slate-800 pb-2 font-mono-tech text-[10px] tracking-wider text-slate-400 uppercase">
        <span className="flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5 text-emerald-400" />
          <span>Телеметрия КПК</span>
        </span>
        <span className="flex items-center gap-1 text-emerald-400">
          <Wifi className="h-3 w-3" />
          <span>{pingMs}ms</span>
        </span>
      </div>

      {/* Live Radar + Signal Wave Row */}
      <div className="flex items-center gap-3">
        {/* Mini SVG Radar */}
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-slate-800 bg-black/75">
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
            <circle cx="32" cy="32" r="18" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
            <circle cx="32" cy="32" r="8" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
            <line x1="32" y1="2" x2="32" y2="62" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
            <line x1="2" y1="32" x2="62" y2="32" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
            {/* Sweep Line */}
            <g style={{ transform: `rotate(${phase * 4}deg)`, transformOrigin: '32px 32px' }}>
              <path
                d="M32 32 L32 4 A28 28 0 0 1 54 15 Z"
                fill={
                  isAlert
                    ? 'rgba(239,68,68,0.28)'
                    : isWarn
                      ? 'rgba(245,158,11,0.24)'
                      : 'rgba(16,185,129,0.22)'
                }
              />
              <line x1="32" y1="32" x2="32" y2="4" stroke={strokeColor} strokeWidth="1.5" />
            </g>
            {/* Target Blip when S.T.A.G. trace > 0 */}
            {tracePercent > 0 && (
              <circle
                cx={tracePercent >= 100 ? 32 : 43}
                cy={tracePercent >= 100 ? 32 : 20}
                r={tracePercent >= 100 ? 3.5 : 2.6}
                fill={isAlert ? '#ef4444' : '#f59e0b'}
              />
            )}
          </svg>
        </div>

        {/* Live Signal Oscilloscope */}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-[9px] uppercase">
            <span className={isAlert ? 'text-red-300' : isWarn ? 'text-amber-300' : 'text-emerald-300'}>
              {tracePercent >= 100
                ? 'ПЕРЕХВАТ S.T.A.G.!'
                : tracePercent > 0
                  ? `ПЕЛЕНГ: ${tracePercent}%`
                  : 'КАНАЛ ЧИСТ'}
            </span>
            <span className="text-slate-500">AES-256</span>
          </div>
          <svg
            viewBox="0 0 180 32"
            className="h-8 w-full rounded border border-slate-800/80 bg-black/65"
          >
            <polyline
              fill="none"
              stroke={strokeColor}
              strokeWidth="1.6"
              points={wavePoints}
            />
          </svg>
        </div>
      </div>

      {/* Diagnostics Trigger */}
      <button
        type="button"
        onClick={onOpenDiagnostics}
        className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-slate-700 bg-black/45 py-1.5 font-mono-tech text-[10px] font-semibold text-slate-300 uppercase transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
      >
        <Cpu className="h-3.5 w-3.5 text-emerald-400" />
        <span>Диагностика КПК</span>
      </button>

      <div className="mt-2 flex items-center justify-between font-mono-tech text-[9px] text-slate-500">
        <span className="flex items-center gap-1">
          <ShieldCheck className="h-3 w-3 text-emerald-500/80" />
          <span>STAG-OS v2.4</span>
        </span>
        <span className="flex items-center gap-1">
          <Radar className="h-3 w-3 text-cyan-500/80" />
          <span>DEER ISLE</span>
        </span>
      </div>
    </div>
  );
}
