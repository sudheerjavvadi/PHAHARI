/**
 * Safe date parsing and India/UK-ready formatting utilities.
 * Malformed timestamps never throw and always fall back cleanly.
 */

export function parseIsoTimestamp(iso: string): number | null {
  if (typeof iso !== 'string' || iso.trim().length === 0) {
    return null;
  }
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) {
    return null;
  }
  return parsed;
}

export function formatEventDate(iso: string, locale = 'en-GB'): string {
  const timestamp = parseIsoTimestamp(iso);
  if (timestamp === null) {
    return 'Date unavailable';
  }
  const date = new Date(timestamp);
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }).format(date) + ' UTC';
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }
}

export function formatShortDate(iso: string, locale = 'en-GB'): string {
  const timestamp = parseIsoTimestamp(iso);
  if (timestamp === null) {
    return 'Unknown date';
  }
  const date = new Date(timestamp);
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return date.toISOString().slice(5, 10);
  }
}

export function formatDateScopeLabel(
  timestamps: readonly string[],
  locale = 'en-GB',
): string {
  const valid = timestamps
    .map((iso) => parseIsoTimestamp(iso))
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);

  if (valid.length === 0) {
    return 'No dated sample records';
  }
  const first = formatShortDate(new Date(valid[0]).toISOString(), locale);
  const last = formatShortDate(
    new Date(valid[valid.length - 1]).toISOString(),
    locale,
  );
  if (first === last) {
    return first;
  }
  return `${first} – ${last}`;
}

/**
 * Ensures any `.example` or suspicious domain strings are rendered strictly as
 * inert plain text with a visual bracketed dot so users never mistake them for links.
 */
export function defangInertText(text: string): string {
  return text.replace(/([A-Za-z0-9-]+)\.example/gi, '$1[.]example');
}

export function truncateLabel(value: string, maxLength = 42): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}
