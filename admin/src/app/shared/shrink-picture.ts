export type PictureShape = 'square' | 'own-shape' | 'banner' | 'moving' | 'paper';

/** The longest side and the most bytes. */
const LIMITS = {
  'square': { side: 600, bytes: 50_000 },
  'own-shape': { side: 600, bytes: 50_000 },
  'banner': { side: 1920, bytes: 250_000 },
  // Handwriting has to stay readable
  'paper': { side: 2000, bytes: 700_000 },
};
const MAX_MOVING_BYTES = 3_000_000;

/**
 * Makes a picture of any size into the 600 × 600 one of at most 50 KB that the website uses. The
 * whole picture stays visible, on white. With `own-shape`, as for a logo, nothing is added at the
 * sides. A `banner` keeps its shape too and may be up to 1920 wide and 250 KB. A photo of an
 * order, `paper`, is never made larger than it is. A GIF for `moving`
 * stays as it is, as it would stand still otherwise. Answers base64 without the `data:` part.
 */
export async function shrinkPicture(file: Blob, shape: PictureShape = 'square'): Promise<string> {
  if (shape === 'moving' && file.type === 'image/gif') {
    if (file.size > MAX_MOVING_BYTES) throw new Error('The moving picture is above 3 MB');
    return toBase64(new Uint8Array(await file.arrayBuffer()));
  }
  const { side, bytes } = LIMITS[shape === 'moving' ? 'banner' : shape];
  const picture = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const fit = Math.min(side / picture.width, side / picture.height);
  const scale = side >= LIMITS.banner.side ? Math.min(1, fit) : fit;
  const width = picture.width * scale;
  const height = picture.height * scale;
  canvas.width = shape === 'square' ? side : Math.max(1, Math.round(width));
  canvas.height = shape === 'square' ? side : Math.max(1, Math.round(height));
  const draw = canvas.getContext('2d')!;
  draw.fillStyle = '#fff';
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.imageSmoothingQuality = 'high';
  draw.drawImage(picture, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  picture.close();

  let small = await encode(canvas, 0.85);
  for (const quality of [0.7, 0.55, 0.4, 0.25]) {
    if (small.size <= bytes) break;
    small = await encode(canvas, quality);
  }
  return toBase64(new Uint8Array(await small.arrayBuffer()));
}

/** Some browsers cannot write webp and would answer a large png, so they write jpeg. */
async function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const as = (type: string) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        blob => (blob ? resolve(blob) : reject(new Error('The picture could not be written'))),
        type,
        quality
      )
    );
  const webp = await as('image/webp');
  return webp.type === 'image/webp' ? webp : as('image/jpeg');
}

export function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}
