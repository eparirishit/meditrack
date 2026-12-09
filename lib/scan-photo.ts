const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_SIDE = 2400;
export const MAX_SCAN_PHOTO_BYTES = 900 * 1024;
export const SCAN_PHOTO_PREFIX = 'data:image/jpeg;base64,';
const maxBase64Length = (MAX_SCAN_PHOTO_BYTES / 3) * 4;

function fitsScanPhoto(image: string): boolean {
  return image.startsWith(SCAN_PHOTO_PREFIX) && image.length > SCAN_PHOTO_PREFIX.length &&
    image.length - SCAN_PHOTO_PREFIX.length <= maxBase64Length;
}

export function readScanPhotoBase64(image: string): string {
  if (!fitsScanPhoto(image)) throw new Error('The scan photo could not be saved. Try a different photo.');
  return image.slice(SCAN_PHOTO_PREFIX.length);
}

export function encodeScanPhoto(canvas: HTMLCanvasElement, quality = 0.9): string {
  const image = canvas.toDataURL('image/jpeg', quality);
  if (fitsScanPhoto(image)) return image;

  // Keep the exact image used for extraction within the Firestore document budget.
  const resized = document.createElement('canvas');
  const context = resized.getContext('2d', { alpha: false });
  if (context) {
    for (const scale of [1, 0.75, 0.5, 0.375]) {
      resized.width = Math.max(1, Math.round(canvas.width * scale));
      resized.height = Math.max(1, Math.round(canvas.height * scale));
      context.drawImage(canvas, 0, 0, resized.width, resized.height);
      const compressed = resized.toDataURL('image/jpeg', 0.75);
      if (fitsScanPhoto(compressed)) return compressed;
    }
  }
  throw new Error('Could not prepare this scan photo. Try a different photo.');
}

export async function prepareScanPhoto(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Choose a photo up to 8 MB.');
  if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)) {
    throw new Error('Choose a JPEG, PNG, WebP, or GIF photo.');
  }

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Could not prepare the photo.');

    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return encodeScanPhoto(canvas);
  } finally {
    bitmap.close();
  }
}
