export const RECEIPT_MAX_SIDE_PX = 1600;
export const RECEIPT_JPEG_QUALITY = 0.7;

export interface Dimensions {
  width: number;
  height: number;
}

/**
 * Compute target dimensions so the longest side is at most `maxSide`
 * while preserving aspect ratio.
 */
export function calcReceiptDimensions(
  width: number,
  height: number,
  maxSide: number = RECEIPT_MAX_SIDE_PX,
): Dimensions {
  if (width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Build storage path: `<event_id or "overhead">/<yyyy>/<uuid>.jpg`
 */
export function buildReceiptPath(
  eventId: string | null | undefined,
  paidOn: string,
  uuid: string = crypto.randomUUID(),
): string {
  const folder = eventId ? eventId : 'overhead';
  const yearMatch = /^(\d{4})/.exec(paidOn);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  return `${folder}/${year}/${uuid}.jpg`;
}

/**
 * Compress an image File in the browser using an HTML5 Canvas:
 * longest side 1600 px, JPEG quality 0.7.
 */
export async function compressReceiptImage(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image'));
      el.src = objectUrl;
    });

    const { width, height } = calcReceiptDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      RECEIPT_MAX_SIDE_PX,
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', RECEIPT_JPEG_QUALITY);
    });
    if (!blob) {
      throw new Error('Failed to compress image');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
