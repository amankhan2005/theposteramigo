export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const isHeic = (file) => /^image\/hei[cf]/.test(file.type) || /\.hei[cf]$/i.test(file.name);

/**
 * iPhone photos (HEIC) become JPEG at full size, because most browsers and our printer cannot open them.
 * The converter is large, so it is only fetched when somebody needs it. Other files come back as they are.
 */
export async function withoutHeic(file) {
  if (!isHeic(file)) return file;
  try {
    const { heicTo } = await import('heic-to');
    let blob = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.93 });
    if (blob.size > MAX_IMAGE_BYTES) blob = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.8 });
    return new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' });
  } catch {
    throw new Error('We could not open that iPhone photo. Save it as a JPG and try again.');
  }
}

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

const PREVIEW = 1800; // pixels on the long side

/** The photo's real size, and a light copy to show on screen. Phones struggle to drag a 12 megapixel picture around. */
export async function openPhoto(file, longest = PREVIEW) {
  const original = URL.createObjectURL(file);
  let size;
  try {
    size = await readImageSize(original);
  } catch (err) {
    URL.revokeObjectURL(original);
    throw err;
  }
  const scale = longest / Math.max(size.width, size.height);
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

/**
 * A wall photo for a review, made smaller before it is sent: 1600 pixels on the long side as a JPEG, so it
 * uploads quickly on mobile data. iPhone photos are converted first. Returns a File ready to upload.
 */
export async function compressPhoto(file, longest = 1600) {
  const source = await withoutHeic(file);
  const problem = checkImageFile(source);
  if (problem && !(source.size > MAX_IMAGE_BYTES && IMAGE_TYPES.includes(source.type))) throw new Error(problem);
  try {
    const bitmap = await createImageBitmap(source);
    const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (blob) return new File([blob], source.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { /* older browsers send the photo as it is */ }
  if (source.size > MAX_IMAGE_BYTES) throw new Error('That image is over 10 MB. Please choose a smaller one.');
  return source;
}
