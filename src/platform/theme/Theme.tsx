import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getSettings } from './settings';
import type { LearningModule } from '@/platform/contracts/module';
export function useTheme() {
  const prefs = useLiveQuery(getSettings, []);
  const [system, setSystem] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const change = () => setSystem(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return prefs?.theme === 'dark' || ((!prefs || prefs.theme === 'system') && system)
    ? 'dark'
    : 'light';
}
export function ThemeRoot({ children }: { children: ReactNode }) {
  const theme = useTheme();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', theme === 'dark' ? '#171923' : '#f4f5f8');
  }, [theme]);
  return <>{children}</>;
}
export function ModuleTheme({ module, children }: { module: LearningModule; children: ReactNode }) {
  const theme = useTheme();
  const tokens = module.theme?.[theme] || {};
  const style = Object.fromEntries(
    Object.entries(tokens).map(([k, v]) => ['--' + k, v]),
  ) as CSSProperties;
  return (
    <div className="module-scope stack" style={style}>
      {children}
    </div>
  );
}
