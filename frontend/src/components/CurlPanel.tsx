import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useStore } from '../store/useStore';
import { useSettingsStore } from '../store/useSettings';
import { useEnvironmentStore } from '../store/useEnvironmentStore';
import { buildRawVarMapForEnv } from '../utils/environmentScope';
import { resolveVariableMap } from '../utils/envInterpolation';
import { buildCurlForRequest } from '../utils/curlExport';
import { getMergedInterpolationVars } from '../utils/interpolationVars';
import { resolvePreScriptId } from '../utils/normalizeRequest';
import { isCurlCommand } from '../utils/curlUtils';
import { parseAndApplyCurlCommand } from '../utils/parseCurlCommand';
import { OUTBOUND_CURL_EVENT } from '../utils/sendHttpRequest';
import { showToast } from '../utils/toast';
import { t } from '../i18n';
import type { HttpRequest } from '../types';
import CodeEditor from './CodeEditor';

const AFTER_SPLIT_KEY = 'APILite-curl-after-split';
const DEFAULT_CURL_RATIO = 0.6;

function requestSignature(req: HttpRequest | null): string {
  if (!req) return '';
  return JSON.stringify({
    method: req.method,
    url: req.url,
    headers: req.headers,
    bodyType: req.bodyType,
    body: req.body,
    formFields: req.formFields,
    urlEncodedFields: req.urlEncodedFields,
    binaryFile: req.binaryFile,
    preScriptId: resolvePreScriptId(req),
    afterScriptId: req.afterScriptId ?? null,
  });
}

function loadCurlRatio(): number {
  try {
    const raw = localStorage.getItem(AFTER_SPLIT_KEY);
    const n = raw == null ? NaN : Number(raw);
    if (Number.isFinite(n) && n >= 0.25 && n <= 0.85) return n;
  } catch {
    /* ignore */
  }
  return DEFAULT_CURL_RATIO;
}

export default function CurlPanel() {
  const activeTabId = useStore((s) => s.activeTabId);
  const activeRequest = useStore((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    return tab?.request ?? null;
  });
  const afterScriptId = activeRequest?.afterScriptId ?? null;
  const afterOutput = useStore((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    return tab?.afterScriptOutput ?? '';
  });
  const afterOk = useStore((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    return tab?.afterScriptOk ?? null;
  });
  const afterRunning = useStore((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    return tab?.afterScriptRunning ?? false;
  });
  const scriptVarsSig = useStore((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    return JSON.stringify(tab?.scriptVars ?? {});
  });
  const { curlPanelWidth, curlPanelCollapsed, setCurlPanelCollapsed } = useSettingsStore();
  const autoCompleteProtocol = useSettingsStore((s) => s.autoCompleteProtocol);
  const envSig = useEnvironmentStore((s) => {
    const raw = buildRawVarMapForEnv(s.variables, s.activeEnvironmentId);
    return JSON.stringify(resolveVariableMap(raw));
  });

  const [curl, setCurl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [curlRatio, setCurlRatio] = useState(loadCurlRatio);
  const exportDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const parseDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusedRef = useRef(false);
  const skipExportRef = useRef(false);
  const splitDragRef = useRef<{ startY: number; startRatio: number; height: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const sig = useMemo(() => requestSignature(activeRequest), [activeRequest]);

  useEffect(() => {
    focusedRef.current = false;
    skipExportRef.current = false;
  }, [activeTabId]);

  useEffect(() => {
    const onOutboundCurl = (e: Event) => {
      const { tabId, curl: outbound } = (e as CustomEvent<{ tabId: string; curl: string }>).detail;
      if (tabId !== activeTabId) return;
      skipExportRef.current = true;
      setCurl(outbound);
      setError(null);
      setLoading(false);
    };
    window.addEventListener(OUTBOUND_CURL_EVENT, onOutboundCurl);
    return () => window.removeEventListener(OUTBOUND_CURL_EVENT, onOutboundCurl);
  }, [activeTabId]);

  useEffect(() => {
    if (exportDebounceRef.current) clearTimeout(exportDebounceRef.current);
    if (focusedRef.current) return;
    if (skipExportRef.current) {
      skipExportRef.current = false;
      return;
    }

    if (!activeRequest?.url?.trim()) {
      setCurl('');
      setError(null);
      setLoading(false);
      return;
    }

    const vars = getMergedInterpolationVars();

    setLoading(true);
    let cancelled = false;
    exportDebounceRef.current = setTimeout(() => {
      void buildCurlForRequest(activeRequest, vars)
        .then((text) => {
          if (cancelled || focusedRef.current) return;
          setCurl(text);
          setError(null);
          setLoading(false);
        })
        .catch((err) => {
          if (cancelled || focusedRef.current) return;
          setCurl('');
          setError(String(err));
          setLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      if (exportDebounceRef.current) clearTimeout(exportDebounceRef.current);
    };
  }, [sig, activeRequest, envSig, scriptVarsSig, autoCompleteProtocol]);

  const scheduleParse = useCallback((command: string) => {
    if (parseDebounceRef.current) clearTimeout(parseDebounceRef.current);
    const trimmed = command.trim();
    if (!trimmed) return;

    parseDebounceRef.current = setTimeout(() => {
      if (!isCurlCommand(trimmed)) return;
      skipExportRef.current = true;
      void parseAndApplyCurlCommand(trimmed);
    }, 400);
  }, []);

  const handleValueChange = useCallback(
    (value: string) => {
      setCurl(value);
      scheduleParse(value);
    },
    [scheduleParse],
  );

  const handleBlur = useCallback(() => {
    focusedRef.current = false;
    const trimmed = curl.trim();
    if (!trimmed || isCurlCommand(trimmed)) return;

    if (!activeRequest?.url?.trim()) {
      setCurl('');
      return;
    }

    const vars = getMergedInterpolationVars();
    setLoading(true);
    void buildCurlForRequest(activeRequest, vars)
      .then((text) => {
        setCurl(text);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        setCurl('');
        setError(String(err));
        setLoading(false);
      });
  }, [curl, activeRequest]);

  const handleCopy = useCallback(async () => {
    if (!curl) return;
    try {
      await navigator.clipboard.writeText(curl);
      showToast(t('curl.copied'));
    } catch {
      showToast(t('curl.copyFailed'));
    }
  }, [curl]);

  const handleCopyAfter = useCallback(async () => {
    if (!afterOutput) return;
    try {
      await navigator.clipboard.writeText(afterOutput);
      showToast(t('afterScripts.copied'));
    } catch {
      showToast(t('afterScripts.copyFailed'));
    }
  }, [afterOutput]);

  const onSplitPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const body = bodyRef.current;
      if (!body) return;
      e.preventDefault();
      const height = body.getBoundingClientRect().height;
      splitDragRef.current = { startY: e.clientY, startRatio: curlRatio, height };
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [curlRatio],
  );

  const onSplitPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = splitDragRef.current;
    if (!drag || drag.height <= 0) return;
    const delta = e.clientY - drag.startY;
    const next = Math.min(0.85, Math.max(0.25, drag.startRatio + delta / drag.height));
    setCurlRatio(next);
  }, []);

  const onSplitPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!splitDragRef.current) return;
    splitDragRef.current = null;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    try {
      localStorage.setItem(AFTER_SPLIT_KEY, String(curlRatio));
    } catch {
      /* ignore */
    }
  }, [curlRatio]);

  const panelStyle = curlPanelCollapsed
    ? { width: 32, minWidth: 32 }
    : { width: curlPanelWidth, minWidth: curlPanelWidth };

  const placeholder = loading && !curl
    ? t('curl.generating')
    : !activeRequest?.url?.trim()
      ? t('curl.empty')
      : t('curl.placeholder');

  let afterBody: string;
  if (afterRunning) {
    afterBody = t('afterScripts.running');
  } else if (!afterScriptId) {
    afterBody = t('afterScripts.emptyNoBinding');
  } else if (afterOk === null && !afterOutput) {
    afterBody = t('afterScripts.emptyNotRun');
  } else {
    afterBody = afterOutput || (afterOk === false ? t('afterScripts.failedEmpty') : '');
  }

  const afterIsError = !afterRunning && afterOk === false;

  return (
    <aside
      className={`curl-panel ${curlPanelCollapsed ? 'curl-panel-collapsed' : ''}`}
      style={panelStyle}
    >
      <div
        className="curl-panel-header"
        onClick={() => setCurlPanelCollapsed(!curlPanelCollapsed)}
        title={curlPanelCollapsed ? t('curl.expand') : t('curl.collapse')}
      >
        <span className="curl-panel-chevron">{curlPanelCollapsed ? '◀' : '▶'}</span>
        {!curlPanelCollapsed && <span className="curl-panel-title">{t('curl.title')}</span>}
        {!curlPanelCollapsed && (
          <button
            type="button"
            className="btn btn-secondary curl-panel-copy"
            disabled={!curl || loading}
            onClick={(e) => {
              e.stopPropagation();
              void handleCopy();
            }}
          >
            {t('curl.copy')}
          </button>
        )}
      </div>
      {!curlPanelCollapsed && (
        <div className="curl-panel-split" ref={bodyRef}>
          <div className="curl-panel-body curl-panel-body--curl" style={{ flex: curlRatio }}>
            {error && <div className="curl-panel-error">{error}</div>}
            <CodeEditor
              value={curl}
              onValueChange={handleValueChange}
              language="curl"
              features={{ envVars: true, wordWrap: true }}
              fill
              placeholder={placeholder}
              onFocus={() => {
                focusedRef.current = true;
              }}
              onBlur={handleBlur}
            />
          </div>
          <div
            className="curl-after-splitter"
            role="separator"
            aria-orientation="horizontal"
            onPointerDown={onSplitPointerDown}
            onPointerMove={onSplitPointerMove}
            onPointerUp={onSplitPointerUp}
          />
          <div className="curl-panel-body curl-panel-body--after" style={{ flex: 1 - curlRatio }}>
            <div className="curl-after-header">
              <span className="curl-after-title">{t('afterScripts.outputTitle')}</span>
              <button
                type="button"
                className="btn btn-secondary curl-panel-copy"
                disabled={!afterOutput || afterRunning}
                onClick={() => void handleCopyAfter()}
              >
                {t('afterScripts.copy')}
              </button>
            </div>
            <pre
              className={`curl-after-output${afterIsError ? ' curl-after-output--error' : ''}${afterRunning || (!afterOutput && afterOk !== false) ? ' curl-after-output--muted' : ''}`}
            >
              {afterBody}
            </pre>
          </div>
        </div>
      )}
    </aside>
  );
}
