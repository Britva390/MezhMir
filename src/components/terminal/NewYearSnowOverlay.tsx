import { useEffect, useMemo, useState } from 'react';
import { getSavedPdaTheme, PdaThemeId } from '../../utils/pdaTheme';

export function NewYearSnowOverlay() {
  const [theme, setTheme] = useState<PdaThemeId>(() => getSavedPdaTheme());

  useEffect(() => {
    const onTheme = (e: Event) => {
      const detail = (e as CustomEvent<PdaThemeId>).detail;
      setTheme(detail || getSavedPdaTheme());
    };
    window.addEventListener('stag-theme-change', onTheme);
    return () => window.removeEventListener('stag-theme-change', onTheme);
  }, []);

  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37 + (i % 5) * 9) % 100}%`,
        delay: `${((i * 1.37) % 8).toFixed(2)}s`,
        duration: `${(7 + (i % 6) * 1.6).toFixed(2)}s`,
        size: i % 3 === 0 ? 5 : i % 2 === 0 ? 4 : 3,
        opacity: i % 3 === 0 ? 0.75 : 0.45,
      })),
    []
  );

  if (theme !== 'newyear') return null;

  return (
    <>
      {/* Тонкая новогодняя гирлянда вверху экрана */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-around overflow-hidden px-2">
        {Array.from({ length: 22 }, (_, i) => {
          const colors = ['#38bdf8', '#facc15', '#f87171', '#34d399'];
          const color = colors[i % colors.length];
          return (
            <span
              key={i}
              style={{
                backgroundColor: color,
                boxShadow: `0 0 8px ${color}`,
                animationDelay: `${(i % 4) * 0.4}s`,
              }}
              className="h-2 w-1.5 animate-pulse rounded-b-full opacity-85"
            />
          );
        })}
      </div>

      {/* Снежинки */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {flakes.map((f) => (
          <span
            key={f.id}
            style={{
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              animationDelay: f.delay,
              animationDuration: f.duration,
            }}
            className="ny-snowflake absolute -top-3 rounded-full bg-sky-100 shadow-[0_0_6px_rgba(186,230,253,0.85)]"
          />
        ))}
      </div>
    </>
  );
}
