import { describe, it, expect, beforeEach, vi } from 'vitest';
import { reportError, resetErrorDeduplication } from '../errorReporting';

describe('errorReporting', () => {
  beforeEach(() => {
    resetErrorDeduplication();
    vi.restoreAllMocks();
    delete window.Sentry;
  });

  it('logs and deduplicates identical errors within window', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(reportError(new Error('Boom'), { source: 'unit-test' })).toBe(true);
    expect(reportError(new Error('Boom'), { source: 'unit-test' })).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('forwards exceptions to window.Sentry when available', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const captureException = vi.fn();
    window.Sentry = { captureException };

    const err = new Error('Fatal crash');
    reportError(err, { source: 'checkout' });

    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException.mock.calls[0][0]).toBe(err);
  });
});
