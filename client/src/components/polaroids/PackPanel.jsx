import { Check, Eye, LoaderCircle, Repeat2, ShoppingBag, Upload } from 'lucide-react';
import { plural, rupees } from '../../utils/format';

/** "23 / 40 photos" with a bar that fills up, and a tick when the pack is complete. */
export function PackProgress({ count, packSize, price, small = false }) {
  const full = count === packSize;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className={`flex items-center gap-2 font-bold ${small ? '' : 'text-lg'}`} role="status">
          {full && <span className="flex h-6 w-6 animate-pop items-center justify-center rounded-full bg-brand"><Check size={16} aria-hidden="true" /></span>}
          <span><span key={count} data-testid="pack-count" className="inline-block animate-pop tabular-nums">{count}</span> / {packSize} photos</span>
        </p>
        <p className={`font-bold tabular-nums ${small ? '' : 'text-2xl'}`}>{rupees(price)}</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10" aria-hidden="true"><div className="h-full w-full origin-left rounded-full bg-brand transition-transform duration-500" style={{ transform: `scaleX(${Math.min(1, count / packSize)})` }} /></div>
    </div>
  );
}

/** The main button: add more photos until the pack is full, then add it to the cart. */
export function PackButtons({ count, packSize, price, pack, uploading, onBrowse, onFill, onAdd, small = false }) {
  const left = packSize - count;
  const size = small ? 'grow whitespace-nowrap !px-3 text-sm sm:text-base' : 'w-full !px-3';
  if (left > 0) {
    return (
      <>
        <button type="button" className={`${count ? 'btn-dark' : 'btn-primary'} ${size}`} onClick={onBrowse}><Upload size={16} className="shrink-0" aria-hidden="true" /> {count ? `Add ${left} more photo${left === 1 ? '' : 's'}` : 'Choose your photos'}</button>
        {count > 0 && <button type="button" className={`btn-outline ${size}`} onClick={onFill}>{!small && <Repeat2 size={16} aria-hidden="true" />} {small ? 'Repeat to fill' : 'Fill by repeating my photos'}</button>}
      </>
    );
  }
  if (left < 0) return <p className="notice-error w-full">This pack is for {packSize} photos. Take out {plural(-left, 'photo')}.</p>;
  return (
    <button type="button" className={`btn-primary ${size}`} aria-busy={uploading > 0} onClick={onAdd}>
      {uploading > 0 ? <><LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Uploading {plural(uploading, 'photo')}</> : <><ShoppingBag size={16} aria-hidden="true" /> {pack.inCart ? 'Save pack' : 'Add pack to cart'} · {rupees(price)}</>}
    </button>
  );
}

export function PackPanel({ agreed, setAgreed, problem, onPreview, repeats, onReset, ...props }) {
  const { count, packSize, price } = props;
  return (
    <aside id="pack" className="card scroll-mt-24 space-y-4 bg-surface p-5 lg:sticky lg:top-24 lg:self-start" aria-label="Your pack">
      <PackProgress count={count} packSize={packSize} price={price} />
      <div className="space-y-2.5"><PackButtons {...props} /></div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="link inline-flex items-center gap-1.5 text-sm disabled:opacity-40" disabled={!count} onClick={onPreview}><Eye size={16} aria-hidden="true" /> Preview all {packSize}</button>
        {repeats && <button type="button" className="link text-sm" onClick={onReset}>Undo repeats</button>}
      </div>
      <div className="border-t border-line pt-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-snug">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} aria-invalid={problem?.where === 'rights' || undefined} className="h-5 w-5 shrink-0 accent-ink" />
          <span>I own these photos or have the right to print them.</span>
        </label>
        {problem && <p key={problem.id} role="alert" className="mt-2.5 animate-shake text-sm font-medium text-error">{problem.text}</p>}
      </div>
      <ul className="space-y-1.5 border-t border-line pt-4 text-sm text-ink-soft">
        <li>Free delivery. Paid online.</li>
        <li>Counts towards the minimum order, not towards combo offers.</li>
      </ul>
    </aside>
  );
}
