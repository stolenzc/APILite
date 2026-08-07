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

/** Compute response body size in bytes. Prefers Content-Length header, falls back to body byte length. */
export function getResponseBodyBytes(response: HttpResponse): number {
  const contentLength = Object.entries(response.headers).find(
    ([k]) => k.toLowerCase() === 'content-length',
  )?.[1];
  if (contentLength) {
    const parsed = Number(contentLength);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return new TextEncoder().encode(response.body).length;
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
