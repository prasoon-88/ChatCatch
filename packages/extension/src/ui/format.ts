const n = (value: number, digits = 0) =>
  value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return '–';
  if (bytes < 1024) return `${n(bytes)} B`;
  if (bytes < 1024 ** 2) return `${n(bytes / 1024, 1)} KB`;
  if (bytes < 1024 ** 3) return `${n(bytes / 1024 ** 2, 1)} MB`;
  return `${n(bytes / 1024 ** 3, 2)} GB`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${n(ms)} ms`;
  if (ms < 60_000) return `${n(ms / 1000, 1)} s`;
  return `${n(ms / 60_000, 1)} min`;
}

export function formatClock(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function hostOf(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
}

/** URLs as people read them: percent-escapes decoded where that is safe (masks show as ••••). */
export function displayUrl(url: string): string {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}
