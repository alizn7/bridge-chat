import { readStore, writeStore } from './browser';

export type Theme = 'light' | 'dark' | 'system';
const KEY = 'gozar_theme';

export const getTheme = (): Theme => (readStore(KEY) as Theme) || 'system';

export const isDark = (theme: Theme) =>
  theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

export const applyTheme = (theme: Theme) => {
  const dark = isDark(theme);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#041a1f' : '#0d3d47');
};

export const setTheme = (theme: Theme) => {
  writeStore(KEY, theme);
  applyTheme(theme);
  window.dispatchEvent(new Event('gozar:theme'));
};

// Runs before the first paint, so a dark-mode reader never sees a white flash.
export const themeScript = `try{var t=localStorage.getItem('${KEY}')||'system';document.documentElement.dataset.theme=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}catch(e){}`;
