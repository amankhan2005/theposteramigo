import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * A bar fixed to the bottom of phone and tablet screens. It sits outside the page, so page transitions do not move it.
 * tall: two rows, so the page needs more room under it. shown slides it in and out, for pages where the same button is also in the page.
 */
export default function BottomBar({ shown = true, tall = false, children }) {
  useEffect(() => {
    document.body.classList.toggle('has-bar', shown);
    document.body.classList.toggle('has-tall-bar', shown && tall);
    return () => document.body.classList.remove('has-bar', 'has-tall-bar');
  }, [shown, tall]);
  return createPortal(
    <div inert={shown ? undefined : ''} className={`bottom-bar fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] transition duration-300 lg:hidden ${shown ? '' : 'pointer-events-none translate-y-full opacity-0'}`}>
      <div className="wrap flex items-center gap-5 py-3">{children}</div>
    </div>,
    document.body
  );
}
