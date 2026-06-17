import type { RefObject } from 'react';
import { useKvColumnWidthCh } from './useKvColumnWidthCh';

export const KV_NOTE_COL_DEFAULT_CH = 16;
export const KV_NOTE_COL_MIN_CH = 6;
export const KV_NOTE_COL_MAX_CH = 48;
const STORAGE_KEY = 'APILite-kv-note-col-ch';

export function useKvNoteColumnWidth(containerRef: RefObject<HTMLElement | null>) {
  return useKvColumnWidthCh(containerRef, {
    storageKey: STORAGE_KEY,
    defaultCh: KV_NOTE_COL_DEFAULT_CH,
    minCh: KV_NOTE_COL_MIN_CH,
    maxCh: KV_NOTE_COL_MAX_CH,
  });
}
