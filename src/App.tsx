import { useState } from 'react';
import { LockScreen } from './components/terminal/LockScreen';
import { DesktopOS } from './components/terminal/DesktopOS';
import { TERMINAL_CONFIG } from './config/terminalData';

const SESSION_KEY = 'mezhmer_terminal_unlocked';

export function App() {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    if (!TERMINAL_CONFIG.requirePasswords) return true;
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  const handleUnlock = () => {
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // ignore
    }
    setUnlocked(true);
  };

  const handleLock = () => {
    if (!TERMINAL_CONFIG.requirePasswords) return;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    setUnlocked(false);
  };

  if (TERMINAL_CONFIG.requirePasswords && !unlocked) {
    return <LockScreen onUnlock={handleUnlock} />;
  }

  return <DesktopOS onLock={handleLock} />;
}

export default App;
