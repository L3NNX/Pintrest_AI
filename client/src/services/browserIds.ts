import { useMemo, useState } from 'react';

export function useBrowserIds(key: string) {
  const [entries, setEntries] = useState<Record<string, Set<string>>>({});
  const ids = useMemo(() => {
    if (entries[key]) return entries[key];
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (Array.isArray(stored)) return new Set(stored.filter((id): id is string => typeof id === 'string'));
    } catch { /* Use an empty list if browser storage is unavailable. */ }
    return new Set<string>();
  }, [entries, key]);

  function replace(next: Set<string>, storageKey = key) {
    try { localStorage.setItem(storageKey, JSON.stringify([...next])); } catch { /* Keep the list in memory. */ }
    setEntries((previous) => ({ ...previous, [storageKey]: next }));
  }

  function toggle(id: string) {
    const next = new Set(ids);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    replace(next);
  }

  return { ids, replace, toggle };
}
