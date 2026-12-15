import { useSyncExternalStore } from 'react';

type Theme = 'dark' | 'light';
const listeners = new Set<() => void>();
let theme: Theme = (localStorage.getItem('nexo-theme') as Theme) || 'dark';

const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark');
apply();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/** One shared theme for the whole app (dark by default, remembered in localStorage). */
export function useTheme() {
  const current = useSyncExternalStore(subscribe, () => theme);
  const toggle = () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('nexo-theme', theme);
    apply();
    listeners.forEach((l) => l());
  };
  return { theme: current, toggle };
}
