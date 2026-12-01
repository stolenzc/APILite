import { invoke } from '@tauri-apps/api/core';
import type { HttpRequest, HttpResponse } from '../types';
import { isTauri } from '../tauri/setupMenu';
import { resolveDataDir } from './storagePaths';
import { useSettingsStore } from '../store/useSettings';
import {
  buildAfterScriptPayload,
  parseScriptRunResult,
  type ScriptRunResult,
} from './scriptProtocol';

export async function runAfterScript(
  scriptId: string,
  request: HttpRequest,
  response: HttpResponse,
  env: Record<string, string>,
  vars: Record<string, string>,
): Promise<ScriptRunResult | null> {
  if (!isTauri()) return null;
  const dataDir = await resolveDataDir();
  if (!dataDir) return null;

  const payload = buildAfterScriptPayload(request, response, env, vars);
  const raw = await invoke<{
    ok: boolean;
    vars?: Record<string, unknown>;
    request?: Record<string, unknown> | null;
    output?: string | null;
    error?: string | null;
    stderr?: string | null;
    duration_ms: number;
  }>('scripts_run_after', {
    dataDir,
    scriptId,
    payloadJson: payload,
    useDaemon: useSettingsStore.getState().scriptExecutionMode === 'fast',
  });

  return parseScriptRunResult(raw);
}
