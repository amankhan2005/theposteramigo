import { CheckCircle2, LoaderCircle, ShoppingBag, TriangleAlert } from 'lucide-react';
import { usePhotoPoster } from './usePhotoPoster';

/** How well the photo will print at the chosen size. The bar fills up to the sharpness of the print. */
export function QualityMeter({ dark = false }) {
  const { quality, photo } = usePhotoPoster();
  if (!quality) return <p className="text-sm text-ink-soft">We check the sharpness as soon as you choose a photo.</p>;
  const Icon = quality.sharp ? CheckCircle2 : TriangleAlert;
  return (
    <div role="status" data-testid="quality">
      <p className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-bold"><Icon size={20} aria-hidden="true" /> {quality.level}</span>
        <span className={`text-sm ${dark ? 'text-mist' : 'text-ink-soft'}`}>{photo.width} × {photo.height} px</span>
      </p>
      <div className={`mt-2.5 h-2 overflow-hidden rounded-full ${dark ? 'bg-white/20' : 'bg-ink/10'}`} aria-hidden="true">
        <div key={photo.url} className="h-full origin-left animate-fill rounded-full bg-brand transition-transform duration-500" style={{ transform: `scaleX(${quality.fill})` }} />
      </div>
      <p className={`mt-2 text-sm ${dark ? 'text-mist' : 'text-ink-soft'}`}>{quality.advice}.</p>
    </div>
  );
}

export function RightsCheck() {
  const { agreed, setAgreed, problem } = usePhotoPoster();
  const wrong = problem?.where === 'rights';
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 leading-snug">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} aria-invalid={wrong || undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
        <span>This is my photo, or I have permission to print it.</span>
      </label>
      {wrong && <p key={problem.id} role="alert" className="mt-2 w-fit animate-shake rounded bg-white px-2 py-0.5 text-sm font-medium text-error">{problem.text}</p>}
    </div>
  );
}

export function AddButton({ className = '', dark = false }) {
  const { addToCart, busy, progress } = usePhotoPoster();
  return (
    <button type="button" onClick={(e) => addToCart(e.currentTarget)} aria-busy={busy} className={`${dark ? 'btn-dark' : 'btn-primary'} relative overflow-hidden ${className}`}>
      {busy && <span className="absolute inset-y-0 left-0 w-full origin-left bg-brand-pressed transition-transform duration-200" style={{ transform: `scaleX(${progress / 100})` }} aria-hidden="true" />}
      <span className="relative flex items-center gap-2">
        {busy ? <><LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> {progress < 100 ? `Uploading ${progress}%` : 'Finishing…'}</> : <><ShoppingBag size={16} aria-hidden="true" /> Add to cart</>}
      </span>
    </button>
  );
}

/** Anything that went wrong while uploading. */
export function UploadProblem() {
  const { problem } = usePhotoPoster();
  return problem?.where === 'upload' ? <p key={problem.id} role="alert" className="notice-error animate-shake">{problem.text}</p> : null;
}
