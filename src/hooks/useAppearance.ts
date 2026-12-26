import { useEffect, useSyncExternalStore } from 'react';
import { useSavedState } from './useSavedState';

type Appearance = 'light' | 'dark';

const system = () => window.matchMedia('(prefers-color-scheme: light)');
const subscribe = (onChange: () => void) => {
  const query = system();
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/** Light or dark: the device's own setting until the button chooses one. */
export function useAppearance() {
  const [chosen, setChosen] = useSavedState<Appearance | null>('appearance', null, (v) => v === 'light' || v === 'dark');
  const systemIsLight = useSyncExternalStore(subscribe, () => system().matches);
  const isLight = chosen ? chosen === 'light' : systemIsLight;
  useEffect(() => {
    document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
  }, [isLight]);
  return { isLight, toggle: () => setChosen(isLight ? 'dark' : 'light') };
}
