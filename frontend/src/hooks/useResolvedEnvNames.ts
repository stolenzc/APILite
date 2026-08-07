import { useMemo } from 'react';
import { useEnvVarEntries } from './useEnvVarEntries';

/** Returns the set of currently defined environment variable names (user + built-in). */
export function useResolvedEnvNames(): Set<string> {
  const entries = useEnvVarEntries();
  return useMemo(() => {
    const set = new Set<string>();
    for (const entry of entries) set.add(entry.name);
    return set;
  }, [entries]);
}
