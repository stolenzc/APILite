import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { t } from '../i18n';
import { isJson, formatJson } from '../utils/jsonUtils';
import {
  getRawHttpResponse,
  getResponseCopyText,
  getResponseBodyBytes,
  formatBytes,
  isBinaryHttpResponse,
} from '../utils/httpUtils';
import { isSseResponse } from '../utils/sseUtils';
import { showToast } from '../utils/toast';
import { saveHttpResponseBody } from '../utils/saveResponseBody';
import CodeEditor from './CodeEditor';
import StreamResponseView from './StreamResponseView';

export default function ResponsePanel() {
  const [wordWrap, setWordWrap] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const responseTab = useStore((s) => s.responseTab);
  const setResponseTab = useStore((s) => s.setResponseTab);
  const tab = useStore((s) => s.tabs.find((t) => t.id === s.activeTabId));
  const response = tab?.response ?? null;
  const loading = tab?.loading ?? false;
  const streamState = tab?.stream ?? null;
  const requestStartedAtMs = tab?.requestStartedAtMs ?? null;

  useEffect(() => {
    if (!loading || requestStartedAtMs == null) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [loading, requestStartedAtMs]);

  const handleCopy = useCallback(async () => {
    if (!response) return;
    if (isBinaryHttpResponse(response) && responseTab === 'body') {
      showToast(t('response.copyBinaryHint'));
      return;
    }
    const text = getResponseCopyText(response, responseTab);
    if (!text) {
      showToast(t('response.copyEmpty'));
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('response.copied'));
    } catch {
      showToast(t('response.copyFailed'));
    }
  }, [response, responseTab]);

  const handleSave = useCallback(async () => {
    if (!response || saving) return;
    setSaving(true);
    try {
      await saveHttpResponseBody(response);
    } finally {
      setSaving(false);
    }
  }, [response, saving]);

  const statusClass = response && (response.status >= 200 && response.status < 300 ? 'status-2xx'
    : response.status >= 300 && response.status < 400 ? 'status-3xx'
    : response.status >= 400 && response.status < 500 ? 'status-4xx'
    : 'status-5xx');

  const binaryResponse = isBinaryHttpResponse(response);
  const sseResponse = response ? isSseResponse(response.headers, response.body) : false;
  const jsonValid = response && !binaryResponse ? isJson(response.body) : false;
  const formattedBody = response && responseTab === 'body' && !binaryResponse
    ? (jsonValid ? formatJson(response.body).formatted : response.body)
    : '';
  const rawHttp = response ? getRawHttpResponse(response) : '';
  const fillBody = responseTab !== 'headers' && (response != null || loading);
  const showPlaceholder = !response && !loading;
  const durationMs =
    loading && requestStartedAtMs != null
      ? Math.max(0, nowMs - requestStartedAtMs)
      : response?.durationMs ?? 0;

  return (
    <div className="response-panel">
      <div className="response-header">
        <div className="response-tabs">
          <span className={`response-tab ${responseTab === 'body' ? 'active' : ''}`} onClick={() => setResponseTab('body')}>{t('response.body')}</span>
          <span className={`response-tab ${responseTab === 'headers' ? 'active' : ''}`} onClick={() => setResponseTab('headers')}>{t('response.headers')}</span>
          <span className={`response-tab ${responseTab === 'raw' ? 'active' : ''}`} onClick={() => setResponseTab('raw')}>{t('response.raw')}</span>
        </div>
        <div className="response-header-meta">
          {response ? (
            <>
              <span className={`status-badge ${statusClass}`}>{response.status} {response.statusText}</span>
              <span className="response-size" title={t('response.bodySizeHint')}>
                {formatBytes(getResponseBodyBytes(response))}
              </span>
              <span className="response-time" title={t('response.httpDurationHint')}>
                {durationMs}ms
              </span>
              {responseTab === 'body' && jsonValid && (
                <span className="json-status valid" style={{ fontSize: 11 }}>JSON</span>
              )}
              {binaryResponse && (
                <span className="json-status" style={{ fontSize: 11 }}>
                  {t('response.binaryBadge')}
                </span>
              )}
              {!binaryResponse && (
                <button
                  type="button"
                  className={`btn btn-secondary response-wrap-btn${wordWrap ? ' response-wrap-btn--active' : ''}`}
                  title={wordWrap ? t('response.wordWrapOff') : t('response.wordWrapOn')}
                  aria-pressed={wordWrap}
                  onClick={() => setWordWrap((v) => !v)}
                >
                  {t('response.wordWrap')}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary response-copy-btn"
                onClick={() => void handleCopy()}
                disabled={binaryResponse && responseTab === 'body'}
              >
                {t('response.copy')}
              </button>
              <button
                type="button"
                className="btn btn-secondary response-copy-btn"
                onClick={() => void handleSave()}
                disabled={saving}
              >
                {saving ? t('response.saving') : t('response.save')}
              </button>
            </>
          ) : loading && requestStartedAtMs != null ? (
            <span className="response-time" title={t('response.httpDurationHint')}>
              {durationMs}ms
            </span>
          ) : null}
        </div>
      </div>
      <div
        className={`response-body${
          fillBody ? ' response-body--fill' : ''
        }${responseTab === 'headers' ? ' response-body--padded' : ''}${responseTab === 'body' && sseResponse ? ' response-body--stream' : ''}${showPlaceholder ? ' response-body--placeholder' : ''}`}
      >
        {showPlaceholder ? (
          <div className="response-placeholder">{t('app.response.placeholder')}</div>
        ) : response ? (
          responseTab === 'body' ? (
            binaryResponse ? (
              <div className="response-binary-panel">
                <p className="response-binary-title">{t('response.binaryTitle')}</p>
                <p className="response-binary-meta">
                  {t('response.binaryMeta')
                    .replace('{name}', response.fileName || 'download.bin')
                    .replace('{size}', formatBytes(getResponseBodyBytes(response)))}
                </p>
                <button
                  type="button"
                  className="btn btn-send"
                  disabled={saving}
                  onClick={() => void handleSave()}
                >
                  {saving ? t('response.saving') : t('response.saveAs')}
                </button>
              </div>
            ) : sseResponse ? (
              <StreamResponseView body={response.body} stream={streamState} />
            ) : (
              <CodeEditor
                value={formattedBody}
                language={jsonValid ? 'json' : 'plain'}
                variant="surface"
                features={{ wordWrap, editable: false, foldGutter: false }}
                fill
              />
            )
          ) : responseTab === 'headers' ? (
            <div className="kv-table-wrap">
            <table className="kv-table">
              <thead><tr><th>{t('kv.key')}</th><th>{t('kv.value')}</th></tr></thead>
              <tbody>
                {Object.entries(response.headers).map(([k, v]) => (
                  <tr key={k}><td>{k}</td><td>{v}</td></tr>
                ))}
              </tbody>
            </table>
            </div>
          ) : (
            <CodeEditor
              value={rawHttp}
              language="plain"
              variant="surface"
              features={{ wordWrap, editable: false, foldGutter: false }}
              fill
            />
          )
        ) : null}
        {loading && !(responseTab === 'body' && sseResponse) && (
          <div className="response-loading-overlay" aria-busy="true">
            <span className="response-spinner" aria-hidden />
          </div>
        )}
      </div>
    </div>
  );
}
