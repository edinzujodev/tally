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
