import { invoke } from '@tauri-apps/api/core';
import type { HttpResponse } from '../types';
import { isTauri } from '../tauri/setupMenu';
import { showToast } from './toast';
import { t } from '../i18n';
import { estimateBase64ByteLength } from './httpUtils';

function textToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

export async function saveHttpResponseBody(response: HttpResponse): Promise<void> {
  const suggested =
    response.fileName?.trim() ||
    (response.bodyIsBinary ? 'download.bin' : 'response.txt');

  let dataBase64: string | null = null;
  if (response.bodyIsBinary && response.bodyBase64) {
    dataBase64 = response.bodyBase64;
  } else if (response.body) {
    dataBase64 = textToBase64(response.body);
  }

  if (!dataBase64) {
    showToast(t('response.saveEmpty'));
    return;
  }

  if (isTauri()) {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const path = await save({
        defaultPath: suggested,
        title: t('response.saveTitle'),
      });
      if (!path) return;
      await invoke('write_bytes_file', { path, dataBase64 });
      showToast(
        t('response.saved').replace(
          '{size}',
          String(estimateBase64ByteLength(dataBase64)),
        ),
      );
      return;
    } catch (err) {
      showToast(typeof err === 'string' ? err : t('response.saveFailed'));
      return;
    }
  }

  // Browser fallback: trigger a download from base64.
  try {
    const bytes = Uint8Array.from(atob(dataBase64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggested;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('response.savedBrowser'));
  } catch {
    showToast(t('response.saveFailed'));
  }
}
