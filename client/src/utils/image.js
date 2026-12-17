const isCloudinary = (url) => url?.includes('res.cloudinary.com') && url.includes('/upload/');
const transform = (url, steps) => url.replace('/upload/', `/upload/${steps}/`);

/** Ask Cloudinary for the right size and format. Any other URL is returned unchanged. */
export const imageUrl = (url, width) => (isCloudinary(url) ? transform(url, `f_auto,q_auto,c_limit,w_${width}`) : url);

export const imageSrcSet = (url, widths = [160, 240, 320, 480, 640, 960, 1280]) =>
  isCloudinary(url) ? widths.map((w) => `${imageUrl(url, w)} ${w}w`).join(', ') : undefined;

/** A tiny blurred copy to show while the real image loads. */
export const blurUrl = (url) => (isCloudinary(url) ? transform(url, 'f_auto,q_10,w_32,e_blur:400') : undefined);

/** A link that downloads the original file at full quality. */
export const downloadUrl = (url) => (isCloudinary(url) ? transform(url, 'fl_attachment') : url);
