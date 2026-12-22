import { dominantColor } from './logo-color';

const px = (r: number, g: number, b: number, a = 255) => [r, g, b, a];

describe('dominantColor', () => {
  it('picks the most common strong colour and ignores white, grey and transparent pixels', () => {
    const data = [...px(255, 255, 255), ...px(255, 255, 255), ...px(120, 120, 120), ...px(10, 200, 10, 0), ...px(20, 160, 80), ...px(20, 160, 80), ...px(220, 40, 40)];
    expect(dominantColor(data)).toBe('#14a050');
  });
  it('returns null when there is no colour', () => {
    expect(dominantColor([...px(255, 255, 255), ...px(0, 0, 0)])).toBeNull();
  });
});

import { dominantColors } from './logo-color';

describe('dominantColors', () => {
  it('returns distinct colours, most common first, skipping near-duplicates and specks', () => {
    const navy = Array(50).fill([16, 50, 90, 255]).flat();
    const navy2 = Array(5).fill([20, 54, 94, 255]).flat();
    const cyan = Array(10).fill([100, 225, 230, 255]).flat();
    expect(dominantColors([...navy, ...navy2, ...cyan], 3)).toEqual(['#10325a', '#64e1e6']);
  });
});
