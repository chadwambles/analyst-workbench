import { expect, test } from 'vitest';
import { pictureName, pictureScale } from './picture.js';

test('a picture is twice the size, and a large one is smaller', () => {
  expect(pictureScale(700, 1000)).toBe(2);
  for (const [width, height] of [
    [2600, 9000],
    [300, 14_000],
    [15_000, 13_000],
  ]) {
    const scale = pictureScale(width, height);
    expect(scale).toBeLessThan(2);
    expect(width * scale * (height * scale)).toBeLessThanOrEqual(16_000_001);
    expect(Math.max(width, height) * scale).toBeLessThanOrEqual(16_000);
  }
});

test('a picture has the name of what is in it', () => {
  const name = (title) => pictureName(title, 'process-map');
  expect(name('Taking a cake order')).toBe('Taking a cake order.png');
  expect(name(' Caf\u00e9: in/out? ')).toBe('Caf\u00e9 in out.png');
  expect(name('v1.2')).toBe('v1.2.png');
  // Signs that hide what kind of file it is.
  expect(name('plan\u202egnp\u0085.exe\u2066')).toBe('plangnp .exe.png');
  for (const title of ['???', '...', ' ', 'con', 'LPT1']) {
    expect(name(title)).toBe('process-map.png');
  }
});
