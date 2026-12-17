import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { EASE_CSS, stillMotion } from '../utils/motion';

/**
 * Questions that open smoothly. The answer fades in while the questions below slide to their new place.
 * Only transform and opacity move, so it stays smooth on slow phones.
 */
export default function Accordion({ items }) {
  const [open, setOpen] = useState(null);
  const list = useRef(null);
  const before = useRef(null);
  const id = useId();

  const toggle = (i) => {
    before.current = [...list.current.children].map((el) => el.offsetTop);
    setOpen(open === i ? null : i);
  };
  useLayoutEffect(() => {
    if (!before.current || stillMotion()) return;
    [...list.current.children].forEach((el, i) => {
      const moved = before.current[i] - el.offsetTop;
      if (moved) el.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 300, easing: EASE_CSS });
    });
    before.current = null;
  }, [open]);

  return (
    <div ref={list} className="relative border-t border-line">
      {items.map(([question, answer], i) => {
        const on = open === i;
        return (
          <div key={question} className="border-b border-line bg-white">
            <h3 className="!font-medium">
              <button type="button" aria-expanded={on} aria-controls={`${id}-${i}`} onClick={() => toggle(i)} className="flex w-full items-center justify-between gap-4 py-5 text-left">
                {question}
                <Plus size={20} className={`shrink-0 transition-transform duration-300 ${on ? 'rotate-45' : ''}`} aria-hidden="true" />
              </button>
            </h3>
            {on && <p id={`${id}-${i}`} className="max-w-[65ch] animate-rise pb-6 text-ink-soft">{answer}</p>}
          </div>
        );
      })}
    </div>
  );
}
