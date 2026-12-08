'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import { Theme } from '@astryxdesign/core/theme';
import { LinkProvider } from '@astryxdesign/core/Link';
import { meditrackTheme } from '@/lib/themes/meditrack-built/meditrack';
import { THEME_STORAGE_KEY } from '@/lib/theme-mode';
import { AuthProvider } from '@/hooks/use-auth';

type ThemeColorMode = 'light' | 'dark';

interface ThemeModeContextValue {
  mode: ThemeColorMode;
  toggleMode: () => void;
  setMode: (mode: ThemeColorMode) => void;
}

const THEME_CHANGE_EVENT = 'meditrack-theme-change';

const ThemeModeContext = createContext<ThemeModeContextValue | undefined>(undefined);

function subscribeToThemeMode(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

function getThemeSnapshot(): ThemeColorMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function getServerThemeSnapshot() {
  return null;
}

export function useThemeMode() {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) {
    throw new Error('useThemeMode must be used within Providers');
  }
  return ctx;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const savedMode = useSyncExternalStore(
    subscribeToThemeMode,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const mode = savedMode ?? 'light';

  useEffect(() => {
    if (savedMode !== null) {
      // The Astryx provider now owns the scheme set by the startup script.
      document.documentElement.style.removeProperty('color-scheme');
    }
  }, [savedMode]);

  const setMode = (nextMode: ThemeColorMode) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', nextMode);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    }
  };

  const toggleMode = () => {
    setMode(mode === 'light' ? 'dark' : 'light');
  };

  return (
    <ThemeModeContext.Provider value={{ mode, toggleMode, setMode }}>
      <Theme theme={meditrackTheme} mode={savedMode ?? 'system'}>
        <LinkProvider component={Link}>
          <AuthProvider>{children}</AuthProvider>
        </LinkProvider>
      </Theme>
    </ThemeModeContext.Provider>
  );
}
