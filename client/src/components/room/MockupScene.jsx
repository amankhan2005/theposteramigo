import { isSplit } from '../../config/mockup';
import { SPLIT_GAP_IN } from '../../config/room';
import CropPicture from '../CropPicture';
import FadeImage from '../FadeImage';

/** The room photo of a mockup: our own files come in two widths, Cloudinary makes any width. */
export function mockupSrc(image, width = 1280) {
  if (!image?.url) return '';
  if (image.url.startsWith('/mockups/')) return image.url.replace(/\.jpg$/, `-${width <= 800 ? Math.round(image.width / 2) : image.width}.webp`);
  return image.url.includes('/upload/') ? image.url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`) : image.url;
}

/**
 * What fills one spot of a mockup: the picture covers the whole inside of the frame (the placeholder text never
 * shows), cut to fill from the middle. A split spot shows three panels with thin gaps.
 * fill: { src, crop } or null.
 */
export function SpotPicture({ fill, size, alt = '', sizes = '20vw', eager = false }) {
  if (!fill) return null;
  const panels = isSplit(size) ? 3 : 1;
  const picture = (i) => (fill.crop
    ? <CropPicture src={fill.src} crop={fill.crop} alt={i ? '' : alt} panel={i} panels={panels} />
    : panels > 1
      ? <div className="absolute inset-y-0" style={{ width: '300%', left: `${-100 * i}%` }}><FadeImage src={fill.src} alt={i ? '' : alt} sizes={sizes} eager={eager} /></div>
      : <FadeImage src={fill.src} alt={alt} sizes={sizes} eager={eager} />);
  if (panels === 1) return <div className="in-frame absolute inset-0 overflow-hidden bg-white">{picture(0)}</div>;
  return (
    <div className="absolute inset-0 flex bg-white" style={{ gap: `${(SPLIT_GAP_IN / 26) * 100}%` }}>
      {[0, 1, 2].map((i) => <div key={i} className="in-frame relative flex-1 overflow-hidden">{picture(i)}</div>)}
    </div>
  );
}

/**
 * A room photo with frames. children is a function (slot, style) that draws what goes in each frame; style places
 * it over the frame's inner area. The photo keeps its own shape; the spots are in percent of it.
 */
export default function MockupScene({ mockup, children, className = '', sizes = '(min-width: 1024px) 60vw, 100vw', eager = false, alt }) {
  const { image } = mockup;
  return (
    <div className={`relative overflow-hidden bg-surface ${className}`} style={{ aspectRatio: `${image.width} / ${image.height}` }}>
      <img
        src={mockupSrc(image, 1280)}
        srcSet={image.url.startsWith('/mockups/') ? `${mockupSrc(image, 600)} ${Math.round(image.width / 2)}w, ${mockupSrc(image, 1600)} ${image.width}w` : [640, 960, 1280, 1600].map((w) => `${mockupSrc(image, w)} ${w}w`).join(', ')}
        sizes={sizes}
        alt={alt ?? `${mockup.name}, a room with ${mockup.slots.length > 1 ? `${mockup.slots.length} frames` : 'a frame'}`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        className="absolute inset-0 h-full w-full select-none"
      />
      {mockup.slots.map((slot) => children?.(slot, { left: `${slot.x}%`, top: `${slot.y}%`, width: `${slot.w}%`, height: `${slot.h}%` }))}
    </div>
  );
}
