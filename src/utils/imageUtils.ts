/**
 * Client-side image compression and resizing for smooth IndexedDB storage
 * and crisp high-resolution PNG / PPTX / Print exports.
 */

export function processUploadedImage(file: File, maxDimension = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้องหรือเสียหาย'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const isPng = file.type === 'image/png';
        const output = isPng && width <= 600
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.88);
        resolve(output);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

/**
 * Generates a rotated data URL when exporting to PPTX if rotation !== 0
 */
export async function getRotatedDataUrl(
  dataUrl: string,
  rotation: 0 | 90 | 180 | 270
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImageElement(dataUrl);
  if (rotation === 0) {
    return { dataUrl, width: img.naturalWidth, height: img.naturalHeight };
  }
  const rad = (rotation * Math.PI) / 180;
  const swap = rotation === 90 || rotation === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? img.naturalHeight : img.naturalWidth;
  canvas.height = swap ? img.naturalWidth : img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl, width: img.naturalWidth, height: img.naturalHeight };
  }
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.9),
    width: canvas.width,
    height: canvas.height,
  };
}

/**
 * Downscales an existing dataUrl to a lightweight JPEG base64 payload for fast AI vision matching
 */
export async function createAiThumbnail(
  dataUrl: string,
  maxDimension = 768
): Promise<{ mimeType: string; data: string }> {
  const img = await loadImageElement(dataUrl);
  let width = img.naturalWidth;
  let height = img.naturalHeight;
  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const [, raw = ''] = dataUrl.split(',');
    return { mimeType: 'image/jpeg', data: raw };
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const compactUrl = canvas.toDataURL('image/jpeg', 0.72);
  const base64 = compactUrl.split(',')[1] || '';
  return { mimeType: 'image/jpeg', data: base64 };
}
