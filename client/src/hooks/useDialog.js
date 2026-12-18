import { useEffect, useRef } from 'react';

// How many dialogs are open. The page only scrolls again when the last one closes, in whatever order they close.
let locks = 0;
function lockPage() {
  if (locks++ === 0) document.body.style.overflow = 'hidden';
}
function unlockPage() {
  locks = Math.max(0, locks - 1);
  if (locks === 0) document.body.style.overflow = '';
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Make a panel behave like a dialog: Escape closes it, Tab stays inside, the page behind does not scroll. */
export function useDialog(open, onClose) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    lockPage();
    const first = ref.current?.querySelector('[data-autofocus]') || ref.current?.querySelector(FOCUSABLE);
    first?.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll(FOCUSABLE)];
      const [start, end] = [items[0], items.at(-1)];
      if (e.shiftKey && document.activeElement === start) { e.preventDefault(); end?.focus(); }
      else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); start?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      unlockPage();
      previous?.focus?.();
    };
  }, [open]);

  return ref;
}
