const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isGuid(value) {
  return typeof value === 'string' && GUID_REGEX.test(value.trim());
}

export function formatSeconds(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatWatchedTime(seconds) {
  const sec = Math.max(0, Math.round(Number(seconds || 0)));
  if (sec === 0) return '0 წთ';
  if (sec < 60) return `${sec} წმ`;
  if (sec < 3600) {
    const mins = Math.floor(sec / 60);
    const remSec = sec % 60;
    return remSec > 0 ? `${mins} წთ ${remSec} წმ` : `${mins} წთ`;
  }
  return `${(sec / 3600).toFixed(1)} სთ`;
}

export function stripTextForMeta(raw, maxLength = 160) {
  if (!raw) return '';
  const cleaned = String(raw)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

export function formatDurationMinutesKa(totalMinutes, fallback = '15 წთ') {
  const mins = Math.max(0, Math.round(Number(totalMinutes || 0)));
  if (mins === 0) return fallback;
  if (mins < 60) return `${mins} წთ`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} სთ ${rem} წთ` : `${hrs} სთ`;
}

export function formatDateKa(
  dateValue,
  { includeTime = false, month = 'short', utc = false, fallback = '—' } = {}
) {
  if (!dateValue) return fallback;
  const parsed = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString('ka-GE', {
    year: 'numeric',
    month,
    day: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    ...(utc ? { timeZone: 'UTC' } : {}),
  });
}
