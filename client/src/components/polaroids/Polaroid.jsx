import { useEffect, useState } from 'react';
import { captionSize, filterStyle, polaroidLayout } from '../../utils/polaroid';
import CropPicture from '../CropPicture';
import FadeImage from '../FadeImage';

const FONT = 'Kalam, cursive';
let ruler;
/** Width of a text at size 1, in the caption font. The print sheets measure it the same way. */
function widthAt1(text) {
  ruler ??= document.createElement('canvas').getContext('2d');
  ruler.font = `100px ${FONT}`;
  return ruler.measureText(text).width / 100;
}

/** The handwriting on the strip. Short texts are large, long ones get smaller so they always fit. */
function Caption({ text, layout }) {
  const [, setLoaded] = useState(false);
  useEffect(() => {
    let on = true;
    document.fonts?.load(`16px Kalam`, text).then(() => on && setLoaded((n) => !n), () => {}); // measure again with the real font
    return () => { on = false; };
  }, [text]);
  const size = captionSize(layout, widthAt1(text)) * 100;
  const { photo, strip } = layout;
  return (
    <svg viewBox={`0 0 ${photo.w * 100} ${strip.h * 100}`} className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={`Caption: ${text}`}>
      <text x={photo.w * 50} y={strip.h * 47 + size * 0.3} textAnchor="middle" fontSize={size} fontFamily={FONT} className="fill-ink">{text}</text>
    </svg>
  );
}

const percent = (part, whole) => `${(part / whole) * 100}%`;

/**
 * One polaroid, in its true shape. format is { widthIn, heightIn, ratio } from Settings.
 * developing: still uploading, so it is pale and grey. The colours come up when it is done, like a real polaroid.
 * Give it a customer's photo (src and crop), a plain picture (src), or children to fill the photo area.
 */
export default function Polaroid({ format, src, crop, filter, caption, alt = '', developing = false, eager = false, sizes = '200px', className = '', children }) {
  const layout = polaroidLayout(format);
  const { widthIn: W, heightIn: H } = format;
  const { photo, strip } = layout;
  return (
    <div className={`relative w-full bg-white shadow-paper ${className}`} style={{ aspectRatio: `${W} / ${H}` }}>
      <div className="absolute overflow-hidden bg-line" style={{ left: percent(photo.x, W), top: percent(photo.y, H), width: percent(photo.w, W), height: percent(photo.h, H) }}>
        {src && (
          <div className={`absolute inset-0 transition-[filter,opacity] duration-1000 ${developing ? 'opacity-45 contrast-75 grayscale' : ''}`}>
            {crop
              ? <div className="absolute inset-0" style={{ filter: filterStyle(filter) }}><CropPicture src={src} crop={crop} alt={alt} /></div>
              : <FadeImage src={src} alt={alt} sizes={sizes} eager={eager} />}
          </div>
        )}
        {children}
      </div>
      {caption && <div className="absolute" style={{ left: percent(photo.x, W), top: percent(strip.y, H), width: percent(photo.w, W), height: percent(strip.h, H) }}><Caption text={caption} layout={layout} /></div>}
    </div>
  );
}

/** A picture that already has its own white frame is shown as it is. */
export function SamplePolaroid({ sample, format, className = '', ...props }) {
  if (!sample.framed) return <Polaroid format={format} src={sample.url} alt={sample.alt || 'Example of a polaroid'} className={className} {...props} />;
  return (
    <div className={`relative w-full overflow-hidden bg-white shadow-paper ${className}`} style={{ aspectRatio: `${format.widthIn} / ${format.heightIn}` }}>
      <FadeImage src={sample.url} alt={sample.alt || 'Example of a polaroid'} {...props} />
    </div>
  );
}
