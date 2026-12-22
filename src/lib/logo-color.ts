// Finds the main colour of a logo, to use as the invoice theme colour.

type Bucket = { n: number; r: number; g: number; b: number };
const hexOf = (b: Bucket) => '#' + [b.r, b.g, b.b].map((v) => Math.round(v / b.n).toString(16).padStart(2, '0')).join('');
const rgbOf = (b: Bucket) => [b.r / b.n, b.g / b.n, b.b / b.n];

/** The most common strong colours in RGBA pixel data, most common first, skipping near-duplicates.
 *  Ignores transparent, near-white, near-black and grey pixels. */
export function dominantColors(data: ArrayLike<number>, count = 3): string[] {
  const buckets = new Map<number, Bucket>();
  for (let i = 0; i + 3 < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    if (a < 200) continue;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max > 240 && min > 225) continue; // white background
    if (max < 40) continue; // black
    if (max - min < 40) continue; // grey
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bucket = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    bucket.n++; bucket.r += r; bucket.g += g; bucket.b += b;
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()].sort((x, y) => y.n - x.n);
  const picked: Bucket[] = [];
  for (const bucket of ranked) {
    const [r, g, b] = rgbOf(bucket);
    const close = picked.some((p) => { const [pr, pg, pb] = rgbOf(p); return Math.hypot(r - pr, g - pg, b - pb) < 70; });
    // Skip tiny specks (anti-aliasing) too.
    if (!close && bucket.n >= ranked[0].n * 0.02) picked.push(bucket);
    if (picked.length === count) break;
  }
  return picked.map(hexOf);
}

export const dominantColor = (data: ArrayLike<number>): string | null => dominantColors(data, 1)[0] ?? null;

/** The main colours of an image given as a data URL (empty when it has no clear colour). */
export function logoColors(src: string, count = 3): Promise<string[]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve([]);
      ctx.drawImage(img, 0, 0, size, size);
      resolve(dominantColors(ctx.getImageData(0, 0, size, size).data, count));
    };
    img.onerror = () => resolve([]);
    img.src = src;
  });
}

/** The main colour of an image, or null when it has no clear colour. */
export const logoColor = async (src: string) => (await logoColors(src, 1))[0] ?? null;
