import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Goes to the part of the page named in the address, such as /faq#size-guide, once the page is ready. */
export function useHashScroll(ready = true) {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (!ready || !hash) return undefined;
    const frame = requestAnimationFrame(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, [ready, hash, key]);
}
