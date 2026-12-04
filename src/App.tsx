import { useEffect } from 'react';
import { LockScreen } from './components/terminal/LockScreen';
import { DesktopOS } from './components/terminal/DesktopOS';
import { AuthScreen } from './components/terminal/AuthScreen';
import { BannedScreen } from './components/terminal/BannedScreen';
import { MaintenanceScreen } from './components/terminal/MaintenanceScreen';
import { NewYearSnowOverlay } from './components/terminal/NewYearSnowOverlay';
import { TERMINAL_CONFIG } from './config/terminalData';
import { PlayerAuthProvider, usePlayerAuth } from './context/PlayerAuthContext';
import { initPdaTheme } from './utils/pdaTheme';

function TerminalAppInner() {
  const { profile, accessBan, siteSettings, loading, logout } = usePlayerAuth();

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

  const isTerminalOpen =
    !TERMINAL_CONFIG.requirePasswords ||
    profile.role === 'admin' ||
    profile.unlockedState.terminal;

  if (!isTerminalOpen) {
    return (
      <LockScreen
        onUnlock={() => {
          // Состояние terminal уже обновлено внутри verifyUnlock()
        }}
      />
    );
  }

  return <DesktopOS />;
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
