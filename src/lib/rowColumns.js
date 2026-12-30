// Which columns of a table of rows are in the line, and which wait until the row is
// unfolded. See "Rows" in DESIGN.md. Widths are in pixels, padding included.

const NUMBER = 44;
const TEXT = 136;
const LEAST = {
  number: 56,
  short: 80,
  kind: 120,
  amount: 132,
  line: 176,
  even: TEXT,
  condition: 176,
};
const DROPDOWN = 144;
const PAIR = 172;
const VALUE = 72;

const leastOf = ({ size, options, narrow, isPair, isValue }) => {
  if (isPair) return PAIR;
  if (isValue) return VALUE;
  if (size && LEAST[size]) return LEAST[size];
  if (options) return DROPDOWN;
  return narrow ? 72 : TEXT;
};

// How the rest of the room is shared: all of it to text, and some to what is short.
const shareOf = ({ size, options, narrow, isPair }) => {
  if (size === 'condition') return '1fr';
  if (isPair) return '1.4fr';
  if (size === 'amount') return '0.4fr';
  if (size === 'even') return '1fr';
  if (options) return null;
  return narrow ? '0.5fr' : '1fr';
};

const sum = (columns, start) =>
  columns.reduce((all, one) => all + leastOf(one), start);

// A value and its text share a column: { ...value, isPair, text: the text's column }.
function paired(columns) {
  return columns.flatMap((column, index) => {
    if (columns[index - 1]?.withNext) return [];
    if (!column.withNext) return [column];
    return [{ ...column, isPair: true, text: columns[index + 1] }];
  });
}

// columns: as ChecksTable gets them. room: the width of the table. Returns
// { line, waiting, isStacked, template }: the columns in the line and those that wait,
// both in order. isStacked: not even the line fits, so a row is words and fields under
// each other. template: for the grid of a row. number: how wide the number of a row is, or 0.
export function fitColumns(columns, room, isPhone = false, number = NUMBER) {
  const width = (line) => sum(line, number);
  const waits = columns.filter((column) => column.waits);
  let line = paired(columns.filter((column) => !column.waits));
  const gone = new Set(waits);

  if (width(line) > room && line.some(({ isPair }) => isPair)) {
    // The texts of all pairs wait together, and the values stay.
    line = line.map((column) => {
      if (!column.isPair) return column;
      gone.add(column.text);
      return { ...column, isPair: false, isValue: true, text: undefined };
    });
  }
  while (width(line) > room) {
    const last = line.findLast(({ below, isValue }) => below && !isValue);
    if (!last) break;
    line = line.filter((column) => column !== last);
    gone.add(columns.find(({ part }) => part === last.part));
  }
  if (isPhone || width(line) > room)
    return { line: [], waiting: columns, isStacked: true, template: undefined };

  const template = [
    ...(number ? [`${number}px`] : []),
    ...line.map((column) => {
      const share = shareOf(column);
      const least = `${leastOf(column)}px`;
      return share && !column.isValue ? `minmax(${least}, ${share})` : least;
    }),
  ].join(' ');
  return {
    line,
    waiting: columns.filter((column) => gone.has(column)),
    isStacked: false,
    template,
  };
}
