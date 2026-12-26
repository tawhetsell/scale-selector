import { useCallback, useState } from 'react';

const PREFIX = 'scale-selector.';

/**
 * useState that is remembered in this browser. A saved value that `isValid` turns down is ignored;
 * so are browsers that don't allow saving.
 */
export function useSavedState<T>(key: string, initial: T, isValid: (value: unknown) => boolean): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(PREFIX + key);
      const parsed: unknown = saved === null ? undefined : JSON.parse(saved);
      return parsed !== undefined && isValid(parsed) ? (parsed as T) : initial;
    } catch {
      return initial;
    }
  });
  const save = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(next));
      } catch {
        // not saved, but it still works until the page closes
      }
    },
    [key]
  );
  return [value, save];
}
