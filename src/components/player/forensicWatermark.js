/**
 * Builds a tamper-evident forensic watermark label identifying the viewer,
 * room code, and local time for anti-leak deterrence.
 */
export function buildForensicWatermarkLabel({ user, roomCode, now = new Date() } = {}) {
  const identity =
    user?.email?.trim() ||
    user?.fullName?.trim() ||
    user?.name?.trim() ||
    'UnarAi Viewer';
  const rawId = String(user?.id || '').replace(/-/g, '').slice(0, 6).toUpperCase();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  const parts = [identity];
  if (rawId) parts.push(`#${rawId}`);
  if (roomCode) parts.push(String(roomCode).trim().toUpperCase());
  parts.push(`${hh}:${mm}`);
  return parts.join(' • ');
}
