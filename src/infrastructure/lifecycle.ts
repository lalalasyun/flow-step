// The host may suspend the WebView. These events are recovery hints, not a
// promise that JavaScript can execute while the phone is locked.
export function onForegroundRecovery(recover: () => void) {
  const onVisibility = () => {
    if (document.visibilityState === "visible") recover();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("focus", recover);
  window.addEventListener("pageshow", recover);
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("focus", recover);
    window.removeEventListener("pageshow", recover);
  };
}

// Keep the embedded app at its normal scale without swallowing single-finger
// scrolling, input focus or keyboard events. WKWebView host settings may still
// override the page's zoom policy.
export function preventAppZoom() {
  const preventGesture = (event: Event) => event.preventDefault();
  const preventPinch = (event: TouchEvent) => {
    if (event.touches.length > 1) event.preventDefault();
  };
  document.addEventListener("gesturestart", preventGesture, { passive: false });
  document.addEventListener("gesturechange", preventGesture, { passive: false });
  document.addEventListener("touchmove", preventPinch, { passive: false });
  return () => {
    document.removeEventListener("gesturestart", preventGesture);
    document.removeEventListener("gesturechange", preventGesture);
    document.removeEventListener("touchmove", preventPinch);
  };
}
