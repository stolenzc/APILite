import { useCallback, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { useSettingsStore } from '../store/useSettings';
import type { HttpMethod } from '../types';
import { t } from '../i18n';
import { hasHttpProtocol, interpolateEnvVars } from '../utils/envInterpolation';
import { useEnvironmentStore } from '../store/useEnvironmentStore';
import { isCurlCommand } from '../utils/curlUtils';
import { parseAndApplyCurlCommand } from '../utils/parseCurlCommand';
import { isImeComposing } from '../utils/keyboard';
import { focusUrlInput } from '../utils/focusUrl';
import { EnvVarField } from './EnvVarField';
import { cancelHttpRequest, sendHttpRequest } from '../utils/sendHttpRequest';
import { ensureProtocol } from '../utils/outboundRequest';

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

export default function UrlBar() {
  const setMethod = useStore((s) => s.setMethod);
  const setUrl = useStore((s) => s.setUrl);
  const syncParamsFromUrl = useStore((s) => s.syncParamsFromUrl);
  const requestMethod = useStore((s) => s.tabs.find((t) => t.id === s.activeTabId)?.request.method ?? 'GET');
  const requestUrl = useStore((s) => s.tabs.find((t) => t.id === s.activeTabId)?.request.url ?? '');
  const loading = useStore((s) => s.tabs.find((t) => t.id === s.activeTabId)?.loading ?? false);
  const sending = useStore((s) => s.tabs.find((t) => t.id === s.activeTabId)?.sending ?? false);

  useEffect(() => {
    const onFocusUrl = () => focusUrlInput();
    window.addEventListener('app:focus-url', onFocusUrl);
    return () => window.removeEventListener('app:focus-url', onFocusUrl);
  }, []);

  const applyCurlCommand = useCallback(
    (command: string) => parseAndApplyCurlCommand(command),
    [],
  );

  const handlePaste = async (e: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData('text');
    if (!isCurlCommand(text)) return;
    e.preventDefault();
    await applyCurlCommand(text);
  };

  const handleSend = async () => {
    if (!requestUrl) return;

    const reqAfterSync = (() => {
      const s = useStore.getState();
      const tab = s.tabs.find((t) => t.id === s.activeTabId);
      return tab?.request ?? null;
    })();
    if (!reqAfterSync?.url?.trim()) return;

    const autoProtocol = useSettingsStore.getState().autoCompleteProtocol;
    if (autoProtocol && !/\{\{/.test(reqAfterSync.url)) {
      const varsForProtocol = useEnvironmentStore.getState().getActiveVarMap();
      const resolvedForProtocol = interpolateEnvVars(reqAfterSync.url, varsForProtocol);
      if (!hasHttpProtocol(resolvedForProtocol)) {
        const fixedTemplate = ensureProtocol(reqAfterSync.url);
        if (fixedTemplate !== reqAfterSync.url) setUrl(fixedTemplate);
      }
    }

    await sendHttpRequest();
  };

  return (
    <div className="url-bar">
      <select className="method-select" value={requestMethod} onChange={e => setMethod(e.target.value as HttpMethod)}>
        {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
      </select>
      <div className="url-bar-url-field">
        <EnvVarField
          className="url-input"
          type="text"
          expandOnFocus
          placeholder={t('url.placeholder')}
          value={requestUrl}
          onValueChange={(val) => {
            setUrl(val);
            syncParamsFromUrl();
          }}
          onPaste={handlePaste}
          onKeyDown={async (e) => {
            if (isImeComposing(e)) return;
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (isCurlCommand(requestUrl)) {
                await applyCurlCommand(requestUrl);
              } else {
                handleSend();
              }
            }
          }}
          suggestListId="url-env-suggest-list"
        />
      </div>
      {sending ? (
        <button
          className="btn btn-secondary"
          onClick={() => cancelHttpRequest()}
          title={t('url.cancel')}
        >
          {t('url.cancel')}
        </button>
      ) : (
        <button className="btn btn-send" disabled={loading} onClick={handleSend}>
          {loading ? t('url.sending') : t('url.send')}
        </button>
      )}
    </div>
  );
}
