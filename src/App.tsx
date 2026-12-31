import { lazy, Suspense, useEffect } from 'react';
import { NewYearSnowOverlay } from './components/terminal/NewYearSnowOverlay';
import { initPdaTheme } from './utils/pdaTheme';

const DesktopOS = lazy(() =>
  import('./components/terminal/DesktopOS').then((m) => ({ default: m.DesktopOS }))
);

export function App() {
  useEffect(() => {
    initPdaTheme();
  }, []);

  return (
    <>
      <NewYearSnowOverlay />
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#050709] font-mono-tech text-xs text-emerald-400">
            ИНИЦИАЛИЗАЦИЯ АРХИВА АРМ-04 «ГОРИЗОНТ»...
          </div>
        }
      >
        <DesktopOS />
      </Suspense>
    </>
  );
}

export default App;
