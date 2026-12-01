import type { HttpResponse } from '../types';
import { formatJson, isJson } from './jsonUtils';

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

/** Format byte count as a human-readable string with 2 decimal places (e.g. "1.23 KB"). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  let unitIndex = 0;
  let value = bytes;
  while (value >= 1024 && unitIndex < BYTE_UNITS.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return unitIndex === 0
    ? `${value} ${BYTE_UNITS[unitIndex]}`
    : `${value.toFixed(2)} ${BYTE_UNITS[unitIndex]}`;
}

/** Decode base64 without relying on browser atob edge cases for large payloads. */
export function base64ToUint8Array(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function estimateBase64ByteLength(base64: string): number {
  const cleaned = base64.replace(/\s+/g, '');
  if (!cleaned) return 0;
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((cleaned.length * 3) / 4) - padding);
}

/** Compute response body size in bytes. Prefers Content-Length header, falls back to body byte length. */
export function getResponseBodyBytes(response: HttpResponse): number {
  const contentLength = Object.entries(response.headers).find(
    ([k]) => k.toLowerCase() === 'content-length',
  )?.[1];
  if (contentLength) {
    const parsed = Number(contentLength);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  if (response.bodyIsBinary && response.bodyBase64) {
    return estimateBase64ByteLength(response.bodyBase64);
  }
  return new TextEncoder().encode(response.body).length;
}

export function isBinaryHttpResponse(response: HttpResponse | null | undefined): boolean {
  return !!(response?.bodyIsBinary && response.bodyBase64);
}

/** Reconstruct raw HTTP response text when not provided by the backend (e.g. history). */
export function formatRawHttpResponse(
  response: Pick<HttpResponse, 'status' | 'statusText' | 'headers' | 'body'>,
): string {
  const statusLine = response.statusText
    ? `HTTP/1.1 ${response.status} ${response.statusText}\r\n`
    : `HTTP/1.1 ${response.status}\r\n`;

  const headerLines = Object.entries(response.headers)
    .map(([k, v]) => `${k}: ${v}\r\n`)
    .join('');

  return `${statusLine}${headerLines}\r\n${response.body}`;
}

export function getRawHttpResponse(response: HttpResponse): string {
  return response.raw || formatRawHttpResponse(response);
}

export function getResponseCopyText(
  response: HttpResponse,
  tab: 'body' | 'headers' | 'raw',
): string {
  switch (tab) {
    case 'headers':
      return Object.entries(response.headers)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
    case 'raw':
      return getRawHttpResponse(response);
    case 'body':
    default:
      if (isJson(response.body)) {
        return formatJson(response.body).formatted;
      }
      return response.body;
  }
}
