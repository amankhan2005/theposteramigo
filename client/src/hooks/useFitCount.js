import { useLayoutEffect, useRef, useState } from 'react';

/**
 * How many items fit on one line. Put `room` on the space available and `ruler` on a hidden
 * copy of the full row: first the items that may drop off (marked data-optional), then the ones that always stay.
 */
export function useFitCount(deps) {
  const room = useRef(null);
  const ruler = useRef(null);
  const [count, setCount] = useState(0);
  useLayoutEffect(() => {
    const measure = () => {
      if (!room.current || !ruler.current) return;
      const gap = parseFloat(getComputedStyle(ruler.current).columnGap) || 0;
      const items = [...ruler.current.children];
      const widthOf = (el) => el.getBoundingClientRect().width + gap;
      const optional = items.filter((el) => el.dataset.optional);
      let left = room.current.clientWidth + gap - items.filter((el) => !el.dataset.optional).reduce((sum, el) => sum + widthOf(el), 0);
      let fits = 0;
      for (const el of optional) {
        left -= widthOf(el);
        if (left < 0) break;
        fits += 1;
      }
      setCount(fits);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(room.current);
    observer.observe(ruler.current); // the font arriving changes the widths
    measure();
    return () => observer.disconnect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return { room, ruler, count };
}
