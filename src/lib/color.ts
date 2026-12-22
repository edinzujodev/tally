// Mixes a #rrggbb colour with white. Plain hex on purpose: the PDF renderer cannot read newer CSS colour functions.
export function tint(hex: string, amount: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#eeecfd';
  const n = parseInt(m[1], 16);
  const mix = (c: number) => Math.round(c + (255 - c) * (1 - amount));
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
