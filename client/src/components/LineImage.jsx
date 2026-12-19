import { Images } from 'lucide-react';
import { imageUrl } from '../utils/image';
import { PACK } from '../utils/polaroid';
import CropPicture from './CropPicture';
import PackStack from './polaroids/PackStack';

/** Photos of a pack: in the cart, in the customer's order, or in the admin. */
const packOf = ({ photos, format, pack }) => (photos ? { format, prints: photos } : pack?.prints?.length ? { format: pack, prints: pack.prints.map((p) => ({ ...p, url: p.url || p.photo?.url })) } : null);

/** The small picture of a cart or order line. A customer's own photo shows only the part that will be printed, a pack a small pile. */
export default function LineImage({ line, alt = '', width = 240, className = 'h-24 w-[4.5rem]' }) {
  const { image, crop } = line;
  if (line.size === PACK) {
    const pack = packOf(line);
    return (
      <div className={`flex shrink-0 items-center justify-center ${className}`}>
        {pack ? <PackStack {...pack} className="h-full w-full" /> : <span className="flex h-full w-full items-center justify-center rounded bg-surface text-ink-soft"><Images size={20} aria-hidden="true" /></span>}
      </div>
    );
  }
  // From the server: a small watermarked copy, already cut to the customer's crop
  if (line.thumb) {
    return (
      <div className={`flex shrink-0 items-center justify-center ${className}`}>
        <img src={line.thumb} alt={alt} className="max-h-full max-w-full object-contain shadow-paper" />
      </div>
    );
  }
  const wide = crop && (crop.w * (crop.rotate % 180 ? crop.photoH : crop.photoW)) / (crop.h * (crop.rotate % 180 ? crop.photoW : crop.photoH));
  return (
    <div className={`flex shrink-0 items-center justify-center ${className}`}>
      {crop ? (
        <div className={`relative overflow-hidden bg-line shadow-paper ${wide > 0.75 ? 'w-full' : 'h-full'}`} style={{ aspectRatio: wide }}>
          <CropPicture src={imageUrl(image, width * 2)} crop={crop} alt={alt} />
        </div>
      ) : (
        <img src={imageUrl(image, width)} alt={alt} className="max-h-full max-w-full object-contain shadow-paper" />
      )}
    </div>
  );
}
