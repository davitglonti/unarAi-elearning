const recentSignatures = new Map();
const DEDUPE_WINDOW_MS = 10_000;

/**
 * Lightweight structured client error reporter.
 * Logs consistently and automatically forwards to window.Sentry when configured.
 */
export function reportError(error, context = {}) {
  const errObj = error instanceof Error ? error : new Error(String(error || 'Unknown error'));
  const signature = `${errObj.name}:${errObj.message}:${context.source || 'web'}`;
  const now = Date.now();
  const lastSeen = recentSignatures.get(signature) || 0;

  if (now - lastSeen < DEDUPE_WINDOW_MS) {
    return false;
  }
  recentSignatures.set(signature, now);

  // Prevent unbounded growth
  if (recentSignatures.size > 100) {
    const oldestKey = recentSignatures.keys().next().value;
    if (oldestKey) recentSignatures.delete(oldestKey);
  }

  const payload = {
    source: context.source || 'web',
    message: errObj.message,
    name: errObj.name,
    url: typeof window !== 'undefined' ? window.location.pathname : '',
    timestamp: new Date(now).toISOString(),
    ...context,
  };

  console.error('[UnarAi Error]', payload, errObj);

  try {
    if (typeof window !== 'undefined' && typeof window.Sentry?.captureException === 'function') {
      window.Sentry.captureException(errObj, { extra: payload });
    }
  } catch {
    // Never throw from error reporter
  }

  return true;
}

export function resetErrorDeduplication() {
  recentSignatures.clear();
}
