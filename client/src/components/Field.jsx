import { useEffect, useId, useRef, useState } from 'react';
import { Check } from 'lucide-react';

/**
 * Label + input (or select / textarea) + message, wired together for screen readers.
 * error shakes in under the field. valid shows a tick. prefix sits inside the box, such as +91.
 */
export default function Field({ label, error, hint, valid = false, prefix, as: As = 'input', className = '', children, ...props }) {
  const id = useId();
  const note = error || hint;
  const tick = valid && !error;
  // Shake again if the same mistake is sent twice
  const [shake, setShake] = useState(0);
  const was = useRef(error);
  useEffect(() => {
    if (error && error !== was.current) setShake((n) => n + 1);
    was.current = error;
  }, [error]);
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <div key={shake} className={`relative ${shake && error ? 'animate-shake' : ''}`}>
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center border-r border-line px-3.5 text-ink-soft" aria-hidden="true">{prefix}</span>}
        <As
          id={id}
          className={`input ${prefix ? '!pl-[4.25rem]' : ''} ${tick ? (As === 'select' ? '!pr-16' : '!pr-11') : ''}`}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          {...props}
        >
          {children}
        </As>
        {tick && <Check size={20} className={`pointer-events-none absolute animate-pop text-success ${As === 'textarea' ? 'top-3.5' : 'top-1/2 -translate-y-1/2'} ${As === 'select' ? 'right-9' : 'right-3'}`} aria-hidden="true" />}
      </div>
      {note && <p id={`${id}-note`} role={error ? 'alert' : undefined} className={`mt-1.5 text-sm ${error ? 'animate-rise text-error' : 'text-ink-soft'}`}>{note}</p>}
    </div>
  );
}
