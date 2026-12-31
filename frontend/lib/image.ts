const MAX_SIDE = 1920;

export interface PreparedImage {
  blob: Blob;
  name: string;
  width: number;
  height: number;
}

// Photos are resized in the browser: uploads stay small on slow connections, and
// re-encoding drops the GPS position that phones write into the file.
export const prepareImage = async (file: File): Promise<PreparedImage | null> => {
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) return null;
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bitmap) return null;
  const { width, height } = bitmap;
  if (file.type === 'image/gif') return { blob: file, name: file.name, width, height };

  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // Screenshots stay sharp as PNG; photos go to JPEG.
  const type = file.type === 'image/png' && file.size < 1024 * 1024 ? 'image/png' : file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));
  if (!blob) return null;
  const extension = blob.type.split('/')[1].replace('jpeg', 'jpg');
  return {
    blob,
    name: `${file.name.replace(/\.[^.]+$/, '') || 'image'}.${extension}`,
    width: canvas.width,
    height: canvas.height,
  };
};
