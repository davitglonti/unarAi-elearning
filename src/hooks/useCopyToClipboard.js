import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Shared clipboard copy hook with automatic reset timer.
 * Supports both single-target (`copied` boolean) and multi-target (`copiedKey` string/number) usage.
 */
export function useCopyToClipboard(resetMs = 2000) {
  const [copiedKey, setCopiedKey] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const copy = useCallback(
    async (text, key = '__default__') => {
      if (!text) return false;
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(String(text));
        }
        setCopiedKey(key);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, resetMs);
        return true;
      } catch {
        return false;
      }
    },
    [resetMs]
  );

  const isCopied = useCallback(
    (key = '__default__') => copiedKey === key,
    [copiedKey]
  );

  return {
    copy,
    copied: copiedKey !== null,
    copiedKey,
    isCopied,
  };
}
