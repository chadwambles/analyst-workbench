// The small examples of R15 in specs/chart-chooser.md, one for each chart, always
// with the same invented numbers. Every bar, line and slice has its name beside it.
// See lib/drawing.js for the shapes.

const WIDTH = 320; // Fits on a phone.
const SOFT = 'allow-bg';
const STRONG = 'accent';

const text = (words, x, y, align = 'start', isBold = false) => ({
  type: 'text',
  text: words,
  x,
  y,
  align,
  isBold,
});
const box = (x, y, width, height, fill = STRONG) => ({
  type: 'box',
  x,
  y,
  width,
  height,
  radius: 0,
  fill,
  line: 'ink',
});
const line = (...points) => ({ type: 'line', points });
const dot = (x, y) => ({ type: 'dot', x, y, radius: 4, fill: STRONG });
const drawing = (height, ...shapes) => ({
  width: WIDTH,
  height,
  shapes: shapes.flat(),
});

const LABEL = 92; // Room for the names in front of lying bars.
const ROW = 30;

// rows: [[name, value, fill]], where 100 is as wide as it gets. valueAt: where the
// values go, when it isn't right after each bar.
const lying = (rows, unit = '', top = 8, valueAt = 0) =>
  rows.flatMap(([name, value, fill], index) => {
    const y = top + index * ROW;
    const width = value * 1.8;
    return [
      text(name, LABEL - 8, y + 16, 'end'),
      box(LABEL, y, width, 22, fill),
      text(`${value}${unit}`, valueAt || LABEL + width + 6, y + 16),
    ];
  });

const REGIONS = [
  ['North', 90],
  ['East', 46],
  ['South', 41],
  ['West', 33],
];

// The bars are light, so that the target line shows on them.
function targetBars(all) {
  const rows = all.map(([name, value]) => [name, value, SOFT]);
  const x = LABEL + 90 * 1.8;
  const bottom = 26 + rows.length * ROW;
  return drawing(
    bottom + 6,
    text('Target 90%', x, 16, 'middle'),
    lying(rows, '%', 28, LABEL + 104 * 1.8),
    line([x, 22], [x, bottom]),
  );
}

// A line through these heights, from left to right.
const through = (heights, from, to) =>
  line(
    ...heights.map((y, index) => [
      from + ((to - from) * index) / (heights.length - 1),
      y,
    ]),
  );

// A small chart with its name above it. place counts from 0, three on a row.
function small(place, name, shapes) {
  const x = 8 + (place % 3) * 106;
  const y = Math.floor(place / 3) * 84;
  return [text(name, x, y + 16, 'start', true), ...shapes(x, y + 24)];
}
const smallBars = (values) => (x, y) =>
  values.flatMap((value, index) => [
    box(x + index * 30, y + 48 - value, 22, value),
    text(['A', 'B', 'C'][index], x + index * 30 + 11, y + 64, 'middle'),
  ]);
const smallLine = (heights) => (x, y) => [
  through(
    heights.map((height) => y + height),
    x,
    x + 84,
  ),
  line([x, y + 50], [x + 84, y + 50]),
];

// A slice as a shape with many corners. from and to: parts of the circle, from the
// top and to the right.
function slice([x, y], radius, from, to, fill) {
  const steps = 48;
  const points = Array.from({ length: steps + 1 }, (_, index) => {
    const angle = 2 * Math.PI * (from + ((to - from) * index) / steps);
    return [x + radius * Math.sin(angle), y - radius * Math.cos(angle)];
  });
  return { type: 'shape', points: [[x, y], ...points], fill, line: 'ink' };
}

function boxPlot([name, low, start, middle, end, high], index) {
  const y = 8 + index * 38;
  const center = y + 12;
  const at = (value) => LABEL + value * 2;
  return [
    text(name, LABEL - 8, center + 5, 'end'),
    line([at(low), center], [at(high), center]),
    box(at(start), y, (end - start) * 2, 24, SOFT),
    line([at(middle), y], [at(middle), y + 24]),
  ];
}

const YEARS = ['2023', '2024', '2025', '2026'];
const COLUMNS = [40, 55, 72, 96];
const SPREAD = [14, 46, 88, 70, 42, 22, 10, 6];
const DOTS = [
  [70, 40],
  [92, 52],
  [104, 44],
  [128, 70],
  [150, 66],
  [172, 88],
  [196, 82],
  [214, 108],
  [246, 104],
  [262, 122],
];

const EXAMPLES = {
  Bars: () => drawing(128, lying(REGIONS)),
  'Grouped bars': () =>
    drawing(
      148,
      ['North', 'South'].map((name, index) =>
        text(name, 8, 40 + index * 72, 'start', true),
      ),
      lying(
        [
          ['2025', 64, SOFT],
          ['2026', 90],
        ],
        '',
        8,
      ),
      lying(
        [
          ['2025', 46, SOFT],
          ['2026', 41],
        ],
        '',
        80,
      ),
    ),
  'Small bar charts': () =>
    drawing(
      92,
      small(0, 'North', smallBars([48, 30, 18])),
      small(1, 'East', smallBars([22, 40, 26])),
      small(2, 'South', smallBars([34, 16, 44])),
    ),
  Table: () =>
    drawing(
      130,
      text('Book', 8, 20, 'start', true),
      text('Loans', 312, 20, 'end', true),
      [
        ['The Lighthouse', '412'],
        ['Bread at Home', '388'],
        ['Night Trains', '351'],
      ].flatMap(([name, loans], index) => [
        line([8, 30 + index * 32], [312, 30 + index * 32]),
        text(name, 8, 52 + index * 32),
        text(loans, 312, 52 + index * 32, 'end'),
      ]),
    ),
  'Slope chart': () =>
    drawing(
      140,
      text('2025', 96, 16, 'middle', true),
      text('2026', 224, 16, 'middle', true),
      [
        ['North', 104, 42],
        ['East', 72, 78],
        ['South', 44, 118],
      ].flatMap(([name, from, to]) => [
        line([96, from], [224, to]),
        dot(96, from),
        dot(224, to),
        text(name, 86, from + 5, 'end'),
        text(name, 234, to + 5),
      ]),
    ),
  'Small line charts': () =>
    drawing(
      168,
      [
        ['North', [40, 30, 22, 8]],
        ['East', [30, 34, 26, 28]],
        ['South', [10, 18, 30, 42]],
        ['West', [38, 20, 32, 14]],
        ['Center', [24, 24, 20, 22]],
        ['Islands', [44, 40, 30, 32]],
      ].flatMap(([name, heights], place) =>
        small(place, name, smallLine(heights)),
      ),
    ),
  Columns: () =>
    drawing(
      144,
      COLUMNS.flatMap((height, index) => {
        const x = 32 + index * 68;
        return [
          box(x, 120 - height, 48, height),
          text(`${height}`, x + 24, 114 - height, 'middle'),
          text(YEARS[index], x + 24, 138, 'middle'),
        ];
      }),
    ),
  Lines: () =>
    drawing(
      140,
      [
        ['North', [96, 84, 76, 48, 40, 20]],
        ['East', [70, 74, 64, 70, 60, 62]],
        ['South', [44, 56, 68, 84, 92, 100]],
      ].flatMap(([name, heights]) => [
        through(heights, 16, 250),
        text(name, 258, heights.at(-1) + 5),
      ]),
      line([16, 114], [250, 114]),
      text('January', 16, 132),
      text('June', 250, 132, 'end'),
    ),
  '100 percent stacked bars': () =>
    drawing(
      112,
      [
        ['2025', [50, 30, 20]],
        ['2026', [38, 30, 32]],
      ].flatMap(([year, shares], row) => {
        const y = 8 + row * 52;
        const names = ['Rent', 'Food', 'Fun'];
        const fills = [STRONG, SOFT, 'highlight'];
        let x = 48;
        return [
          text(year, 40, y + 16, 'end', true),
          ...shares.flatMap((share, index) => {
            const width = share * 2.6;
            const from = x;
            x += width;
            return [
              box(from, y, width, 22, fills[index]),
              text(`${names[index]} ${share}`, from + 2, y + 38),
            ];
          }),
        ];
      }),
    ),
  Pie: () =>
    drawing(
      140,
      slice([160, 70], 60, 0, 0.7, STRONG),
      slice([160, 70], 60, 0.7, 1, SOFT),
      text('Online 70%', 228, 90),
      text('In store 30%', 92, 48, 'end'),
    ),
  'Bars with percentages': () =>
    drawing(
      128,
      lying(
        [
          ['Rent', 40],
          ['Food', 28],
          ['Travel', 20],
          ['Other', 12],
        ],
        '%',
      ),
    ),
  'Box plots': () =>
    drawing(
      144,
      [
        ['Morning', 10, 22, 30, 44, 70],
        ['Afternoon', 20, 40, 54, 66, 100],
        ['Evening', 6, 14, 20, 28, 48],
      ].flatMap(boxPlot),
      text('0 minutes', LABEL, 138),
      text('100', LABEL + 200, 138, 'middle'),
    ),
  Histogram: () =>
    drawing(
      136,
      SPREAD.map((height, index) =>
        box(32 + index * 32, 100 - height, 32, height),
      ),
      [0, 10, 20, 30, 40].map((minutes, index) =>
        text(`${minutes}`, 32 + index * 64, 116, 'middle'),
      ),
      text('Minutes for each call', 160, 132, 'middle'),
    ),
  'Scatter plot': () =>
    drawing(
      156,
      line([48, 24], [48, 132], [296, 132]),
      DOTS.map(([x, y]) => dot(x, y)),
      text('Number sold', 8, 16),
      text('Price', 296, 150, 'end'),
    ),
  'Lines with a target line': () =>
    drawing(
      132,
      line([16, 30], [240, 30]),
      text('Target', 248, 35),
      through([96, 88, 74, 70, 56, 46], 16, 240),
      text('On time', 248, 58),
      line([16, 108], [240, 108]),
      text('January', 16, 126),
      text('June', 240, 126, 'end'),
    ),
  'Bars with a target line': () =>
    targetBars([
      ['North', 94],
      ['East', 86],
      ['South', 72],
    ]),
  'One bar with a target line': () => targetBars([['On time', 82]]),
};

// { width, height, shapes } of the example of a chart in R10.
export const exampleOf = (name) => EXAMPLES[name]();
