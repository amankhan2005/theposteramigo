import { Check } from 'lucide-react';

/** Contact, Address, Payment. The line fills as the customer moves on, and finished steps can be opened again. */
export default function StepBar({ steps, current, reachable, onGo }) {
  return (
    <ol className="relative flex justify-between" aria-label="Checkout steps">
      <span className="absolute left-[2.25rem] right-[2.25rem] top-[1.0625rem] h-0.5 overflow-hidden bg-line" aria-hidden="true">
        <span className="block h-full origin-left bg-brand transition-transform duration-[400ms]" style={{ transform: `scaleX(${current / (steps.length - 1)})` }} />
      </span>
      {steps.map((name, i) => {
        const done = i < current;
        const here = i === current;
        return (
          <li key={name} className="relative w-[4.5rem]">
            <button type="button" disabled={i > reachable || here} onClick={() => onGo(i)} aria-current={here ? 'step' : undefined} className="group flex w-full flex-col items-center gap-1.5">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full border-2 bg-white font-bold transition-colors duration-300 ${done ? '!bg-brand border-brand' : here ? 'border-ink !bg-ink text-white' : 'border-line text-ink-soft'}`}>
                {done ? <Check size={20} className="animate-pop" aria-hidden="true" /> : i + 1}
              </span>
              <span className={`text-sm ${here ? 'font-bold' : 'text-ink-soft'} ${done ? 'group-hover:underline' : ''}`}>{name}<span className="sr-only">{done ? ', done, edit' : ''}</span></span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
