// The ways of writing in saved work and in files, which can be changed by hand. The first
// ones locked somebody out of the tool: the page broke, also after a refresh.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { formsIn, formulaFor, readForm } from './formula.js';
import { coveredIn, formulaOf, nextStep, sheet } from './logic.js';

const itemOf = (kind, forms) => ({
  ...createItem(sheet, 'x', ''),
  kind,
  order: kind === 'date' ? 'dmy' : '',
  mark: kind === 'number' ? 'period' : '',
  forms,
  total: '3',
  clean: '3',
  left: '0',
});
const BAD = [
  'n:1',
  'dm:1',
  'nz....:1',
  'np..SEK...7:2',
  'np...g.d.9.:1',
  'Vossbrink-91734:5',
  'odalys@example.com:3',
  'iso.4.h13:1',
  'constructor:1',
  '__proto__:1',
  ':1',
];

describe('a way of writing that this tool never makes', () => {
  test.each(BAD)('%s in saved work breaks nothing', (forms) => {
    expect(readForm(forms)).toBeNull();
    for (const kind of ['date', 'number']) {
      const item = itemOf(kind, forms);
      expect(formulaOf(item)).toBe('');
      expect(coveredIn(item)).toBe(0);
      expect(() => nextStep(item)).not.toThrow();
    }
  });
  test('is left out of a file, and the others stay', () => {
    const { forms } = sheet.settle(
      itemOf('number', `${BAD.join(' ')} np...g.d..:2 +Vossb +s ?again`),
    );
    expect(forms).toBe('np...g.d..:2 +s ?again');
  });
});

test('each way that the tool does make is read', () => {
  const values = [
    ['45000', '2027-03-01'],
    ['3/4/2027', '2027-04-03'],
    ['3/3/27 2:30PM', '2027-03-03 14:30'],
    ['2027-03-04T14:30:05', '2027-03-04 14:30:05'],
    ['Mon, 1 Mar 2027, 14:30', '2027-03-01 14:30'],
    ['March 4, 2027', '2027-03-04'],
    ['20270304', '2027-03-04'],
    ['1900-01-01', '1900-01-01'],
    ['1E+05', '100000'],
    ['$ 1,234.50', '1234.5'],
    ['-1 234 567 SEK', '-1234567'],
    ["EUR 1'234-", '-1234'],
    ['12 %', '0.12'],
    ['12345678901234567890', '12345678901234567890'],
  ];
  for (const [value, becomes] of values) {
    const [token] = formsIn([{ value, becomes }]);
    expect(readForm(token), `${value} is ${token}`).not.toBeNull();
  }
});

test('no mix of them breaks the formula', async () => {
  const one = fc.oneof(
    fc
      .tuple(
        fc.constantFrom('dn', 'nd', 'wdn', 'wnd', 'iso', 'dm', 'same', 'dig'),
        fc.constantFrom('2', '4'),
        fc.constantFrom('', 'h12', 'h24', 'h12s', 'h24sTc', 'h12x', 'h24T'),
      )
      .map((parts) => parts.join('.')),
    fc
      .tuple(
        fc.constantFrom('np', 'nm', 'na', 'nb'),
        fc.constantFrom('', '%'),
        fc.constantFrom('', '$', 'SEK', '€'),
        fc.constantFrom('', 'g', 's', 'q'),
        fc.constantFrom('', 'd'),
        fc.constantFrom('', '0', '134', '2'),
        fc.constantFrom('', 'x'),
      )
      .map((parts) => parts.join('.')),
    fc.constantFrom('days', 'old', 'science'),
  );
  await fc.assert(
    fc.property(
      fc.constantFrom('date', 'number'),
      fc.array(one, { maxLength: 6 }),
      fc.constantFrom('', 'dmy', 'mdy'),
      fc.constantFrom('', 'period', 'comma'),
      (kind, all, order, mark) => {
        const formula = formulaFor({
          ...{ kind, order, mark, years: '2000', cell: 'A2' },
          program: 'excel',
          forms: all.map((form) => `${form}:1`),
        });
        expect(formula).toMatch(/^$|^=IFERROR\(/);
        expect(formula).not.toMatch(/undefined|NaN/);
      },
    ),
  );
});
