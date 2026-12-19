import { ArrowDown, ArrowUp } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useFetch } from '../../hooks/useFetch';
import Field from '../../components/Field';
import { ImageUploader } from './ui';

/** Every collection and category, also the empty ones. Shared by the admin pages that deal with them. */
export function useShelves() {
  const { data, error, reload } = useFetch('/admin/collections');
  const { reloadCollections } = useStore();
  return { data, error, reload: () => { reload(); reloadCollections(); } };
}

/** A category menu, grouped by collection. */
export const CategoryOptions = ({ shelves, skip }) => (
  <>
    {shelves.collections.map((c) => (
      <optgroup key={c._id} label={c.name}>{(c.categories ?? []).filter((x) => x._id !== skip).map((x) => <option key={x._id} value={x._id}>{x.name}</option>)}</optgroup>
    ))}
  </>
);

export const toCover = (c) => (c?.url ? { url: c.url, public_id: c.public_id } : null);

export function CoverField({ draft, setDraft }) {
  return (
    <div>
      <p className="label">Cover picture (optional)</p>
      <ImageUploader max={1} images={draft.coverImage?.url ? [draft.coverImage] : []} onChange={([image]) => setDraft((d) => ({ ...d, coverImage: image || null }))} />
      <p className="mt-2 text-sm text-ink-soft">Leave empty to use its sharpest and most colourful poster.</p>
    </div>
  );
}

export function HomeRowField({ draft, setDraft }) {
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      <label className="flex min-h-[2.875rem] items-center gap-2.5"><input type="checkbox" className="h-5 w-5 accent-ink" checked={draft.featuredOnHome} onChange={(e) => setDraft({ ...draft, featuredOnHome: e.target.checked })} /> Row on the home page</label>
      {draft.featuredOnHome && <Field label="Position of the row" type="number" min={0} max={999} className="w-44" value={draft.homeOrder} onChange={(e) => setDraft({ ...draft, homeOrder: e.target.value })} />}
    </div>
  );
}

export const Arrows = ({ name, first, last, onMove }) => (
  <span className="flex flex-col">
    <button type="button" className="px-1 disabled:opacity-25" disabled={first} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}><ArrowUp size={16} /></button>
    <button type="button" className="px-1 disabled:opacity-25" disabled={last} onClick={() => onMove(1)} aria-label={`Move ${name} down`}><ArrowDown size={16} /></button>
  </span>
);

export const counts = ({ live, drafts }) => `${live} in the shop${drafts ? `, ${drafts} draft${drafts > 1 ? 's' : ''}` : ''}`;
