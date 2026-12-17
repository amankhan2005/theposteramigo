import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { blurUrl, imageSrcSet, imageUrl } from '../utils/image';

/** Fills its parent: light grey (or a blurred preview) first, then the image fades in. */
export default function FadeImage({ src, alt, sizes = '50vw', eager = false, className = '', style }) {
  const [state, setState] = useState(src ? 'loading' : 'failed');
  const blur = blurUrl(src);
  if (state === 'failed') {
    return (
      <span className="absolute inset-0 flex items-center justify-center bg-line text-ink-soft" role="img" aria-label={alt || 'Image not available'}>
        <ImageOff size={20} aria-hidden="true" />
      </span>
    );
  }
  return (
    <>
      <span
        aria-hidden="true"
        className={`absolute inset-0 overflow-hidden bg-line bg-cover bg-center transition-opacity duration-300 ${state === 'ready' ? 'opacity-0' : 'shimmer'}`}
        style={blur && { backgroundImage: `url("${blur}")` }}
      />
      <img
        src={imageUrl(src, 960)}
        srcSet={imageSrcSet(src)}
        sizes={sizes}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        fetchpriority={eager ? 'high' : 'low'}
        decoding="async"
        draggable={false}
        onLoad={() => setState('ready')}
        onError={() => setState('failed')}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${state === 'ready' ? '' : 'opacity-0'} ${className}`}
        style={style}
      />
    </>
  );
}
