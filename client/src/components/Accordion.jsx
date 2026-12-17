import { useId, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

/**
 * Questions that open smoothly, one at a time. items is [{ id, question, answer }], where question and answer can be elements.
 * openAll shows every answer, for search results.
 */
export default function Accordion({ items, openAll = false, level: Heading = 'h3' }) {
  const [open, setOpen] = useState(null);
  const [closed, setClosed] = useState([]); // only with openAll
  const id = useId();
  const toggle = (key) => (openAll ? setClosed((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key])) : setOpen(open === key ? null : key));
  return (
    <div className="border-t border-line">
      {items.map((item) => {
        const on = openAll ? !closed.includes(item.id) : open === item.id;
        return (
          <div key={item.id} className="border-b border-line">
            <Heading>
              <button type="button" aria-expanded={on} aria-controls={`${id}-${item.id}`} onClick={() => toggle(item.id)} className="group flex w-full items-center justify-between gap-4 py-5 text-left text-[1.05rem] font-bold leading-snug">
                <span>{item.question}</span>
                <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${on ? 'bg-brand' : 'bg-surface group-hover:bg-line'}`} aria-hidden="true">
                  <Plus size={20} className={`absolute transition duration-300 ${on ? 'rotate-90 opacity-0' : ''}`} />
                  <Minus size={20} className={`absolute transition duration-300 ${on ? '' : '-rotate-90 opacity-0'}`} />
                </span>
              </button>
            </Heading>
            <div className={`grid transition-[grid-template-rows] duration-300 ${on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div id={`${id}-${item.id}`} inert={on ? undefined : ''} className={`overflow-hidden transition-opacity duration-300 ${on ? '' : 'opacity-0'}`}>
                <div className="max-w-[65ch] pb-6 pr-6 leading-relaxed text-ink-soft">{item.answer}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
