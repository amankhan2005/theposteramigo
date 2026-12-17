import { useLayoutEffect, useRef } from 'react';
import { EASE_CSS, stillMotion } from '../utils/motion';

/** When key changes and the element gets a new size, it grows or shrinks there smoothly, with transform only. */
export function useResize(key) {
  const ref = useRef(null);
  const last = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const now = { w: el.offsetWidth, h: el.offsetHeight };
    const was = last.current;
    last.current = now;
    if (!was || !now.w || (was.w === now.w && was.h === now.h) || stillMotion()) return;
    el.animate([{ transform: `scale(${was.w / now.w}, ${was.h / now.h})` }, { transform: 'none' }], { duration: 400, easing: EASE_CSS });
  }, [key]);
  return ref;
}
