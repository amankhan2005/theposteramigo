import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useDialog } from '../hooks/useDialog';

const PLACES = {
  center: ['items-center justify-center p-4', 'max-h-[90dvh] w-full max-w-2xl animate-rise rounded-2xl'],
  wide: ['items-center justify-center p-2 sm:p-4', 'max-h-[94dvh] w-full max-w-5xl animate-rise rounded-2xl'],
  bottom: ['items-end justify-center', 'max-h-[85dvh] w-full max-w-lg animate-sheet rounded-t-2xl pb-[env(safe-area-inset-bottom)]'],
  right: ['justify-end', 'h-[100dvh] w-full max-w-lg animate-slide'],
};

/** A dialog in the middle, from the bottom or from the right. It sits outside the page, so nothing can cut it off. */
export default function Modal({ title, onClose, place = 'center', footer, children }) {
  const ref = useDialog(true, onClose);
  const [outer, inner] = PLACES[place];
  return createPortal(
    <div className={`fixed inset-0 z-50 flex animate-fade bg-ink/40 ${outer}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section ref={ref} role="dialog" aria-modal="true" aria-label={title} className={`flex flex-col bg-white text-ink ${inner}`}>
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5 sm:px-5">
          <h2 className="text-xl">{title}</h2>
          <button type="button" className="icon-btn -mr-2" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5">{children}</div>
        {footer && <div className="border-t border-line px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-5">{footer}</div>}
      </section>
    </div>,
    document.body
  );
}
