import type { RefObject } from 'react';
import { useKvColumnWidthCh } from './useKvColumnWidthCh';

export const KV_KEY_COL_DEFAULT_CH = 20;
export const KV_KEY_COL_MIN_CH = 6;
export const KV_KEY_COL_MAX_CH = 48;
const STORAGE_KEY = 'APILite-kv-key-col-ch';

export function useKvKeyColumnWidth(containerRef: RefObject<HTMLElement | null>) {
  return useKvColumnWidthCh(containerRef, {
    storageKey: STORAGE_KEY,
    defaultCh: KV_KEY_COL_DEFAULT_CH,
    minCh: KV_KEY_COL_MIN_CH,
    maxCh: KV_KEY_COL_MAX_CH,
  });
}
