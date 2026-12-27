import { afterEach, expect, test, vi } from 'vitest';
import { isTyping } from './isTyping.js';

afterEach(() => vi.unstubAllGlobals());

test('asks what has the focus whether it is a field', () => {
  const asked = [];
  const matches = (selector) => asked.push(selector) === 1;
  vi.stubGlobal('document', { activeElement: { matches } });
  expect(isTyping()).toBe(true);
  expect(isTyping()).toBe(false);
  expect(asked[0]).toBe('input:not([type="file"]), textarea, select');
});

test('with nothing in focus, nobody is typing', () => {
  vi.stubGlobal('document', { activeElement: null });
  expect(isTyping()).toBe(false);
});
