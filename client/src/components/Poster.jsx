import { printSize } from '../config/mockup';
import CropPicture from './CropPicture';
import FadeImage from './FadeImage';

/**
 * A poster shown as a real print, in the true shape of its paper.
 * size "split" cuts one wide image into three A4 panels. crop is for customers' own photos (see utils/crop.js).
 * sizes is the normal <img sizes> value for the whole poster.
 */
export default function Poster({ src, alt, size = 'a4', landscape = false, crop, sizes = '50vw', eager = false, className = '', gap = '3%' }) {
  const { w, h, panels } = printSize({ size, landscape });
  const picture = (panel) => (crop
    ? <CropPicture src={src} crop={crop} alt={panel ? '' : alt} panel={panel} panels={panels} />
    : <FadeImage src={src} alt={panel ? '' : alt} sizes={sizes} eager={eager} />);
  if (panels > 1) {
    return (
      <div className={`flex w-full ${className}`} style={{ gap }}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="relative aspect-a4 flex-1 overflow-hidden bg-white shadow-paper">
            {/* One image three panels wide, moved along so each panel shows its own third */}
            {crop ? picture(i) : <div className="absolute inset-y-0 w-[300%]" style={{ left: `${-100 * i}%` }}>{picture(i)}</div>}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className={`w-full bg-white shadow-paper ${className}`}>
      {/* The white edge is a share of the print's own width, so it looks right at any size */}
      <div className="p-[3.5%]"><div className="relative overflow-hidden" style={{ aspectRatio: `${w} / ${h}` }}>{picture(0)}</div></div>
    </div>
  );
}
