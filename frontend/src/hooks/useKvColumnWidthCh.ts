import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

type Options = {
  storageKey: string;
  defaultCh: number;
  minCh: number;
  maxCh: number;
};

function readStoredWidth({ storageKey, defaultCh, minCh, maxCh }: Options): number {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw == null) return defaultCh;
    const n = Number.parseFloat(raw);
    if (!Number.isFinite(n)) return defaultCh;
    return Math.min(maxCh, Math.max(minCh, n));
  } catch {
    return defaultCh;
  }
}

function measureChPx(container: HTMLElement | null): number {
  if (!container) return 8;
  const probe = document.createElement('span');
  probe.textContent = '0';
  probe.style.cssText =
    'position:absolute;visibility:hidden;white-space:pre;font:12px var(--font-mono), monospace';
  container.appendChild(probe);
  const w = probe.getBoundingClientRect().width || 8;
  probe.remove();
  return w > 0 ? w : 8;
}

export function useKvColumnWidthCh(
  containerRef: RefObject<HTMLElement | null>,
  options: Options,
) {
  const [widthCh, setWidthCh] = useState(() => readStoredWidth(options));
  const dragging = useRef(false);
  const startX = useRef(0);
  const startWidthCh = useRef(widthCh);
  const invertDelta = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(options.storageKey, String(widthCh));
    } catch {
      /* ignore */
    }
  }, [options.storageKey, widthCh]);

  const startResize = useCallback(
    (e: React.MouseEvent, { invert = false }: { invert?: boolean } = {}) => {
      e.preventDefault();
      dragging.current = true;
      invertDelta.current = invert;
      startX.current = e.clientX;
      startWidthCh.current = widthCh;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    },
    [widthCh],
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      const chPx = measureChPx(containerRef.current);
      const deltaCh = (e.clientX - startX.current) / chPx;
      const signedDelta = invertDelta.current ? -deltaCh : deltaCh;
      const next = Math.min(
        options.maxCh,
        Math.max(options.minCh, startWidthCh.current + signedDelta),
      );
      setWidthCh(Math.round(next * 10) / 10);
    };

    const onUp = () => {
      if (!dragging.current) return;
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [containerRef, options.maxCh, options.minCh]);

  return { widthCh, startResize };
}
