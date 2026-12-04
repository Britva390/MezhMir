import { LockScreen } from './components/terminal/LockScreen';
import { DesktopOS } from './components/terminal/DesktopOS';
import { AuthScreen } from './components/terminal/AuthScreen';
import { TERMINAL_CONFIG } from './config/terminalData';
import { PlayerAuthProvider, usePlayerAuth } from './context/PlayerAuthContext';

function TerminalAppInner() {
  const { profile, loading, updateUnlockState } = usePlayerAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050709] font-mono-tech text-xs text-emerald-400">
        ЗАГРУЗКА ТЕРМИНАЛА АРМ-04 «ГОРИЗОНТ»...
      </div>
    );
  }

  if (!profile) {
    return <AuthScreen />;
  }

  const isTerminalOpen =
    !TERMINAL_CONFIG.requirePasswords ||
    profile.role === 'admin' ||
    profile.unlockedState.terminal;

  if (!isTerminalOpen) {
    return (
      <LockScreen
        onUnlock={() => {
          updateUnlockState((prev) => ({ ...prev, terminal: true }));
        }}
      />
    );
  }

  return <DesktopOS />;
}

export function App() {
  return (
    <PlayerAuthProvider>
      <TerminalAppInner />
    </PlayerAuthProvider>
  );
}

export default App;
