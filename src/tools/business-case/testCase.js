import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// One amount. numbers: [low, likely, high], or one number for all three.
export const amount = (kind, when, numbers, parts = {}) => {
  const [low, likely, high] = Array.isArray(numbers)
    ? numbers
    : [numbers, numbers, numbers];
  return {
    name: 'License',
    kind,
    when,
    low: `${low}`,
    likely: `${likely}`,
    high: `${high}`,
    source: 'Price list',
    ...parts,
  };
};

// A case for the tests of this folder: it works at once, and looks 3 years ahead,
// unless parts say otherwise. The ids of the amounts are a1, a2.
export const make = (amounts, parts = {}) => ({
  ...createItem(sheet, 'c1', '2027-05-20T09:00:00.000Z'),
  title: 'Online booking',
  what: 'Patients book online',
  nothing: 'Nothing changes',
  months: '0',
  ...parts,
  amounts: amounts.map((one, index) =>
    newRow(sheet, 'amounts', `a${index + 1}`, one),
  ),
});

// The case under "Exports" in the spec.
export const clinic = () =>
  make(
    [
      amount('cost', 'once', [14000, 18000, 26000], {
        name: 'Building it',
        source: 'Quote of 3 May',
      }),
      amount('cost', 'month', [150, 150, 200]),
      amount('gain', 'month', [700, 1100, 1500], {
        name: 'Hours at the front desk',
        source: 'Counted for two weeks in April',
      }),
      amount('nothing', 'month', [300, 400, 500], {
        name: 'Phone contract',
        source: 'Invoice of March',
      }),
    ],
    {
      title: 'Online booking for the clinic',
      what: 'Patients book their own appointment online',
      nothing: 'The front desk keeps answering 90 calls a day',
      months: '4',
    },
  );

// Which of its numbers an amount has in each case, as in R10.
const TAKES = {
  Worst: { cost: 'high', gain: 'low', nothing: 'low' },
  Likely: { cost: 'likely', gain: 'likely', nothing: 'likely' },
  Best: { cost: 'low', gain: 'high', nothing: 'high' },
};

// R9 as a list of every month, to compare the tool with. It walks through all of
// them, and counts in twelfths of a cent, so that nothing is rounded on the way.
export function monthByMonth({ years, months, amounts }, name) {
  const last = 12 * Number(years);
  const firstWorking = Number(months) + 1;
  let doing = 0;
  let nothing = 0;
  const soFar = [];
  // Month 0 is the start.
  for (let month = 0; month <= last; month += 1) {
    const works = month >= firstWorking;
    for (const one of amounts) {
      const cents = Math.round(Number(one[TAKES[name][one.kind]]) * 100);
      const isOnce = one.when === 'once';
      const part = one.when === 'year' ? cents : cents * 12;
      if (one.kind === 'cost' && (isOnce ? month === 0 : works)) doing -= part;
      if (one.kind === 'gain' && (isOnce ? month === firstWorking : works)) {
        doing += part;
      }
      if (one.kind === 'nothing') {
        if (isOnce ? month === firstWorking : month > 0) nothing -= part;
        if (!isOnce && month > 0 && !works) doing -= part;
      }
    }
    soFar.push(doing - nothing);
  }
  const lastBelow = soFar.findLastIndex((all) => all < 0);
  const round = (twelfths) => Math.round(twelfths / 1200) + 0;
  return {
    name,
    doing: round(doing),
    nothing: round(nothing),
    difference: round(doing - nothing),
    paysAfter: lastBelow === last ? null : lastBelow + 1,
  };
}

// -0 is 0 to a visitor.
export const withoutMinusZero = (rows) =>
  rows?.map((row) => ({
    ...row,
    doing: row.doing + 0,
    nothing: row.nothing + 0,
    difference: row.difference + 0,
  })) ?? null;
