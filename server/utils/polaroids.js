/**
 * The shape of a polaroid, its filters and its captions. The customer sees the same numbers on the screen
 * as we print, so keep this in step with client/src/utils/polaroid.js.
 */
export const PACK = 'polaroids'; // the "size" of a pack in the cart and in orders
export const FILTERS = ['original', 'bw', 'warm'];

/** Where the photo and the caption sit on the paper, in inches. ratio is the photo's width divided by its height. */
export function polaroidLayout({ widthIn, heightIn, ratio }) {
  const edge = widthIn * 0.057; // 0.2 in on a 3.5 in wide polaroid
  let w = widthIn - 2 * edge;
  let h = w / ratio;
  const tallest = heightIn - edge - heightIn * 0.14; // always leave the thick strip at the bottom
  if (h > tallest) { h = tallest; w = h * ratio; }
  return { photo: { x: (widthIn - w) / 2, y: edge, w, h }, strip: { y: edge + h, h: heightIn - edge - h } };
}

/** Caption height in inches: as large as the strip allows, smaller when the text is long. widthAt1 is the text's width at size 1. */
export const captionSize = ({ photo, strip }, widthAt1) => Math.min(strip.h * 0.36, (photo.w * 0.96) / Math.max(widthAt1, 0.01));

// "sepia(.3) saturate(1.25)" and "grayscale(1)" from the website, written as colour matrices
const sepia = (a) => {
  const k = 1 - a;
  return [[0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k], [0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k], [0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k]];
};
const saturate = (s) => [[0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s], [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s], [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s]];
const times = (a, b) => a.map((row) => [0, 1, 2].map((c) => row.reduce((sum, v, i) => sum + v * b[i][c], 0)));
const grey = [0.2126, 0.7152, 0.0722];
export const FILTER_MATRIX = { bw: [grey, grey, grey], warm: times(saturate(1.25), sepia(0.3)) };

/** What our caption font (assets/Kalam-Regular.ttf) can print: English and Hindi letters, numbers and punctuation. */
export const CAPTION_LETTERS = /^[ -~ -ÿँ-ःअ-ऍए-ऑओ-नप-ळव-ह़-ॅे-ॉो-्ॐक़-फ़ॠ-॰ॲ‌‍–—‘-‚“”•…€₹]*$/;

/** What is wrong with a pack, or null. */
export function packProblem(prints, uploads, { packSize, ratio, captions, captionMax }) {
  const missing = prints.filter((p) => !uploads.has(p.public_id)).length;
  if (missing) return `${missing === 1 ? 'One photo' : `${missing} photos`} could not be found. Edit the pack and upload ${missing === 1 ? 'it' : 'them'} again`;
  const total = prints.reduce((n, p) => n + p.copies, 0);
  if (total !== packSize) return `A pack has ${packSize} polaroids and this one has ${total}. Edit the pack`;
  // The crop was made for another photo shape, which changed in Settings since then
  const shapeOf = ({ w, h, rotate, photoW, photoH }) => (rotate % 180 ? (w * photoH) / (h * photoW) : (w * photoW) / (h * photoH));
  if (ratio && prints.some((p) => p.crop && Math.abs(shapeOf(p.crop) / ratio - 1) > 0.03)) return 'Our polaroids have a new shape. Open the pack and save it again';
  if (captions && prints.some((p) => [...p.caption].length > captionMax)) return `Captions can have up to ${captionMax} characters. Edit the pack`;
  return null;
}
