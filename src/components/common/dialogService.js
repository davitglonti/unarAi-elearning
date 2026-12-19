const TOAST_EVENT = 'unarai-toast';
const CONFIRM_EVENT = 'unarai-confirm';

/**
 * Show a lightweight non-blocking toast notification.
 * @param {string} message
 * @param {'info' | 'success' | 'warning' | 'error'} [type='info']
 * @param {number} [durationMs=4000]
 */
export function notify(message, type = 'info', durationMs = 4000) {
  if (!message) return;
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, {
    detail: {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      message: String(message),
      type,
      durationMs,
    },
  }));
}

/**
 * Open an in-app confirmation modal and resolve with true/false.
 * @param {string} message
 * @param {{ title?: string, confirmLabel?: string, cancelLabel?: string, danger?: boolean }} [options]
 * @returns {Promise<boolean>}
 */
export function confirmDialog(message, options = {}) {
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent(CONFIRM_EVENT, {
      detail: {
        message: String(message || ''),
        title: options.title || (options.danger ? 'დადასტურება' : 'გთხოვთ დაადასტუროთ'),
        confirmLabel: options.confirmLabel || (options.danger ? 'წაშლა' : 'დადასტურება'),
        cancelLabel: options.cancelLabel || 'გაუქმება',
        danger: Boolean(options.danger),
        resolve,
      },
    }));
  });
}

export const DIALOG_EVENTS = {
  TOAST_EVENT,
  CONFIRM_EVENT,
};
