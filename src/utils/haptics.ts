export function triggerHaptic(type: 'light' | 'medium' | 'selection' = 'light'): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    const pattern = type === 'medium' ? 18 : type === 'selection' ? 6 : 10;
    navigator.vibrate(pattern);
  } catch {
    // Ignore unsupported devices
  }
}
