import { isTextMime, type CapturedBody } from '@netsift/core';

const decoder = new TextDecoder('utf-8');

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Turns raw bytes into a stored body: text for text types, base64 otherwise. Cuts at `limit`. */
export function bodyFromBytes(
  bytes: Uint8Array,
  mimeType: string,
  limit: number,
): { body: CapturedBody; truncated: boolean } {
  const truncated = bytes.length > limit;
  const kept = truncated ? bytes.subarray(0, limit) : bytes;
  const mime = mimeType || 'application/octet-stream';
  if (isTextMime(mime) || mime === '') {
    return { body: { mimeType: mime, encoding: 'text', content: decoder.decode(kept) }, truncated };
  }
  return { body: { mimeType: mime, encoding: 'base64', content: bytesToBase64(kept) }, truncated };
}

export function textBody(content: string, mimeType: string, limit: number): { body: CapturedBody; truncated: boolean } {
  const truncated = content.length > limit;
  return {
    body: { mimeType: mimeType || 'text/plain', encoding: 'text', content: truncated ? content.slice(0, limit) : content },
    truncated,
  };
}

/** Header lines as returned by XMLHttpRequest.getAllResponseHeaders(). */
export function parseHeaderBlock(block: string): { name: string; value: string }[] {
  return block
    .trim()
    .split(/[\r\n]+/)
    .filter(Boolean)
    .map((line) => {
      const colon = line.indexOf(':');
      return colon === -1
        ? { name: line.trim(), value: '' }
        : { name: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() };
    });
}
