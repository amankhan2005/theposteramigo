import { useEffect, useRef, useState } from 'react';

/** [ref, true while that element is on the screen] */
export function useOnScreen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, seen];
}
