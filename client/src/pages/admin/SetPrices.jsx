import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { adminPath } from '../../utils/adminHost';
import { imageUrl } from '../../utils/image';
import { attempt } from './ui';

const SIZES = [['a5', 'A5'], ['a4', 'A4'], ['a3', 'A3'], ['13x19', '13 × 19 in']];

/** One set: its price for the whole set and the size of its posters. Saved on its own, outside the settings form. */
function SetRow({ set, onSaved }) {
  const [price, setPrice] = useState(set.price ?? '');
  const [size, setSize] = useState(set.setSize || 'a4');
  const changed = String(price) !== String(set.price ?? '') || size !== (set.setSize || 'a4');
  const save = async () => (await attempt(() => api.put(`/admin/sets/${set._id}`, { price: price === '' ? null : Number(price), setSize: size }), 'Set saved')) && onSaved();
  return (
    <li className="flex flex-wrap items-end gap-3 p-4">
      {set.image && <img src={imageUrl(set.image, 120)} alt="" className="h-14 w-11 rounded object-cover" />}
      <div className="min-w-[10rem] flex-1">
        <Link to={adminPath(`products/${set._id}`)} className="font-medium underline-offset-2 hover:underline">{set.title}</Link>
        <p className="text-sm text-ink-soft">{set.code} · {set.count} posters{!set.isActive && ' · hidden'}{set.price == null && ' · not for sale until it has a price'}</p>
      </div>
      <label className="block"><span className="label">Price of the set (₹)</span><input className="input !w-32" type="number" min="1" inputMode="numeric" placeholder="Not sold" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      <label className="block"><span className="label">Each poster</span><select className="input" value={size} onChange={(e) => setSize(e.target.value)}>{SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <button type="button" className="btn-dark btn-sm" disabled={!changed} onClick={save}>Save</button>
    </li>
  );
}

/** Settings > Sets: products sold as a set of several posters (such as "CR7, set of 12"), each with one price. */
export default function SetPrices() {
  const { data, reload } = useFetch('/admin/sets');
  if (!data?.sets.length) return null;
  return (
    <section>
      <h2 className="text-xl">Sets</h2>
      <p className="mb-4 mt-1 text-ink-soft">A set is sold whole, for one price. Combo offers do not apply to sets, but they count towards the minimum order. A set without a price is not for sale.</p>
      <ul className="card divide-y divide-line">{data.sets.map((s) => <SetRow key={s._id} set={s} onSaved={reload} />)}</ul>
    </section>
  );
}
