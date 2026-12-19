import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import WallBuilder from '../components/builder/WallBuilder';
import { draftActions } from '../components/builder/useWallDraft';
import { spotRatio } from '../components/builder/walls';
import Breadcrumb from '../components/Breadcrumb';
import Seo from '../components/Seo';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { loadWalls } from '../hooks/useWalls';

/** The view of a photo that gives this crop again (the opposite of cropTo in utils/crop.js). */
function viewOf(crop, ratio) {
  const turned = crop.rotate % 180;
  const W = turned ? crop.photoH : crop.photoW;
  const H = turned ? crop.photoW : crop.photoH;
  const widest = Math.min(W, H * ratio);
  return { zoom: Math.max(1, widest / W / crop.w), cx: crop.x + crop.w / 2, cy: crop.y + crop.h / 2, rotate: crop.rotate };
}

/**
 * "Edit wall" in the cart opens the builder with that wall: its layout and every spot as it was. Adding it again
 * replaces the old line.
 */
function useEditFromCart() {
  const [params, setParams] = useSearchParams();
  const { items, totals } = useCart();
  const key = params.get('edit');
  useEffect(() => {
    if (!key) return;
    const item = items.find((i) => i.key === key);
    if (!item?.wall) return;
    const line = totals?.lines[key];
    const spots = item.spots || line?.wall?.slots;
    if (!spots) return; // wait for the prices
    loadWalls().then((data) => {
      const source = item.wall.source === 'layout' ? data.layouts : data.mockups;
      const wall = source.find((w) => w._id === item.wall.id);
      if (!wall) return;
      const fills = {};
      for (const sent of item.wall.slots) {
        const spot = spots.find((s) => s.n === sent.n);
        const slot = wall.slots.find((s) => s.n === sent.n);
        if (!spot || !slot) continue;
        if (sent.photo) {
          const ratio = spotRatio(slot.size);
          fills[sent.n] = { type: 'photo', photo: { url: spot.image, public_id: sent.photo.public_id, width: sent.crop.photoW, height: sent.crop.photoH, id: sent.photo.public_id }, view: viewOf(sent.crop, ratio) };
        } else {
          fills[sent.n] = { type: 'poster', product: { _id: sent.productId, title: spot.title, code: spot.code, slug: spot.slug, image: spot.image, type: slot.size.startsWith('split') ? 'split' : 'a4' } };
        }
      }
      draftActions.load(`${item.wall.source}:${item.wall.id}`, fills, key);
      setParams({}, { replace: true });
    });
  }, [key, items, totals]); // eslint-disable-line react-hooks/exhaustive-deps
}

export default function BuildWall() {
  const { settings } = useStore();
  const [params] = useSearchParams();
  useEditFromCart();
  return (
    <div className="wrap pb-16 pt-5 lg:pb-24 lg:pt-8">
      <Seo title="Build your wall" description={`Pick a layout, fill every spot with posters or your own photos, and see the whole wall at its real size. ${settings.wallCollectionDiscount || 20}% off every wall, free delivery across India.`} />
      <Breadcrumb items={[['Build your wall', '/build-your-wall']]} />
      <div className="mt-5"><WallBuilder heading="h1" start={params.get('wall') || undefined} /></div>
    </div>
  );
}
