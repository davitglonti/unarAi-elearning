export function parseTimestampToSeconds(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : null;
  }
  if (!raw || typeof raw !== 'string') return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    return Math.max(0, parseInt(trimmed, 10));
  }

  const parts = trimmed.split(':').map((p) => p.trim());
  if (parts.length < 2 || parts.length > 3) return null;

  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;

  if (nums.length === 2) {
    return Math.floor(nums[0] * 60 + nums[1]);
  }
  return Math.floor(nums[0] * 3600 + nums[1] * 60 + nums[2]);
}

export function findActiveTimestampIndex(
  items: { seconds: number | null }[],
  currentTimeSeconds: number
): number {
  const safeNow = Number.isFinite(currentTimeSeconds) ? Math.max(0, currentTimeSeconds) : 0;
  let activeIdx = -1;
  for (let i = 0; i < items.length; i += 1) {
    const s = items[i].seconds;
    if (s !== null && s <= safeNow + 0.5) {
      activeIdx = i;
    }
  }
  return activeIdx;
}
