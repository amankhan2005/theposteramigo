/**
 * The chosen part of a customer's photo, filling its parent. crop comes from utils/crop.js.
 * panel and panels cut it into upright strips for a split poster.
 */
export default function CropPicture({ src, crop, alt = '', panel = 0, panels = 1, className = '' }) {
  const { x, y, w, h, rotate, photoW, photoH } = crop;
  const [W, H] = rotate % 180 ? [photoH, photoW] : [photoW, photoH];
  const strip = (w * W) / panels;
  const turn = { 90: `translate(${photoH} 0) rotate(90)`, 180: `translate(${photoW} ${photoH}) rotate(180)`, 270: `translate(0 ${photoW}) rotate(270)` }[rotate];
  return (
    <svg
      viewBox={`${x * W + strip * panel} ${y * H} ${strip} ${h * H}`}
      preserveAspectRatio="xMidYMid slice"
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      data-picture=""
      className={`absolute inset-0 block h-full w-full ${className}`}
    >
      <image href={src} width={photoW} height={photoH} transform={turn} preserveAspectRatio="none" />
    </svg>
  );
}
