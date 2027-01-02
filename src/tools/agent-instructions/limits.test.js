import { describe, expect, test } from 'vitest';
import { isName, LIMITS, nameFrom, nameProblem } from './limits.js';

const REFUSED = 'Some agents refuse this name. Choose one without it.';

describe('AC-18: where each limit comes from', () => {
  test('there are limits for the name, the description and the lines', () => {
    const ids = LIMITS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining(['name', 'description', 'lines', 'names']),
    );
  });

  test.each(LIMITS)('"$id" has an address, a day and who says it', (limit) => {
    expect(new URL(limit.address).protocol).toBe('https:');
    expect(limit.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // A day that exists, so not 2027-02-30.
    expect(new Date(limit.day).toISOString().slice(0, 10)).toBe(limit.day);
    expect(limit.who.trim()).not.toBe('');
  });

  test.each([
    ['name', 64],
    ['description', 1024],
    ['lines', 500],
  ])('"%s" is %d', (id, value) => {
    expect(LIMITS.find((limit) => limit.id === id).value).toBe(value);
  });

  test('the names that some agents refuse have a place of their own', () => {
    const { value } = LIMITS.find(({ id }) => id === 'names');
    for (const word of ['claude', 'anthropic', 'synced']) {
      expect(JSON.stringify(value)).toContain(word);
    }
  });
});

describe('AC-15: a name', () => {
  test.each([
    'a',
    '7',
    'weekly-report',
    'weekly-report-2',
    'a-b-c',
    '2026',
    'true',
    'null',
    'x'.repeat(64),
  ])('"%s" is one', (name) => {
    expect(isName(name)).toBe(true);
    expect(nameProblem(name)).toBe('');
  });

  test.each([
    '',
    ' ',
    'x'.repeat(65),
    'Weekly-report',
    '-report',
    'report-',
    '-',
    'weekly--report',
    'weekly report',
    'weekly_report',
    'weekly.report',
    'weekly/report',
    '../report',
    'caf\u00e9',
    '\u{1F680}',
    'weekly\nreport',
    'report\n',
    '=report',
  ])('"%s" is none', (name) => {
    expect(isName(name)).toBe(false);
  });

  test.each([
    'claude',
    'claude-report',
    'my-claude-report',
    'anthropic',
    'report-for-anthropic',
    'synced',
  ])('"%s" is refused by some agents', (name) => {
    expect(nameProblem(name)).toBe(REFUSED);
  });

  test('"synced" is fine as a part of a name', () => {
    expect(nameProblem('synced-files')).toBe('');
  });
});

describe('R11: the title offered as a name', () => {
  test.each([
    ['Weekly report', 'weekly-report'],
    ['  Weekly   report  ', 'weekly-report'],
    ['Caf\u00e9 cr\u00e8me', 'cafe-creme'],
    // The accent as a character of its own.
    ['Cafe\u0301', 'cafe'],
    ['Report (2026)', 'report-2026'],
    ['--- A  &  B ---', 'a-b'],
    ['\u{1F680} Launch', 'launch'],
    ['2026', '2026'],
  ])('"%s" gives "%s"', (title, name) => {
    expect(nameFrom(title)).toBe(name);
  });

  test.each(['', '   ', '\u{1F680}', '\u65e5\u672c\u8a9e', '---', '?!'])(
    '"%s" offers none',
    (title) => {
      expect(nameFrom(title)).toBe('');
    },
  );

  test.each([
    'x'.repeat(80),
    // The 64th character would be the hyphen.
    `${'x'.repeat(63)} report`,
    'ab '.repeat(26),
  ])('a long title gives a name that fits: "%s"', (title) => {
    expect(isName(nameFrom(title))).toBe(true);
  });
});
