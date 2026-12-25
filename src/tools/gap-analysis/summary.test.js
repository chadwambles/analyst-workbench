import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { summaryPlain, summaryText } from './summary.js';

const analysisOf = (...rows) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  title: 'Visitors at the front desk',
  parts: rows.map((row, index) => newRow(sheet, 'parts', `p${index + 1}`, row)),
});
// Without the empty lines, which make no difference to what it says.
const linesIn = (text) =>
  text
    .split('\n')
    .map((line) => line.trimEnd())
    .filter(Boolean);
const linesOf = (...rows) => linesIn(summaryText(analysisOf(...rows)));

const SIGN = {
  area: 'Signing in',
  gap: 'In a fire, nobody knows who is inside',
  plan: 'close',
  fix: 'Visitors sign in on a tablet',
  owner: 'Front desk',
};
const BADGE = {
  area: 'Badges',
  gap: 'Visitors have no badge',
  plan: 'leave',
  reason: 'Someone always walks with them',
};
const PARKING = { area: 'Parking', gap: 'The gate stays shut' };
const SIGN_LINE =
  'Signing in: In a fire, nobody knows who is inside. What closes it: Visitors sign in on a tablet. Owner: Front desk.';
const BADGE_LINE =
  'Badges: Visitors have no badge. Why: Someone always walks with them.';
const PARKING_LINE = 'Parking: The gate stays shut.';

test('AC-25, AC-27: each group has its heading, in the order of the spec', () => {
  const analysis = analysisOf(PARKING, BADGE, SIGN, { ...SIGN, area: 'Mail' });
  expect(linesIn(summaryText(analysis))).toEqual([
    '# Visitors at the front desk',
    '## Gaps to close',
    `- ${SIGN_LINE}`,
    `- ${SIGN_LINE.replace('Signing in', 'Mail')}`,
    '## Gaps to leave',
    `- ${BADGE_LINE}`,
    '## Not decided yet',
    `- ${PARKING_LINE}`,
  ]);
  // The spec says "without marks", and not whether a dash or a colon is one.
  expect(
    linesIn(summaryPlain(analysis)).map((line) =>
      line.replace(/^- /, '').replace(/:$/, ''),
    ),
  ).toEqual([
    'Visitors at the front desk',
    'Gaps to close',
    SIGN_LINE,
    SIGN_LINE.replace('Signing in', 'Mail'),
    'Gaps to leave',
    BADGE_LINE,
    'Not decided yet',
    PARKING_LINE,
  ]);
});

// The spec does not say whether a name alone gets a "." too.
const withoutDot = (line) => line.replace(/\.$/, '');

test('AC-25: "No gap" comes last, and has only the names', () => {
  const lines = linesOf(
    { ...SIGN, area: 'Lunch', plan: 'none' },
    { area: 'Keys', plan: 'none', reason: 'They looked' },
    PARKING,
  );
  expect(lines.map(withoutDot)).toEqual([
    '# Visitors at the front desk',
    '## Not decided yet',
    `- ${withoutDot(PARKING_LINE)}`,
    '## No gap',
    '- Lunch',
    '- Keys',
  ]);
});

describe('AC-26: what is empty is left out, with its words in front', () => {
  const GAP = 'Signing in: In a fire, nobody knows who is inside.';

  test.each([
    ['what closes it', { ...SIGN, fix: '' }, `${GAP} Owner: Front desk.`],
    [
      'the owner',
      { ...SIGN, owner: '   ' },
      `${GAP} What closes it: Visitors sign in on a tablet.`,
    ],
    ['both', { ...SIGN, fix: ' ', owner: '' }, GAP],
    ['the reason', { ...BADGE, reason: '' }, 'Badges: Visitors have no badge.'],
  ])('%s', (_, row, line) => {
    expect(linesOf(row).at(-1)).toBe(`- ${line}`);
  });

  test('a name without a gap', () => {
    expect(linesOf({ area: 'Parking' }).at(-1)).toMatch(/^- Parking\.?$/);
  });
});

test('with "Leave it", what closes it and the owner are not in it', () => {
  const { fix, owner } = SIGN;
  expect(linesOf({ ...BADGE, fix, owner }).at(-1)).toBe(`- ${BADGE_LINE}`);
});

test.each([
  ['The gate stays shut', 'The gate stays shut.'],
  ['The gate stays shut.', 'The gate stays shut.'],
  ['The gate stays shut!', 'The gate stays shut!'],
  ['Who opens the gate?', 'Who opens the gate?'],
])('R12: %j ends as %j', (text, ending) => {
  expect(linesOf({ ...PARKING, gap: text }).at(-1)).toBe(
    `- Parking: ${ending}`,
  );
  expect(linesOf({ ...SIGN, gap: text, fix: text, owner: text }).at(-1)).toBe(
    `- Signing in: ${ending} What closes it: ${ending} Owner: ${ending}`,
  );
  expect(linesOf({ ...BADGE, reason: text }).at(-1)).toBe(
    `- Badges: Visitors have no badge. Why: ${ending}`,
  );
});

test('a part without a name is left out, and so is the heading above only that', () => {
  expect(linesOf({ ...SIGN, area: '   ' }, BADGE)).toEqual([
    '# Visitors at the front desk',
    '## Gaps to leave',
    `- ${BADGE_LINE}`,
  ]);
});

test.each([
  ['no parts', []],
  [
    'no names',
    [
      { ...SIGN, area: '' },
      { ...BADGE, area: '  ' },
    ],
  ],
])('with %s there is no summary', (_, rows) => {
  expect(summaryText(analysisOf(...rows))).toBe('');
  expect(summaryPlain(analysisOf(...rows))).toBe('');
});
