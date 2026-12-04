import { useEffect, useRef, useState } from 'react';
import { LockScreen } from './components/terminal/LockScreen';
import { DesktopOS } from './components/terminal/DesktopOS';
import { AuthScreen } from './components/terminal/AuthScreen';
import { BannedScreen } from './components/terminal/BannedScreen';
import { MaintenanceScreen } from './components/terminal/MaintenanceScreen';
import { NewYearSnowOverlay } from './components/terminal/NewYearSnowOverlay';
import { AccessBootOverlay } from './components/terminal/AccessBootOverlay';
import { TERMINAL_CONFIG } from './config/terminalData';
import { PlayerAuthProvider, usePlayerAuth } from './context/PlayerAuthContext';
import { initPdaTheme } from './utils/pdaTheme';

function TerminalAppInner() {
  const { profile, accessBan, siteSettings, loading, logout } = usePlayerAuth();
  const [showBootSplash, setShowBootSplash] = useState(false);
  const hadProfileRef = useRef<boolean>(false);

  const isTerminalOpen =
    Boolean(profile) &&
    (!TERMINAL_CONFIG.requirePasswords ||
      profile?.role === 'admin' ||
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

  if (accessBan.banned && profile?.role !== 'admin') {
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

  if (siteSettings.maintenanceMode && profile.role !== 'admin') {
    return (
      <MaintenanceScreen
        message={siteSettings.maintenanceMessage}
        username={profile.username}
        onLogout={() => void logout()}
      />
    );
  }

  if (!isTerminalOpen) {
    return (
      <LockScreen
        onUnlock={() => {
          // Анимация проверки/доступа уже отыграла в PasswordCheckOverlay
        }}
      />
    );
  }

  return (
    <>
      <DesktopOS />
      {showBootSplash && (
        <AccessBootOverlay
          username={profile.username}
          onComplete={() => setShowBootSplash(false)}
        />
      )}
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
