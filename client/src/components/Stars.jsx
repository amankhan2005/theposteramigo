import { Star } from 'lucide-react';

export default function Stars({ value, size = 16 }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= value ? 'fill-ink text-ink' : 'text-ink/25'} aria-hidden="true" />
      ))}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <fieldset>
      <legend className="label">Your rating</legend>
      <div className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer rounded p-1 focus-within:outline focus-within:outline-2 focus-within:outline-ink">
            <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
            <span className="sr-only">{n} star{n > 1 ? 's' : ''}</span>
            <Star size={24} className={n <= value ? 'fill-ink text-ink' : 'text-ink/30'} aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
