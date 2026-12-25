import { describe, expect, test } from 'vitest';
import {
  adviceText,
  avoidOf,
  choiceOf,
  isCutLine,
  warningsOf,
} from './advice.js';
import { chart } from './testChart.js';

const REASONS = {
  'Grouped bars':
    'Bars side by side show how each group splits up. More than four side by side are hard to compare.',
  'Small bar charts':
    'With this many, one chart gets crowded. Give each one its own small chart, all with the same scale.',
  Table:
    'More than 30 of anything is too much for one chart. Show the top ten, or give people a table to search.',
  Bars: 'Length is what people compare best. Horizontal bars leave room for long names. Put the longest first, unless they have an order of their own, such as months.',
  'Slope chart':
    'With two dates, a line for each one shows which went up and which went down.',
  'Small line charts':
    'More than four lines get tangled. Give each one its own small chart, all with the same scale.',
  Columns:
    'With only a few dates, columns are easy to read. A line would suggest values in between.',
  Lines:
    'A line shows the direction at a glance. Write the name at the end of each line.',
  '100 percent stacked bars':
    "Bars of the same length show how the shares differ. Pies next to each other can't be compared.",
  Pie: 'With two or three parts, a pie makes it clear that they add up to a whole.',
  'Bars with percentages':
    'With more than three parts, bars are easier to compare than slices. Say in the title that they add up to 100 percent.',
  'Box plots':
    'A box for each group lets people compare the middle and the spread.',
  Histogram:
    'It shows where most values are, and which ones are far from the rest. An average hides both.',
  'Scatter plot':
    "Each dot is one case. You see whether the two numbers move together, and which cases don't fit.",
  'Lines with a target line':
    'It shows whether you are getting closer to the target.',
  'Bars with a target line': 'Everyone can see which ones reached the target.',
  'One bar with a target line':
    'A single number with its target needs no more than this. A gauge takes more room and says less.',
};

// Every row of R10, on both sides of its limits. The number is there too.
const CHOICES = [
  ['compare', ['group 6', 'group 2'], 'Grouped bars'],
  ['compare', ['group 8', 'group 4'], 'Grouped bars'],
  ['compare', ['group 8', 'group 5'], 'Small bar charts'],
  ['compare', ['group 9', 'group 4'], 'Small bar charts'],
  ['compare', ['group 30', 'group 30'], 'Small bar charts'],
  // All the columns after the first count together.
  ['compare', ['group 6', 'group 2', 'group 2'], 'Grouped bars'],
  ['compare', ['group 6', 'group 2', 'group 3'], 'Small bar charts'],
  ['compare', ['group 31', 'group 2'], 'Table'],
  ['compare', ['group 2', 'group 31'], 'Table'],
  ['compare', ['group 31'], 'Table'],
  ['compare', ['group 1,200'], 'Table'],
  ['compare', ['date 31'], 'Table'],
  ['compare', ['group 30'], 'Bars'],
  // One value is no split.
  ['compare', ['group 1', 'group 5'], 'Bars'],
  ['compare', ['group 6', 'group 1'], 'Bars'],
  ['compare', ['date 30'], 'Bars'],
  ['time', ['date 2', 'group 2'], 'Slope chart'],
  ['time', ['date 2', 'group 8'], 'Slope chart'],
  ['time', ['date 2', 'group 9'], 'Small line charts'],
  ['time', ['date 2', 'number'], 'Slope chart'],
  ['time', ['date 3', 'group 5'], 'Small line charts'],
  ['time', ['date 12', 'group 5'], 'Small line charts'],
  ['time', ['date 12', 'group 30'], 'Small line charts'],
  ['time', ['date 12', 'group 31'], 'Table'],
  ['time', ['date 12', 'group 3', 'group 12'], 'Table'],
  ['time', ['date 12', 'group 3', 'group 2'], 'Small line charts'],
  ['time', ['date 12', 'group 4'], 'Lines'],
  // Every number has lines of its own.
  ['time', ['date 12', 'number'], 'Lines'],
  ['time', ['date 4', 'number'], 'Lines'],
  ['time', ['date 12', 'group 3', 'number'], 'Small line charts'],
  ['time', ['date 4', 'group 4'], 'Lines'],
  ['time', ['date 3', 'group 2'], 'Lines'],
  ['time', ['date 2', 'group 1'], 'Columns'],
  ['time', ['date 1', 'date 4'], 'Columns'],
  ['time', ['date 4'], 'Columns'],
  ['time', ['date 2'], 'Columns'],
  ['time', ['date 5'], 'Lines'],
  ['parts', ['group 5', 'date 12'], '100 percent stacked bars'],
  ['parts', ['group 3', 'group 2'], '100 percent stacked bars'],
  ['parts', ['group 30', 'date 30'], '100 percent stacked bars'],
  ['parts', ['group 31', 'date 12'], 'Table'],
  ['parts', ['group 5', 'date 31'], 'Table'],
  ['parts', ['group 31'], 'Table'],
  ['parts', ['group 30'], 'Bars with percentages'],
  ['parts', ['group 3', 'date 1'], 'Pie'],
  ['parts', ['group 2'], 'Pie'],
  ['parts', ['group 3'], 'Pie'],
  ['parts', ['group 4'], 'Bars with percentages'],
  ['parts', ['date 4'], 'Bars with percentages'],
  ['spread', ['group 2'], 'Box plots'],
  ['spread', ['group 30'], 'Box plots'],
  ['spread', ['group 31'], 'Table'],
  ['spread', ['group 1'], 'Histogram'],
  ['spread', [], 'Histogram'],
  ['relate', ['number'], 'Scatter plot'],
  ['relate', ['number', 'group 6'], 'Scatter plot'],
  ['target', ['date 2'], 'Lines with a target line'],
  ['target', ['date 2', 'group 4'], 'Lines with a target line'],
  // The second number is often the target.
  ['target', ['date 12', 'group 4', 'number'], 'Lines with a target line'],
  ['target', ['date 12', 'group 31'], 'Table'],
  ['target', ['group 31'], 'Table'],
  ['target', ['group 30'], 'Bars with a target line'],
  ['target', ['date 1', 'group 2'], 'Bars with a target line'],
  ['target', ['group 2'], 'Bars with a target line'],
  ['target', ['group 1'], 'One bar with a target line'],
  ['target', ['date 1'], 'One bar with a target line'],
  ['target', [], 'One bar with a target line'],
];

describe('R10: the first choice', () => {
  test.each(CHOICES)(
    'AC-14, AC-15, AC-16: %s with %j is "%s"',
    (show, columns, name) => {
      expect(
        choiceOf(chart({ show, columns: [...columns, 'number'] })),
      ).toEqual({ name, reason: REASONS[name] });
    },
  );

  test('with a target, small line charts have the line too', () => {
    const own = { show: 'target', columns: ['date 12', 'group 5', 'number'] };
    expect(choiceOf(chart(own))).toEqual({
      name: 'Small line charts',
      reason: `${REASONS['Small line charts']} Put the target line in every one.`,
    });
  });

  test('every reason is in the table above', () => {
    expect(new Set(CHOICES.map(([, , name]) => name))).toEqual(
      new Set(Object.keys(REASONS)),
    );
  });

  test('the order of the columns makes no difference, apart from the groups', () => {
    const nameOf = (columns) => choiceOf(chart({ columns })).name;
    expect(nameOf(['number', 'group 8', 'group 4'])).toBe('Grouped bars');
    expect(nameOf(['group 4', 'number', 'group 8'])).toBe('Small bar charts');
  });

  test('the first choice never gets a warning when it is chosen by name', () => {
    const OWN_NAME = {
      Pie: 'Pie or donut',
      '100 percent stacked bars': 'Stacked bars',
      'Bars with percentages': 'Bars',
      'Lines with a target line': 'Lines',
      'Bars with a target line': 'Bars',
      'One bar with a target line': 'Bars',
    };
    for (const [show, columns, name] of CHOICES) {
      const own = OWN_NAME[name] ?? name;
      const all = [...columns, 'number'];
      expect([
        show,
        columns,
        warningsOf(chart({ show, columns: all, own })),
      ]).toEqual([show, columns, []]);
    }
  });

  test('another chart of your own does not change it', () => {
    expect(choiceOf(chart({ own: 'Gauge' })).name).toBe('Bars');
  });

  test('there is none while the data does not fit', () => {
    expect(choiceOf(chart({ columns: [] }))).toBeNull();
    expect(choiceOf(chart({ columns: ['group 6'] }))).toBeNull();
    expect(choiceOf(chart({ columns: ['group 1', 'number'] }))).toBeNull();
  });
});

describe('R13: what not to use', () => {
  test.each([
    [
      'compare',
      [
        [
          'Pie or donut',
          'People are bad at comparing slices and good at comparing lengths.',
        ],
        [
          'Radar chart',
          'People look at the shape, and the shape changes when you reorder the spokes.',
        ],
      ],
    ],
    [
      'time',
      [
        ['Pies in a row', 'Nobody can follow one slice from pie to pie.'],
        [
          'Stacked bars',
          'Only the lowest part has a flat bottom, so only that one can be followed.',
        ],
      ],
    ],
    [
      'parts',
      [
        ['3D pie', 'The slices in front look bigger than they are.'],
        [
          'Treemap',
          'Its boxes have different shapes, so their sizes are hard to compare.',
        ],
      ],
    ],
    [
      'spread',
      [
        [
          'A bar with the average',
          'Two groups with the same average can be very different.',
        ],
      ],
    ],
    [
      'relate',
      [
        [
          'Two lines with two scales',
          'You choose the scales, so you can make it show almost anything.',
        ],
      ],
    ],
    [
      'target',
      [
        [
          'Gauge',
          'It takes up as much room as a chart and shows only one number.',
        ],
      ],
    ],
  ])('AC-19: for "%s"', (show, all) => {
    const columns = ['date 12', 'group 6', 'number', 'number'];
    expect(avoidOf(chart({ show, columns }))).toEqual(
      all.map(([name, reason]) => ({ name, reason })),
    );
  });

  test('AC-20: the first choice is never in it', () => {
    for (const [show, columns] of CHOICES) {
      const own = chart({ show, columns: [...columns, 'number'] });
      expect(avoidOf(own).map(({ name }) => name)).not.toContain(
        choiceOf(own).name,
      );
    }
  });
});

describe('R11: warnings', () => {
  const AXIS =
    "The axis doesn't start at zero. People compare the length of the bars, so a small difference looks big.";
  const SCALES =
    'With two scales, you can make any two lines cross. Use two charts, one above the other.';
  const COLOR =
    "About 1 in 12 men can't tell some colors apart. Write the names next to the lines or bars.";
  const TIME = { show: 'time', columns: ['date 12', 'group 4', 'number'] };
  const PARTS = { show: 'parts', columns: ['group 6', 'number'] };
  const linesOf = (parts) =>
    warningsOf(chart(parts)).map(({ kind, line }) => [kind, line]);

  test('a chart without any has none', () => {
    expect(linesOf()).toEqual([]);
  });

  test.each([
    ['bars', {}],
    ['grouped bars', { columns: ['group 6', 'group 2', 'number'] }],
    ['small bar charts', { columns: ['group 6', 'group 5', 'number'] }],
    ['columns', { show: 'time', columns: ['date 4', 'number'] }],
    ['bars with percentages', PARTS],
    ['bars with a target line', { show: 'target' }],
    ['bars of your own', { ...TIME, own: 'Columns' }],
    ['a histogram', { show: 'spread', columns: ['number'] }],
  ])('AC-21: a cut axis with %s', (_, parts) => {
    expect(linesOf({ ...parts, zero: 'no' })).toEqual([['axis', AXIS]]);
  });

  test.each([
    ['lines', TIME],
    [
      'lines of your own',
      { ...TIME, columns: ['date 4', 'number'], own: 'Lines' },
    ],
    ['a scatter plot', { show: 'relate', columns: ['number', 'number'] }],
    ['a table', { columns: ['group 31', 'number'] }],
  ])('AC-21: a cut axis is fine with %s', (_, parts) => {
    expect(linesOf({ ...parts, zero: 'no' })).toEqual([]);
  });

  test('an area with a cut axis has words of its own', () => {
    expect(linesOf({ ...TIME, own: 'Area', zero: 'no' })).toEqual([
      [
        'axis',
        "The axis doesn't start at zero. People compare the size of the area, so a small difference looks big.",
      ],
    ]);
    expect(linesOf({ ...TIME, own: 'Area' })).toEqual([]);
  });

  test('AC-21: only lines with a cut axis are said to be fine', () => {
    const isFine = (parts) =>
      isCutLine(chart({ ...TIME, zero: 'no', ...parts }));
    expect(isFine()).toBe(true);
    expect(isFine({ own: 'Small line charts' })).toBe(true);
    expect(isFine({ columns: ['date 2', 'group 3', 'number'] })).toBe(true);
    expect(isFine({ zero: 'yes' })).toBe(false);
    expect(isFine({ own: 'Columns' })).toBe(false);
    expect(isFine({ show: 'target', own: 'Bars' })).toBe(false);
    // This has a line too, but its bars are what people compare.
    expect(isFine({ show: 'target', columns: ['group 6', 'number'] })).toBe(
      false,
    );
  });

  test('AC-22: a pie can have five slices, and not six', () => {
    const pie = (groups) =>
      linesOf({
        ...PARTS,
        columns: [`group ${groups}`, 'number'],
        own: 'Pie or donut',
      });
    expect(pie(5)).toEqual([]);
    expect(pie(6)).toEqual([
      ['slices', "A pie with 6 slices can't be read. Five is the limit."],
    ]);
    expect(pie(9)).toEqual([
      ['slices', "A pie with 9 slices can't be read. Five is the limit."],
    ]);
  });

  test('a chart can have four lines, and not five', () => {
    const lines = (groups, own) =>
      linesOf({
        ...TIME,
        columns: ['date 12', `group ${groups}`, 'number'],
        own,
      });
    expect(lines(4, 'Lines')).toEqual([]);
    expect(lines(5, 'Lines')).toEqual([
      ['lines', '5 lines in one chart get tangled. Four is the limit.'],
    ]);
    // Then it is small line charts.
    expect(lines(9)).toEqual([]);
  });

  test('without a date, the first group is along the bottom and is no line', () => {
    const lines = (columns) =>
      linesOf({ show: 'target', columns, own: 'Lines' });
    expect(lines(['group 6', 'number'])).toEqual([]);
    expect(lines(['group 6', 'group 5', 'number'])).toEqual([
      ['lines', '5 lines in one chart get tangled. Four is the limit.'],
    ]);
  });

  test('between two dates, eight lines are fine', () => {
    const lines = (groups) =>
      linesOf({
        ...TIME,
        columns: ['date 2', `group ${groups}`, 'number'],
        own: 'Lines',
      });
    expect(lines(8)).toEqual([]);
    expect(lines(9)).toEqual([
      ['lines', '9 lines in one chart get tangled. Four is the limit.'],
    ]);
  });

  test('AC-22: a group with one value is not what the slices are of', () => {
    expect(
      linesOf({
        show: 'parts',
        columns: ['group 1', 'group 9', 'number'],
        own: 'Pie or donut',
      }),
    ).toEqual([
      ['slices', "A pie with 9 slices can't be read. Five is the limit."],
    ]);
  });

  test('a table and a pie have no scale to put on a side', () => {
    const scales = 'yes';
    expect(linesOf({ columns: ['group 31', 'number'], scales })).toEqual([]);
    const parts = { show: 'parts', columns: ['group 3', 'number'], scales };
    expect(linesOf(parts)).toEqual([]);
    expect(linesOf({ ...parts, own: 'Pie or donut' })).toEqual([]);
  });

  test.each([undefined, 'Scatter plot', 'Bubbles'])(
    'dots have two scales by nature: %s',
    (own) => {
      const columns = ['number', 'number'];
      expect(linesOf({ show: 'relate', columns, own, scales: 'yes' })).toEqual(
        [],
      );
    },
  );

  test.each([
    ['two scales', { scales: 'yes' }, ['scales', SCALES]],
    ['color alone', { color: 'yes' }, ['color', COLOR]],
  ])('AC-23: %s', (_, parts, warning) => {
    expect(linesOf(parts)).toEqual([warning]);
    expect(linesOf({ ...TIME, ...parts })).toEqual([warning]);
  });

  test('they are in the order of the spec, also with a reason', () => {
    const PIE = [
      [
        'chart',
        '"Pie or donut" isn\'t the best fit here. To compare things, use bars.',
      ],
      ['slices', "A pie with 9 slices can't be read. Five is the limit."],
      ['color', COLOR],
    ];
    const parts = {
      columns: ['group 9', 'number'],
      own: 'Pie or donut',
      scales: 'yes',
      color: 'yes',
    };
    expect(linesOf(parts)).toEqual(PIE);
    expect(linesOf({ ...parts, keep: 'The board wants it' })).toEqual(PIE);
    expect(
      linesOf({ zero: 'no', scales: 'yes', color: 'yes' }).map(
        ([kind]) => kind,
      ),
    ).toEqual(['axis', 'scales', 'color']);
  });
});

describe('R12: using another chart', () => {
  const ALL = [
    'Bars',
    'Columns',
    'Grouped bars',
    'Small bar charts',
    'Stacked bars',
    'Lines',
    'Small line charts',
    'Slope chart',
    'Area',
    'Pie or donut',
    'Scatter plot',
    'Histogram',
    'Box plots',
    'Table',
    'Gauge',
    '3D chart',
    'Radar chart',
    'Bubbles',
  ];
  const columns = ['date 2', 'group 2', 'number', 'number'];

  test.each([
    // Pies in a row.
    [
      'parts',
      ['group 3', 'date 12'],
      'Pie or donut',
      '100 percent stacked bars',
    ],
    ['time', ['date 12', 'group 3'], 'Slope chart', 'lines'],
    ['time', ['date 2', 'group 9'], 'Slope chart', 'small line charts'],
    ['time', ['date 12', 'group 5'], 'Area', 'small line charts'],
    ['compare', ['group 6', 'group 5'], 'Grouped bars', 'small bar charts'],
    ['compare', ['group 31'], 'Bars', 'a table'],
    ['compare', ['group 31'], 'Grouped bars', 'a table'],
    ['parts', ['group 31'], 'Columns', 'a table'],
  ])('for "%s" with %j, %s is not fine', (show, own, name, better) => {
    const found = warningsOf(
      chart({ show, columns: [...own, 'number'], own: name }),
    );
    expect(found.map(({ kind }) => kind)).toEqual(['chart']);
    expect(found[0].line).toContain(`use ${better}.`);
  });

  test.each([
    [
      'compare',
      ['Bars', 'Columns', 'Grouped bars', 'Small bar charts', 'Table'],
    ],
    ['time', ['Columns', 'Lines', 'Small line charts', 'Slope chart', 'Area']],
    ['parts', ['Bars', 'Columns', 'Stacked bars']],
    ['spread', ['Histogram', 'Box plots']],
    ['relate', ['Scatter plot', 'Bubbles']],
    [
      'target',
      ['Bars', 'Columns', 'Small bar charts', 'Lines', 'Small line charts'],
    ],
  ])('for "%s" only %j fit', (show, fits) => {
    const isFine = (own) =>
      warningsOf(chart({ show, columns, own })).every(
        ({ kind }) => kind !== 'chart',
      );
    expect(ALL.filter(isFine)).toEqual(fits);
  });

  test.each([
    [
      'AC-24',
      'compare',
      ['group 6'],
      'Pie or donut',
      'To compare things, use bars.',
    ],
    ['R12', 'compare', ['group 6'], '3D chart', 'To compare things, use bars.'],
    // It names the first choice for this chart, and not the one in the table.
    [
      'R12',
      'compare',
      ['group 6', 'group 2'],
      'Radar chart',
      'To compare things, use grouped bars.',
    ],
    [
      'R12',
      'time',
      ['date 12'],
      'Pie or donut',
      'To show change over time, use lines.',
    ],
    [
      'R12',
      'time',
      ['date 12', 'group 5'],
      'Gauge',
      'To show change over time, use small line charts.',
    ],
    [
      'R12',
      'parts',
      ['group 6'],
      'Radar chart',
      'To show parts of a whole, use bars with percentages.',
    ],
    [
      'R12',
      'spread',
      [],
      'Table',
      'To show how values are spread, use a histogram.',
    ],
    [
      'R12',
      'relate',
      ['number'],
      'Histogram',
      'To show how two numbers relate, use a scatter plot.',
    ],
    [
      'R12',
      'target',
      ['group 6'],
      'Gauge',
      'To show a number against a target, use bars with a target line.',
    ],
  ])('%s: for "%s" with %j, %s', (_, show, own, name, end) => {
    expect(
      warningsOf(chart({ show, columns: [...own, 'number'], own: name })),
    ).toContainEqual({
      kind: 'chart',
      line: `"${name}" isn't the best fit here. ${end}`,
    });
  });
});

describe('R15: the advice as text', () => {
  test('AC-26: has everything, and the reason to keep the warnings', () => {
    const text = adviceText(
      chart({ color: 'yes', keep: 'We print it in black' }),
    );
    for (const words of [
      'The north sells twice as much as any other region',
      REASONS.Bars,
      'Pie or donut',
      'People are bad at comparing slices and good at comparing lengths.',
      'Radar chart',
      'People look at the shape, and the shape changes when you reorder the spokes.',
      "About 1 in 12 men can't tell some colors apart. Write the names next to the lines or bars.",
      'We print it in black',
    ]) {
      expect(text).toContain(words);
    }
    expect(text).toMatch(/\bbars\b/i);
  });

  const START = [
    'The north sells twice as much as any other region',
    '',
    `Use bars. ${REASONS.Bars}`,
    '',
    'What not to use:',
    '- Pie or donut: People are bad at comparing slices and good at comparing lengths.',
    '- Radar chart: People look at the shape, and the shape changes when you reorder the spokes.',
  ];
  const WARNINGS = [
    '',
    'Warnings:',
    '- With two scales, you can make any two lines cross. Use two charts, one above the other.',
    "- About 1 in 12 men can't tell some colors apart. Write the names next to the lines or bars.",
  ];
  const TWO = { scales: 'yes', color: 'yes' };
  const say = ` ${START[0]} `;
  test.each([
    ['without a warning', { say }, START],
    ['with a reason and no warning', { keep: 'Printed' }, START],
    ['with two warnings', TWO, [...START, ...WARNINGS]],
    [
      'with a reason',
      { ...TWO, keep: ' Printed ' },
      [...START, ...WARNINGS, '', 'Kept because: Printed'],
    ],
  ])('is laid out like this %s', (_, parts, lines) => {
    expect(adviceText(chart(parts)).split('\n')).toEqual(lines);
  });

  test.each([
    ['nothing to show', { say: '' }],
    ['no message', { show: '' }],
    ['no columns', { columns: [] }],
    ['a column without a kind', { columns: [{ name: 'Region' }, 'number'] }],
    ['no number of groups', { columns: ['group', 'number'] }],
    ['data that does not fit', { columns: ['group 6'] }],
  ])('is empty with %s', (_, parts) => {
    expect(adviceText(chart(parts))).toBe('');
  });
});
