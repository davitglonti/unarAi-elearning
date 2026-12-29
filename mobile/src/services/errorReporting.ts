export interface ErrorReportContext {
  source?: string;
  screen?: string;
  [key: string]: unknown;
}

const recentSignatures = new Map<string, number>();
const DEDUPE_WINDOW_MS = 10_000;

/**
 * Lightweight structured mobile error reporter.
 * Deduplicates rapid repeated failures and forwards to global Sentry hook if installed.
 */
export function reportMobileError(error: unknown, context: ErrorReportContext = {}): boolean {
  const errObj = error instanceof Error ? error : new Error(String(error ?? 'Unknown error'));
  const signature = `${errObj.name}:${errObj.message}:${context.source || 'mobile'}`;
  const now = Date.now();
  const lastSeen = recentSignatures.get(signature) ?? 0;

  if (now - lastSeen < DEDUPE_WINDOW_MS) {
    return false;
  }
  recentSignatures.set(signature, now);

  if (recentSignatures.size > 100) {
    const oldestKey = recentSignatures.keys().next().value;
    if (oldestKey) recentSignatures.delete(oldestKey);
  }

  const payload = {
    source: context.source || 'mobile',
    message: errObj.message,
    name: errObj.name,
    timestamp: new Date(now).toISOString(),
    ...context,
  };

  console.error('[UnarAi Mobile Error]', payload, errObj);

  try {
    const g = globalThis as unknown as {
      Sentry?: { captureException?: (err: Error, hint?: { extra?: Record<string, unknown> }) => void };
    };
    g.Sentry?.captureException?.(errObj, { extra: payload });
  } catch {
    // Never throw from reporter
  }

  return true;
}
