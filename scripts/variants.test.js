import { describe, expect, test } from 'vitest';
import { isLiveBuild, textFor, variants } from './variants.js';

const TEXT = [
  'Both',
  '<!-- previews -->',
  'Only previews',
  '<!-- /previews -->',
  '<!-- live -->',
  'Only live',
  '<!-- /live -->',
  'End',
].join('\n');

describe('a text for the live site or a preview', () => {
  test('has its own lines, without the marks', () => {
    expect(textFor(TEXT, true)).toBe('Both\nOnly live\nEnd');
    expect(textFor(TEXT, false)).toBe('Both\nOnly previews\nEnd');
    expect(textFor(TEXT.replaceAll('\n', '\r\n'), true)).toBe(
      'Both\nOnly live\nEnd',
    );
  });

  test('without marks stays as it is', () => {
    expect(textFor('a\n\n<!-- other -->\n', true)).toBe(
      'a\n\n<!-- other -->\n',
    );
  });

  test.each([
    ['<!-- previews -->\na', 'is never closed'],
    ['a\n<!-- /previews -->', 'has no other half'],
    ['<!-- previews -->\n<!-- /live -->', 'has no other half'],
    ['<!-- previews -->\n<!-- live -->', 'has no other half'],
  ])('a mark that is alone is refused: %j', (text, words) => {
    expect(() => textFor(text, true)).toThrow(words);
    expect(() => textFor(text, false)).toThrow(words);
  });
});

test.each([
  [{}, true],
  [{ VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main' }, true],
  [{ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'milestone-67' }, false],
  [{ VERCEL_ENV: 'preview' }, false],
  [
    { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'milestone-67-as-live' },
    true,
  ],
])('%j is built like the live site: %s', (env, isLive) => {
  expect(isLiveBuild(env)).toBe(isLive);
});

test('a file for previews needs a twin on the live site', () => {
  const { resolveId } = variants({ isLive: true });
  expect(() => resolveId('./none.previews.js', import.meta.filename)).toThrow(
    'has no twin',
  );
  expect(resolveId('./none.js', import.meta.filename)).toBeNull();
  expect(
    variants({ isLive: false }).resolveId(
      './none.previews.js',
      import.meta.filename,
    ),
  ).toBeNull();
});
