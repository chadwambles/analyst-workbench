// Which chart to use, what not to use, and what is wrong with the visitor's own.
// Rules R10 to R15 in specs/chart-chooser.md.
import { isFilled } from '../../lib/sheet/work.js';
import { hasData, missingIn, readColumns } from './needs.js';

// The charts of R10, each with its reason.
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
export const CHOICES = Object.keys(REASONS);

const ONE_OF = ['Table', 'Slope chart', 'Pie', 'Histogram', 'Scatter plot'];
// "bars" or "a table", for the middle of a sentence.
export const inSentence = (name) =>
  `${ONE_OF.includes(name) ? 'a ' : ''}${name[0].toLowerCase()}${name.slice(1)}`;

const MOST = 30; // More than this in a chart, and nobody finds anything.
const MOST_BESIDE = 4; // Bars side by side, or lines.
const MOST_GROUPS = 8; // Groups with bars side by side, or lines between two dates.
const MOST_SLICES = 5;

const times = (numbers) => numbers.reduce((all, one) => all * one, 1);
const severalOf = (numbers) => numbers.filter((many) => many > 1);

// How many lines there are. Without a date, the first group is along the bottom.
function countLines({ show, columns }) {
  const { groups, dates, numbers } = readColumns({ columns });
  const own = severalOf(dates).length > 0 ? groups : severalOf(groups).slice(1);
  // Next to a target, the second number is often the target.
  return times(own) * (show === 'time' ? numbers : 1);
}

function forCompare({ groups, dates }) {
  const [many, ...rest] = severalOf([...groups, ...dates]);
  const split = times(rest);
  if (many > MOST || split > MOST) return 'Table';
  if (split === 1) return 'Bars';
  return split <= MOST_BESIDE && many <= MOST_GROUPS
    ? 'Grouped bars'
    : 'Small bar charts';
}
function forTime({ dates }, lines) {
  const [moments] = severalOf(dates);
  if (lines > MOST) return 'Table';
  if (moments === 2 && lines > 1 && lines <= MOST_GROUPS) return 'Slope chart';
  if (lines > MOST_BESIDE) return 'Small line charts';
  return moments <= 4 && lines === 1 ? 'Columns' : 'Lines';
}
function forParts({ groups, dates }) {
  const [many, ...rest] = severalOf([...groups, ...dates]);
  if (many > MOST || times(rest) > MOST) return 'Table';
  if (rest.length > 0) return '100 percent stacked bars';
  return many <= 3 ? 'Pie' : 'Bars with percentages';
}
function forSpread({ groups }) {
  const many = times(groups);
  if (many > MOST) return 'Table';
  return many > 1 ? 'Box plots' : 'Histogram';
}
function forTarget({ groups, dates }, lines) {
  const many = times(groups);
  if (many > MOST) return 'Table';
  if (severalOf(dates).length > 0)
    return lines > MOST_BESIDE
      ? 'Small line charts'
      : 'Lines with a target line';
  return many > 1 ? 'Bars with a target line' : 'One bar with a target line';
}
const FIRST = {
  compare: forCompare,
  time: forTime,
  parts: forParts,
  spread: forSpread,
  relate: () => 'Scatter plot',
  target: forTarget,
};

// R10. { name, reason }, or null while the data doesn't fit.
export function choiceOf(chart) {
  if (!hasData(chart)) return null;
  const { show } = chart;
  const name = FIRST[show](readColumns(chart), countLines(chart));
  const more =
    show === 'target' && name === 'Small line charts'
      ? ' Put the target line in every one.'
      : '';
  return { name, reason: REASONS[name] + more };
}

const AVOID = {
  compare: {
    'Pie or donut':
      'People are bad at comparing slices and good at comparing lengths.',
    'Radar chart':
      'People look at the shape, and the shape changes when you reorder the spokes.',
  },
  time: {
    'Pies in a row': 'Nobody can follow one slice from pie to pie.',
    'Stacked bars':
      'Only the lowest part has a flat bottom, so only that one can be followed.',
  },
  parts: {
    '3D pie': 'The slices in front look bigger than they are.',
    Treemap:
      'Its boxes have different shapes, so their sizes are hard to compare.',
  },
  spread: {
    'A bar with the average':
      'Two groups with the same average can be very different.',
  },
  relate: {
    'Two lines with two scales':
      'You choose the scales, so you can make it show almost anything.',
  },
  target: {
    Gauge: 'It takes up as much room as a chart and shows only one number.',
  },
};
// R13. [{ name, reason }].
export const avoidOf = ({ show }) =>
  Object.entries(AVOID[show]).map(([name, reason]) => ({ name, reason }));

// The charts in "The chart you want to use".
export const OWN = {
  bars: 'Bars',
  columns: 'Columns',
  grouped: 'Grouped bars',
  smallBars: 'Small bar charts',
  stacked: 'Stacked bars',
  lines: 'Lines',
  smallLines: 'Small line charts',
  slope: 'Slope chart',
  area: 'Area',
  pie: 'Pie or donut',
  scatter: 'Scatter plot',
  histogram: 'Histogram',
  boxes: 'Box plots',
  table: 'Table',
  gauge: 'Gauge',
  three: '3D chart',
  radar: 'Radar chart',
  bubbles: 'Bubbles',
};
const FITS = {
  compare: ['bars', 'columns', 'grouped', 'smallBars', 'table'],
  time: ['lines', 'columns', 'area', 'smallLines', 'slope'],
  parts: ['pie', 'stacked', 'bars', 'columns'],
  spread: ['histogram', 'boxes'],
  relate: ['scatter', 'bubbles'],
  target: ['bars', 'columns', 'lines', 'smallBars', 'smallLines'],
};
const TO = {
  compare: 'compare things',
  time: 'show change over time',
  parts: 'show parts of a whole',
  spread: 'show how values are spread',
  relate: 'show how two numbers relate',
  target: 'show a number against a target',
};

const inUse = (chart) => (chart.own ? OWN[chart.own] : choiceOf(chart).name);
function axisLine(chart) {
  if (chart.zero !== 'no') return null;
  const name = inUse(chart);
  if (name === 'Area')
    return "The axis doesn't start at zero. People compare the size of the area, so a small difference looks big.";
  return /\b(bars?|columns|histogram)\b/i.test(name)
    ? "The axis doesn't start at zero. People compare the length of the bars, so a small difference looks big."
    : null;
}
// Whether the axis is cut, and that is fine.
export const isCutLine = (chart) =>
  chart.zero === 'no' &&
  /^(lines|small line charts|slope chart)\b/i.test(inUse(chart));

function slicesLine(chart) {
  const { groups, dates } = readColumns(chart);
  const [slices = 1] = severalOf([...groups, ...dates]);
  const isPie = ['Pie', 'Pie or donut'].includes(inUse(chart));
  return isPie && slices > MOST_SLICES
    ? `A pie with ${slices.toLocaleString('en-US')} slices can't be read. Five is the limit.`
    : null;
}
function linesLine(chart) {
  const lines = countLines(chart);
  return inUse(chart) === 'Lines' &&
    lines > MOST_BESIDE &&
    // Between two dates, a few more can still be followed.
    choiceOf(chart).name !== 'Slope chart'
    ? `${lines.toLocaleString('en-US')} lines in one chart get tangled. Four is the limit.`
    : null;
}
// Dots have two scales by nature, and the others have no scale to put on a side.
const ANY_SCALES = ['Scatter plot', 'Bubbles', 'Table', 'Pie', 'Pie or donut'];
const scalesLine = (chart) =>
  chart.scales === 'yes' && !ANY_SCALES.includes(inUse(chart))
    ? 'With two scales, you can make any two lines cross. Use two charts, one above the other.'
    : null;

// R12. Whether the visitor's own chart is fine for this message and these columns.
function isFitting(chart) {
  const { show, own } = chart;
  const { name } = choiceOf(chart);
  if (!own) return true;
  if (name === 'Table') return own === 'table';
  if (own === 'pie' && name === '100 percent stacked bars') return false;
  if (own === 'grouped' && name === 'Small bar charts') return false;
  const lines = countLines(chart);
  if (own === 'area' && lines > MOST_BESIDE) return false;
  const isBetweenTwo = readColumns(chart).dates.includes(2);
  if (own === 'slope' && !(isBetweenTwo && lines <= MOST_GROUPS)) return false;
  return FITS[show].includes(own);
}
const chartLine = (chart) =>
  isFitting(chart)
    ? null
    : `"${OWN[chart.own]}" isn't the best fit here. To ${TO[chart.show]}, use ${inSentence(choiceOf(chart).name)}.`;

// R11. [{ kind, line }], in the order of the spec, or [] while there is no chart to
// say it about.
export function warningsOf(chart) {
  if (missingIn(chart)) return [];
  return [
    { kind: 'chart', line: chartLine(chart) },
    { kind: 'axis', line: axisLine(chart) },
    { kind: 'slices', line: slicesLine(chart) },
    { kind: 'lines', line: linesLine(chart) },
    {
      kind: 'scales',
      line: scalesLine(chart),
    },
    {
      kind: 'color',
      line:
        chart.color === 'yes' &&
        "About 1 in 12 men can't tell some colors apart. Write the names next to the lines or bars.",
    },
  ].filter(({ line }) => line);
}

// What "Copy advice" copies, or '' while something is missing.
export function adviceText(chart) {
  if (missingIn(chart)) return '';
  const { name, reason } = choiceOf(chart);
  const warnings = warningsOf(chart);
  return [
    chart.say.trim(),
    '',
    `Use ${inSentence(name)}. ${reason}`,
    '',
    'What not to use:',
    ...avoidOf(chart).map((one) => `- ${one.name}: ${one.reason}`),
    ...(warnings.length > 0 ? ['', 'Warnings:'] : []),
    ...warnings.map(({ line }) => `- ${line}`),
    ...(warnings.length > 0 && isFilled(chart.keep)
      ? ['', `Kept because: ${chart.keep.trim()}`]
      : []),
  ].join('\n');
}
