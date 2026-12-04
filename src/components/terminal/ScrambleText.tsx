import { useEffect, useState } from 'react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=/<>';

interface ScrambleTextProps {
  text: string;
  durationMs?: number;
  className?: string;
}

export function ScrambleText({
  text,
  durationMs = 420,
  className = '',
}: ScrambleTextProps) {
  const [rendered, setRendered] = useState(text);

  useEffect(() => {
    if (!text) {
      setRendered('');
      return;
    }

    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const lockedCount = Math.floor(progress * text.length);

      let out = '';
      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (i < lockedCount || ch === ' ' || ch === '—' || ch === '«' || ch === '»') {
          out += ch;
        } else {
          out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }

      setRendered(out);

      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        setRendered(text);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [text, durationMs]);

  return <span className={className}>{rendered}</span>;
}
