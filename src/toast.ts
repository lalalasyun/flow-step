export const TOAST_MS = 2600;

export type ToastState = { readonly id: number; readonly text: string };

/**
 * Picks the notification to display. Repeating the message already on screen
 * keeps that notification, so consecutive saves neither stack nor announce twice.
 */
export function showToast(current: ToastState | null, text: string, id: number): ToastState {
  return current?.text === text ? current : { id, text };
}

/** Clears only the notification whose own timer ran out. */
export function expireToast(current: ToastState | null, id: number): ToastState | null {
  return current?.id === id ? null : current;
}
