import { useEffect, type RefObject } from 'react';

/**
 * Keyboard focus for a pop-up panel: moves focus into the panel when it opens
 * (so Tab continues inside it and screen readers announce it) and gives focus
 * back to whatever had it before, usually the button that opened it, when it
 * closes. Without this, keyboard users are left behind on the button while
 * the panel is open, and dropped at the top of the page once it closes.
 *
 * The panel element needs `tabIndex={-1}` to be focusable.
 */
export function usePanelFocus(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      // the opener may be gone by now (e.g. the whole interface was hidden)
      if (previous && previous !== document.body && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [ref]);
}
