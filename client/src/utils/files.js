export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Returns a message when the file cannot be used, otherwise null. The server checks again. */
export function checkImageFile(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Please choose a JPG, PNG or WebP image.';
  if (file.size > MAX_IMAGE_BYTES) return 'That image is over 10 MB. Please choose a smaller one.';
  return null;
}

const readImageSize = (url) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('We could not read that image. Please try another one.'));
    img.src = url;
  });

const PREVIEW = 1800;

/** The photo's real size, and a light copy to show on screen. Phones struggle to drag a 12 megapixel picture around. */
export async function openPhoto(file) {
  const original = URL.createObjectURL(file);
  let size;
  try {
    size = await readImageSize(original);
  } catch (err) {
    URL.revokeObjectURL(original);
    throw err;
  }
  const scale = PREVIEW / Math.max(size.width, size.height);
  if (scale >= 1) return { ...size, url: original };
  try {
    const bitmap = await createImageBitmap(file, { resizeWidth: Math.round(size.width * scale), resizeHeight: Math.round(size.height * scale), resizeQuality: 'high' });
    const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) return { ...size, url: original };
    URL.revokeObjectURL(original);
    return { ...size, url: URL.createObjectURL(blob) };
  } catch {
    return { ...size, url: original }; // older browsers show the original
  }
}

export const fileSize = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
