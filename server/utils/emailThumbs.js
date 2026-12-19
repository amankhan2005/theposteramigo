import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';

/**
 * Small, watermarked pictures of what was ordered, for customer emails and "Your orders". At most 300 px wide,
 * JPEG quality 60, with "THE POSTER AMIGO" repeated diagonally across it: fine to look at, useless for printing.
 * Cloudinary makes them from the original on the fly; the original's address never goes to the customer.
 * A customer's own photo is private: its link is signed for exactly this small copy, cut to the part they chose.
 *
 * No email can stop anyone saving a picture. The low resolution and the watermark are what protect the designs.
 */
const SIZE = 'c_limit,w_300,h_400,q_60,f_jpg'; // at most 300 px wide, the poster's own shape
const TEXT = 'l_text:Arial_18_bold_letter_spacing_2:THE%20POSTER%20AMIGO';
const MARK = `${TEXT},co_rgb:FFFFFF,o_55,a_-30/fl_layer_apply,fl_tiled,fl_no_overflow/${TEXT},co_rgb:111111,o_22,a_-30/fl_layer_apply,fl_tiled,fl_no_overflow,x_3,y_3`;
const CHAIN = `${SIZE}/${MARK}`;

const isCloudinary = (url) => typeof url === 'string' && /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url);

/** The part of the photo the customer chose, as Cloudinary steps: turn, then cut. */
function cropSteps(crop) {
  if (!crop?.photoW || !crop?.photoH) return '';
  const turned = (crop.rotate || 0) % 180 !== 0;
  const [w, h] = turned ? [crop.photoH, crop.photoW] : [crop.photoW, crop.photoH];
  const cut = `c_crop,g_north_west,x_${Math.round(crop.x * w)},y_${Math.round(crop.y * h)},w_${Math.max(1, Math.round(crop.w * w))},h_${Math.max(1, Math.round(crop.h * h))}`;
  return `${crop.rotate ? `a_${crop.rotate}/` : ''}${cut}/`;
}

/** A watermarked thumbnail of a catalogue picture, from its Cloudinary address. Other addresses: '' (or the local file in development). */
export function watermarkUrl(url) {
  if (!url) return '';
  if (isCloudinary(url)) return url.replace('/image/upload/', `/image/upload/${CHAIN}/`);
  if (url.startsWith('/') && !env.isProd) return `${env.siteUrl}${url}`; // development without Cloudinary
  return '';
}

/** The same for a customer's own photo ({ public_id, private, url }), cut to their crop. */
export function watermarkPhoto(photo, crop) {
  if (!photo?.public_id) return '';
  if (photo.public_id.startsWith('local/') || !env.cloudinaryReady) return env.isProd ? '' : watermarkUrl(photo.url);
  return cloudinary.url(photo.public_id, {
    secure: true,
    type: photo.private ? 'authenticated' : 'upload',
    sign_url: true, // the signature opens only this small, marked copy
    raw_transformation: `${cropSteps(crop)}${CHAIN}`,
  });
}

/** The thumbnail of one order line: a poster, a customer photo, the first spot of a wall or the first photo of a pack. */
export function lineThumb(item) {
  if (!item || item.extra) return '';
  if (item.isCustom && item.customImage) return watermarkPhoto(item.customImage, item.crop);
  if (item.image) return watermarkUrl(item.image);
  const spot = item.wall?.slots?.find((s) => s.image || s.customImage);
  if (spot) return spot.isCustom ? watermarkPhoto(spot.customImage, spot.crop) : watermarkUrl(spot.image);
  const print = item.pack?.prints?.[0];
  if (print?.photo) return watermarkPhoto(print.photo, print.crop);
  return '';
}
