import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const NAMES = { group: 'Region', date: 'Month', number: 'Sales' };

// The saved value for a chart in "The chart you want to use", by its words.
export const ownOf = (words) =>
  Object.entries(sheet.fields.own.choices).find(
    ([, name]) => name === words,
  )[0];

// 'group 6' is a column with 6 different values. A column can be { name, kind,
// many } too. Their ids are c1, c2.
const toParts = (column) => {
  if (typeof column !== 'string') return column;
  const [kind, many = ''] = column.split(' ');
  return { name: NAMES[kind], kind, many };
};

// A chart that is ready: bars. own is in words.
export const chart = ({
  columns = ['group 6', 'number'],
  own,
  ...rest
} = {}) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  say: 'The north sells twice as much as any other region',
  show: 'compare',
  ...rest,
  own: own ? ownOf(own) : '',
  columns: columns.map((column, index) =>
    newRow(sheet, 'columns', `c${index + 1}`, toParts(column)),
  ),
});
