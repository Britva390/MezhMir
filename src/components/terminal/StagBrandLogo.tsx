import { useEffect, useState } from 'react';
import { getSavedPdaTheme, PdaThemeId } from '../../utils/pdaTheme';

interface StagBrandLogoProps {
  className?: string;
}

export function StagBrandLogo({ className = 'h-7 w-auto' }: StagBrandLogoProps) {
  const [theme, setTheme] = useState<PdaThemeId>(() => getSavedPdaTheme());

  useEffect(() => {
    const onTheme = (e: Event) => {
      const detail = (e as CustomEvent<PdaThemeId>).detail;
      setTheme(detail || getSavedPdaTheme());
    };
    window.addEventListener('stag-theme-change', onTheme);
    return () => window.removeEventListener('stag-theme-change', onTheme);
  }, []);

  const file =
    theme === 'white' ? 'images/stag-logo-light.png' : 'images/stag-logo-dark.png';
  const src = `${import.meta.env.BASE_URL}${file}`;

  return (
    <img
      src={src}
      alt="S.T.A.G. INDUSTRIES"
      draggable={false}
      className={`select-none object-contain ${
        theme === 'white'
          ? ''
          : 'drop-shadow-[0_0_8px_rgba(255,255,255,0.16)]'
      } ${className}`}
    />
  );
}
