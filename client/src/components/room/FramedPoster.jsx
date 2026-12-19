import avif576 from '../../assets/mockups/room-frame-576.avif';
import avif1152 from '../../assets/mockups/room-frame-1152.avif';
import webp576 from '../../assets/mockups/room-frame-576.webp';
import webp1152 from '../../assets/mockups/room-frame-1152.webp';
import CropPicture from '../CropPicture';
import FadeImage from '../FadeImage';

/**
 * The living room with one black frame (src/assets/mockups/room-frame.jpg). If you change the photo, run
 * "npm run images" and measure the inside of the frame again, in pixels of the photo.
 */
const PHOTO = { width: 1152, height: 1366 };
const FRAME = { left: 332, top: 100, right: 821, bottom: 740 }; // the outside of the black frame
const INSIDE = { left: 338, top: 107, w: 477, h: 627 }; // the white card inside it, covered by the poster

// How much of the picture the frame fills, by where it is shown
const FILL = { card: 0.85, gallery: 0.78, wide: 0.62 };

/** The part of the photo in view: the frame in the middle, filling `fill` of the height, in the box's shape. */
function viewOf(aspect, fill) {
  const fh = FRAME.bottom - FRAME.top;
  let h = Math.min(PHOTO.height, fh / fill);
  let w = h * aspect;
  if (w > PHOTO.width) {
    w = PHOTO.width;
    h = w / aspect;
  }
  const cx = (FRAME.left + FRAME.right) / 2;
  const cy = (FRAME.top + FRAME.bottom) / 2;
  const x = Math.min(Math.max(cx - w / 2, 0), PHOTO.width - w);
  const y = Math.min(Math.max(cy - h / 2, 0), PHOTO.height - h);
  return { x, y, w, h };
}

/**
 * A poster, or a customer's photo, in the black frame of the living room photo. It covers the whole inside of the
 * frame (cut to fill from the middle), with a light inner shadow. A customer's photo shows the moment it is chosen.
 *   look: "card" (frame close up, for product cards), "gallery" (product page) or "wide" (more of the room)
 *   crop: for customers' photos (utils/crop.js); without it src fills the frame
 *   no src: the frame stays as in the photo, saying "Upload your images here"
 */
export default function FramedPoster({ src, crop, alt = '', look = 'gallery', aspect = 1, eager = false, sizes = '50vw', className = '' }) {
  const view = viewOf(aspect, FILL[look]);
  const pct = (n, of) => `${(n / of) * 100}%`;
  const big = look !== 'card';
  return (
    <div className={`relative overflow-hidden bg-[#EFE6DC] ${className}`} style={{ aspectRatio: aspect }}>
      <picture>
        <source type="image/avif" srcSet={`${avif576} 576w, ${avif1152} 1152w`} sizes={big ? '(min-width: 1024px) 640px, 100vw' : '(min-width: 1024px) 300px, 60vw'} />
        <img
          src={big ? webp1152 : webp576}
          srcSet={`${webp576} 576w, ${webp1152} 1152w`}
          sizes={big ? '(min-width: 1024px) 640px, 100vw' : '(min-width: 1024px) 300px, 60vw'}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          className="absolute max-w-none select-none"
          style={{ left: pct(-view.x, view.w), top: pct(-view.y, view.h), width: pct(PHOTO.width, view.w), height: pct(PHOTO.height, view.h) }}
        />
      </picture>
      {src && (
      <div
        className="absolute overflow-hidden bg-white"
        style={{ left: pct(INSIDE.left - view.x, view.w), top: pct(INSIDE.top - view.y, view.h), width: pct(INSIDE.w, view.w), height: pct(INSIDE.h, view.h) }}
      >
        {crop ? <CropPicture src={src} crop={crop} alt={alt} /> : <FadeImage src={src} alt={alt} sizes={sizes} eager={eager} />}
        <span className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgb(0_0_0/.08),inset_0_3px_10px_rgb(0_0_0/.22)]" aria-hidden="true" />
      </div>
      )}
    </div>
  );
}
