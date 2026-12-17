import avif1024 from '../assets/mockups/wall-bg-1024.avif';
import avif640 from '../assets/mockups/wall-bg-640.avif';
import webp1024 from '../assets/mockups/wall-bg-1024.webp';
import webp640 from '../assets/mockups/wall-bg-640.webp';
import { MOCKUP, printSize } from '../config/mockup';
import { useResize } from '../hooks/useResize';
import CropPicture from './CropPicture';
import FadeImage from './FadeImage';

/** "(min-width: 1024px) 420px, 60vw" made larger or smaller */
const scale = (sizes, by) => sizes.split(',').map((s) => s.trim().replace(/\S+$/, (length) => `calc(${length} * ${by.toFixed(2)})`)).join(', ');

const { photo, wallWidthIn, splitGapIn, borderIn } = MOCKUP;

/**
 * A poster on the real wall photo, at true scale. Sizes and position come from config/mockup.js.
 * view is how close we stand: "gallery" or "card". size is a key of SIZES or a split set; changing it resizes the poster smoothly.
 * fit lists every size that may be chosen, so the wall stays still and only the poster grows.
 * crop is for customers' own photos (see utils/crop.js).
 */
export default function WallMockup({ src, alt, size = 'a4', landscape = false, crop, view = 'gallery', fit, eager = false, label = false, sizes = '40vw', className = '' }) {
  const print = printSize({ size, landscape });
  const sheet = useResize(`${size} ${landscape}`);
  const { inches, photo: hang, frame } = MOCKUP.view[view];
  const widest = Math.max(print.totalW, ...(fit || []).map((s) => printSize({ size: s }).totalW));
  const zoom = wallWidthIn / Math.max(inches, widest * (print.panels > 1 ? 1.06 : 1.16));
  const percent = (inches) => `${(inches / print.totalW) * 100}%`;
  return (
    <div className={`wall relative overflow-hidden ${className}`}>
      {/* The whole photo, moved so that the hanging point sits in the middle of the frame */}
      <div
        className="absolute"
        style={{ left: `${print.panels > 1 ? 50 : frame.x}%`, top: `${frame.y}%`, width: `${zoom * 100}%`, aspectRatio: `${photo.width} / ${photo.height}`, transform: `translate(-${hang.x}%, -${hang.y}%)` }}
      >
        <picture>
          <source type="image/avif" srcSet={`${avif640} 640w, ${avif1024} 1024w`} sizes={scale(sizes, zoom)} />
          <img src={webp1024} srcSet={`${webp640} 640w, ${webp1024} 1024w`} sizes={scale(sizes, zoom)} alt="" data-scene="" loading={eager ? 'eager' : 'lazy'} fetchpriority={eager ? 'high' : 'low'} decoding="async" draggable={false} className="h-full w-full" />
        </picture>
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${hang.x}%`, top: `${hang.y}%`, width: `${(print.totalW / wallWidthIn) * 100}%` }}
        >
          <div ref={sheet} className="flex" style={{ gap: percent(splitGapIn) }}>
            {Array.from({ length: print.panels }, (_, i) => (
              <div key={i} className="wall-print min-w-0 flex-1 bg-white" style={{ padding: percent(borderIn) }}>
                <div className="relative overflow-hidden" style={{ aspectRatio: `${print.w - borderIn * 2} / ${print.h - borderIn * 2}` }}>
                  {crop ? <CropPicture src={src} crop={crop} alt={i === 0 ? alt : ''} panel={i} panels={print.panels} /> : (
                    // Split: one picture three panels wide, moved along so each panel shows its own third
                    <div className="absolute inset-y-0" style={{ width: `${print.panels * 100}%`, left: `${-100 * i}%` }}>
                      <FadeImage src={src} alt={i === 0 ? alt : ''} eager={eager} sizes={scale(sizes, (print.totalW / wallWidthIn) * zoom)} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          {label && <p className="absolute left-1/2 top-full mt-[5cqw] -translate-x-1/2 whitespace-nowrap rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-medium text-ink-soft">{print.label}</p>}
        </div>
      </div>
    </div>
  );
}
