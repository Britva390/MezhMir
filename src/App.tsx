import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { LockScreen } from './components/terminal/LockScreen';
import { AuthScreen } from './components/terminal/AuthScreen';
import { BannedScreen } from './components/terminal/BannedScreen';
import { MaintenanceScreen } from './components/terminal/MaintenanceScreen';
import { NewYearSnowOverlay } from './components/terminal/NewYearSnowOverlay';
import { AccessBootOverlay } from './components/terminal/AccessBootOverlay';
import { CallsignSetupModal } from './components/terminal/CallsignSetupModal';
import { TERMINAL_CONFIG } from './config/terminalConfig';
import { PlayerAuthProvider, usePlayerAuth } from './context/PlayerAuthContext';
import { isAdminRole } from './services/playerAuthService';
import { initPdaTheme } from './utils/pdaTheme';

const DesktopOS = lazy(() =>
  import('./components/terminal/DesktopOS').then((m) => ({ default: m.DesktopOS }))
);

function TerminalAppInner() {
  const { profile, accessBan, siteSettings, loading, logout } = usePlayerAuth();
  const [showBootSplash, setShowBootSplash] = useState(false);
  const hadProfileRef = useRef<boolean>(false);

  const isTerminalOpen =
    Boolean(profile) &&
    (!TERMINAL_CONFIG.requirePasswords ||
      isAdminRole(profile?.role) ||
      Boolean(profile?.unlockedState.terminal));

  // Если игрок/админ только что вошёл в аккаунт (было !profile -> стало profile) и терминал уже открыт — запускаем анимацию загрузки S.T.A.G.
  useEffect(() => {
    if (!hadProfileRef.current && profile && isTerminalOpen && !loading) {
      setShowBootSplash(true);
    }
    if (!profile) {
      setShowBootSplash(false);
    }
    hadProfileRef.current = Boolean(profile);
  }, [profile, isTerminalOpen, loading]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050709] font-mono-tech text-xs text-emerald-400">
        ЗАГРУЗКА ТЕРМИНАЛА АРМ-04 «ГОРИЗОНТ»...
      </div>
    );
  }

  if (accessBan.banned && !isAdminRole(profile?.role)) {
    return (
      <BannedScreen
        ban={accessBan}
        username={profile?.username}
        onLogout={profile ? () => void logout() : undefined}
      />
    );
  }

  if (!profile) {
    return <AuthScreen />;
  }

  if (siteSettings.maintenanceMode && !isAdminRole(profile.role)) {
    return (
      <MaintenanceScreen
        message={siteSettings.maintenanceMessage}
        username={profile.username}
        onLogout={() => void logout()}
      />
    );
  }

  const needsCallsignSetup =
    Boolean(profile?.steamId) && !profile?.callsignSet && !isAdminRole(profile?.role);

  if (!isTerminalOpen) {
    return (
      <>
        <LockScreen
          onUnlock={() => {
            // Анимация проверки/доступа уже отыграла в PasswordCheckOverlay
          }}
        />
        {needsCallsignSetup && <CallsignSetupModal open forced />}
      </>
    );
  }

  return (
    <>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#050709] font-mono-tech text-xs text-emerald-400">
            ИНИЦИАЛИЗАЦИЯ МОДУЛЕЙ АРМ-04 «ГОРИЗОНТ»...
          </div>
        }
      >
        <DesktopOS />
      </Suspense>
      {showBootSplash && !needsCallsignSetup && (
        <AccessBootOverlay
          username={profile.username}
          onComplete={() => setShowBootSplash(false)}
        />
      )}
      {needsCallsignSetup && <CallsignSetupModal open forced />}
    </>
  );
}

export function App() {
  useEffect(() => {
    initPdaTheme();
  }, []);

  return (
    <PlayerAuthProvider>
      <NewYearSnowOverlay />
      <TerminalAppInner />
    </PlayerAuthProvider>
  );
}

export default App;
