const SLICE_BYTES = 1024 * 1024; // 1 MB head + 1 MB tail

async function sha256Hex(arrayBuffer) {
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic lightweight hash when Web Crypto is unavailable
  const bytes = new Uint8Array(arrayBuffer);
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i += 64) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * Computes a fast deterministic content fingerprint (~20-80ms even for 2GB videos)
 * using file size + SHA-256 of first 1MB and last 1MB.
 */
export async function computeFastFileFingerprint(file) {
  if (!file) return '';
  const size = Number(file.size || 0);
  const headSlice = file.slice(0, Math.min(SLICE_BYTES, size));
  const tailStart = Math.max(0, size - SLICE_BYTES);
  const tailSlice = file.slice(tailStart, size);

  const [headBuf, tailBuf] = await Promise.all([
    headSlice.arrayBuffer(),
    tailSlice.arrayBuffer(),
  ]);

  const [headHash, tailHash] = await Promise.all([
    sha256Hex(headBuf),
    sha256Hex(tailBuf),
  ]);

  return `v1:${size}:${headHash.slice(0, 24)}:${tailHash.slice(0, 24)}`;
}
