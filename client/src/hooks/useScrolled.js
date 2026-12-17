import { useEffect, useState } from 'react';

/** True once the page has scrolled past `down`, false again near the top. The gap between the two stops flicker. */
export function useScrolled(down = 64, up = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled((was) => window.scrollY > (was ? up : down));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [down, up]);
  return scrolled;
}
