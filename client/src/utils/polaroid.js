/**
 * The shape of a polaroid, its filters and its captions. The print sheets use the same numbers,
 * so keep this in step with server/utils/polaroids.js.
 */
export const PACK = 'polaroids'; // the "size" of a pack in the cart and in orders
export const FILTERS = [['original', 'Original', undefined], ['bw', 'Black & white', 'grayscale(1)'], ['warm', 'Warm', 'sepia(.3) saturate(1.25)']];
export const filterStyle = (filter) => FILTERS.find(([key]) => key === filter)?.[2];

/** Where the photo and the caption sit on the paper, in inches. ratio is the photo's width divided by its height. */
export function polaroidLayout({ widthIn, heightIn, ratio }) {
  const edge = widthIn * 0.057;
  let w = widthIn - 2 * edge;
  let h = w / ratio;
  const tallest = heightIn - edge - heightIn * 0.14;
  if (h > tallest) { h = tallest; w = h * ratio; }
  return { photo: { x: (widthIn - w) / 2, y: edge, w, h }, strip: { y: edge + h, h: heightIn - edge - h } };
}

/** Caption height in inches: as large as the strip allows, smaller when the text is long. widthAt1 is the text's width at size 1. */
export const captionSize = ({ photo, strip }, widthAt1) => Math.min(strip.h * 0.36, (photo.w * 0.96) / Math.max(widthAt1, 0.01));

const NOT_PRINTABLE = /[^ -~ -ÿँ-ःअ-ऍए-ऑओ-नप-ळव-ह़-ॅे-ॉो-्ॐक़-फ़ॠ-॰ॲ‌‍–—‘-‚“”•…€₹]/g;
/** Leaves out what our caption font cannot print, such as pictographs. */
export const cleanCaption = (text, max) => [...text.normalize('NFC').replace(/[\r\n\t]+/g, ' ').replace(NOT_PRINTABLE, '')].slice(0, max).join('');

/** "3.5 × 4.2 in" */
export const polaroidSize = ({ widthIn, heightIn }) => `${widthIn} × ${heightIn} in`;

/**
 * Repeat photos until a pack is full. Always adds to the photo with the fewest copies, so the repeats are spread evenly.
 * Returns the copies of each photo.
 */
export function spreadCopies(copies, packSize) {
  const next = [...copies];
  for (let left = packSize - next.reduce((n, c) => n + c, 0); left > 0 && next.length; left--) next[next.indexOf(Math.min(...next))] += 1;
  return next;
}
