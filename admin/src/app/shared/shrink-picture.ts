const SIDE = 600;
const MAX_BYTES = 50_000;

/**
 * Makes a picture of any size into the 600 × 600 one of at most 50 KB that the website uses. The
 * whole picture stays visible, on white. With `own-shape`, as for a logo, nothing is added at the
 * sides. Answers base64 without the `data:` part.
 */
export async function shrinkPicture(
  file: Blob,
  shape: 'square' | 'own-shape' = 'square'
): Promise<string> {
  const picture = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(SIDE / picture.width, SIDE / picture.height);
  const width = picture.width * scale;
  const height = picture.height * scale;
  canvas.width = shape === 'square' ? SIDE : Math.max(1, Math.round(width));
  canvas.height = shape === 'square' ? SIDE : Math.max(1, Math.round(height));
  const draw = canvas.getContext('2d')!;
  draw.fillStyle = '#fff';
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.imageSmoothingQuality = 'high';
  draw.drawImage(picture, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  picture.close();

  let small = await encode(canvas, 0.85);
  for (const quality of [0.7, 0.55, 0.4, 0.25]) {
    if (small.size <= MAX_BYTES) break;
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
