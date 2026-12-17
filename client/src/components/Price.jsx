import { useEffect, useRef, useState } from 'react';
import { rupees } from '../utils/format';
import { BASE, stillMotion } from '../utils/motion';

/** The number runs quickly from the old amount to the new one. Screen readers only hear the new one. */
export function CountUp({ value }) {
  const [shown, setShown] = useState(value);
  const now = useRef(value);
  useEffect(() => {
    const from = now.current;
    if (from === value || from === undefined || value === undefined || stillMotion()) {
      now.current = value;
      setShown(value);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const step = (time) => {
      const t = Math.min(1, (time - start) / (BASE * 1000));
      now.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      setShown(now.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <><span aria-hidden="true">{rupees(shown)}</span><span className="sr-only">{rupees(value)}</span></>;
}

/** ₹349 and, on sale, the old price struck through. old goes first on the product page and second on cards. */
export default function Price({ option, oldFirst = false, className = '', oldClass = '' }) {
  const old = option?.compareAt && (
    <s className={`font-normal text-ink-soft ${oldClass}`}><span className="sr-only">Old price </span><CountUp value={option.compareAt} /></s>
  );
  return (
    <span className={`flex flex-wrap items-baseline gap-x-2 tabular-nums ${className}`}>
      {oldFirst && old}
      <span className="font-bold"><CountUp value={option?.price} /></span>
      {!oldFirst && old}
    </span>
  );
}
