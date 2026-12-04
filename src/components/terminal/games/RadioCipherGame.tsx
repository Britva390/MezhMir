import { useEffect, useMemo, useState } from 'react';
import { Check, Radio, ShieldAlert, Timer, Volume2 } from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';
import { HackGameProps } from './types';

const RUS_ALPHA = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const TIME_LIMIT_SEC = 90;

const CODEWORDS = [
  'БУНКЕР',
  'КАРАНТИН',
  'ГОРИЗОНТ',
  'КОРДОН',
  'ШТАММ',
  'РЕАКТОР',
  'ПЕРИМЕТР',
  'АВАНПОСТ',
  'ИЗОЛЯТОР',
  'РАДИОУЗЕЛ',
];

const MORSE_DIGITS: Record<number, string> = {
  2: '..---',
  3: '...--',
  4: '....-',
  5: '.....',
  6: '-....',
  7: '--...',
};

function caesarShift(word: string, shift: number): string {
  const n = RUS_ALPHA.length;
  return word
    .split('')
    .map((ch) => {
      const idx = RUS_ALPHA.indexOf(ch);
      if (idx === -1) return ch;
      return RUS_ALPHA[(idx + shift + n * 4) % n];
    })
    .join('');
}

export function RadioCipherGame({ onWin, onFail }: HackGameProps) {
  const [puzzle] = useState(() => {
    const targetWord = CODEWORDS[Math.floor(Math.random() * CODEWORDS.length)];
    const shift = 2 + Math.floor(Math.random() * 6); // 2..7
    const encrypted = caesarShift(targetWord, shift);
    return { targetWord, shift, encrypted };
  });

  const [sliderShift, setSliderShift] = useState(0);
  const [answerInput, setAnswerInput] = useState('');
  const [wrongMsg, setWrongMsg] = useState('');
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SEC);
  const [finished, setFinished] = useState<'win' | 'fail' | null>(null);
  const [beaconLit, setBeaconLit] = useState(false);

  const morseCode = MORSE_DIGITS[puzzle.shift];

  // Визуальное мигание маяка Морзе в цикле
  useEffect(() => {
    if (finished) return;
    const units: boolean[] = [];
    for (const sym of morseCode) {
      if (sym === '.') {
        units.push(true, false);
      } else {
        units.push(true, true, true, false);
      }
    }
    units.push(false, false, false, false);

    let step = 0;
    const id = window.setInterval(() => {
      setBeaconLit(units[step % units.length]);
      step += 1;
    }, 220);
    return () => window.clearInterval(id);
  }, [morseCode, finished]);

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          setFinished('fail');
          tapeSynth.playAlertBeep();
          onFail('РАДИОШИФР: время перехвата истекло.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finished, onFail]);

  const decodedPreview = useMemo(
    () => caesarShift(puzzle.encrypted, -sliderShift),
    [puzzle.encrypted, sliderShift]
  );

  const playMorseSound = () => {
    let delay = 0;
    for (const sym of morseCode) {
      window.setTimeout(() => {
        tapeSynth.playClick(sym === '.' ? 940 : 620);
      }, delay);
      delay += sym === '.' ? 180 : 340;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (finished) return;
    const clean = answerInput.trim().toUpperCase();
    if (clean === puzzle.targetWord) {
      setFinished('win');
      tapeSynth.playTabSwitch();
      window.setTimeout(onWin, 500);
      return;
    }
    tapeSynth.playAlertBeep();
    setWrongMsg('Неверный позывной! Сверьте ключ Морзе и сдвиг на диске Цезаря.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/30 bg-black/55 px-3.5 py-2.5 font-mono-tech text-xs">
        <div className="flex items-center gap-2 text-emerald-300">
          <Radio className="h-4 w-4" />
          <span className="font-bold uppercase">MOD-06 // Перехват радиошифра S.T.A.G.</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 font-bold ${
            timeLeft <= 20 ? 'animate-pulse text-red-400' : 'text-amber-300'
          }`}
        >
          <Timer className="h-3.5 w-3.5" />
          {timeLeft}с
        </span>
      </div>

      <p className="font-mono-tech text-[11px] text-slate-400">
        1) Определите <strong className="text-amber-300">число сдвига (2–7)</strong> по мигающему
        маяку Морзе. 2) Выставьте этот сдвиг на крипто-диске Цезаря, чтобы прочесть позывной, и
        введите его в поле подтверждения.
      </p>

      <div className="grid gap-4 md:grid-cols-12">
        {/* Morse Beacon */}
        <div className="space-y-3 rounded border border-slate-800 bg-[#05080b] p-3.5 md:col-span-5">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[10px] text-slate-400 uppercase">
              Маяк перехвата (Морзе)
            </span>
            <button
              type="button"
              onClick={playMorseSound}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-emerald-300 hover:bg-emerald-500/20"
            >
              <Volume2 className="h-3 w-3" />
              <span>Звук</span>
            </button>
          </div>

          <div className="flex items-center gap-3 rounded border border-slate-800 bg-black/70 p-3">
            <div
              className={`h-8 w-8 shrink-0 rounded-full border transition-all duration-75 ${
                beaconLit
                  ? 'border-amber-300 bg-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.9)]'
                  : 'border-slate-700 bg-slate-900'
              }`}
            />
            <div>
              <div className="font-mono-tech text-xs font-bold tracking-[0.22em] text-amber-200">
                {morseCode}
              </div>
              <div className="font-mono-tech text-[10px] text-slate-500">
                Сигнал ключа сдвига (1 цифра)
              </div>
            </div>
          </div>

          <div className="rounded border border-slate-800/80 bg-black/45 p-2.5">
            <div className="font-mono-tech mb-1.5 text-[10px] text-slate-500 uppercase">
              Таблица Морзе (цифры)
            </div>
            <div className="grid grid-cols-3 gap-1 font-mono-tech text-[10px] text-slate-300">
              {Object.entries(MORSE_DIGITS).map(([digit, code]) => (
                <div
                  key={digit}
                  className="flex items-center justify-between rounded bg-slate-900/80 px-2 py-1"
                >
                  <span className="font-bold text-amber-300">{digit}</span>
                  <span className="text-slate-400">{code}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Caesar Decoder & Submit */}
        <div className="space-y-3 rounded border border-slate-800 bg-[#05080b] p-3.5 md:col-span-7">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Перехваченное слово (шифр Цезаря)
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded border border-red-500/30 bg-red-950/15 p-2.5">
              <div className="font-mono-tech text-[9px] text-red-300 uppercase">ШИФРОТЕКСТ</div>
              <div className="font-mono-tech mt-1 text-lg font-bold tracking-widest text-red-200">
                {puzzle.encrypted}
              </div>
            </div>

            <div className="rounded border border-emerald-500/35 bg-emerald-950/15 p-2.5">
              <div className="font-mono-tech text-[9px] text-emerald-300 uppercase">
                ДЕКОДЕР (СДВИГ −{sliderShift})
              </div>
              <div className="font-mono-tech mt-1 text-lg font-bold tracking-widest text-emerald-200">
                {decodedPreview}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between font-mono-tech text-[11px]">
              <span className="text-slate-400">Поворот диска Цезаря:</span>
              <span className="font-bold text-amber-300">Сдвиг: {sliderShift}</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={sliderShift}
              disabled={Boolean(finished)}
              onChange={(e) => {
                tapeSynth.playClick(720);
                setSliderShift(Number(e.target.value));
              }}
              className="h-2 w-full cursor-pointer accent-emerald-500"
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-2 pt-1">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={answerInput}
                onChange={(e) => {
                  setAnswerInput(e.target.value);
                  if (wrongMsg) setWrongMsg('');
                }}
                placeholder="Введите расшифрованный позывной..."
                className="font-mono-tech min-w-[180px] flex-1 rounded border border-slate-700 bg-black/75 px-3 py-2 text-xs tracking-wider text-emerald-200 uppercase placeholder:normal-case placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={Boolean(finished) || !answerInput.trim()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-4 py-2 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500 disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Подтвердить</span>
              </button>
            </div>
            {wrongMsg && (
              <div className="flex items-center gap-1.5 font-mono-tech text-[11px] text-red-300">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>{wrongMsg}</span>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
