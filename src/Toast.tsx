import { useCallback, useEffect, useRef, useState } from "react";
import { expireToast, showToast, TOAST_MS, type ToastState } from "./toast";

export function useToast(durationMs = TOAST_MS) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const nextId = useRef(0);
  const notify = useCallback((text: string) => {
    nextId.current += 1;
    setToast((current) => showToast(current, text, nextId.current));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = toast.id;
    const timer = setTimeout(() => setToast((current) => expireToast(current, id)), durationMs);
    return () => clearTimeout(timer);
  }, [toast, durationMs]);
  return { toast, notify };
}

/**
 * Temporary, non-blocking notification. The live region stays mounted so a
 * message is announced politely, and the element never takes focus or taps.
 */
export function Toast({ toast }: { toast: ToastState | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(8rem_+_env(safe-area-inset-bottom))] z-50 flex justify-center px-4"
    >
      {toast && (
        <p
          key={toast.id}
          className="max-w-full rounded-full bg-[#142d21] px-4 py-2 text-center text-sm text-white shadow-lg"
        >
          {toast.text}
        </p>
      )}
    </div>
  );
}
