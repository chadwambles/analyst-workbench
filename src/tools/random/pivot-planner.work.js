import { randomWork } from '../../lib/sheet/random.js';
import { FINDINGS } from '../pivot-planner/files.js';
import {
  foundIn,
  nextStep,
  sheet,
  withoutRows,
} from '../pivot-planner/logic.js';
import { apart } from '../pivot-planner/question.js';

// A pivot as the tool can have it without its rows: the question goes by the names of the
// columns, and no two of those are the same. What only the page knows doesn't go into files.
function possible(item) {
  const isNew = (one, at, all) => all.indexOf(one) === at;
  const lower = item.columns.map(({ name }) => name.trim().toLowerCase());
  const columns = item.columns
    .filter((_, at) => isNew(lower[at], at, lower))
    .map((column) => ({
      ...column,
      name: column.name.trim(),
      cells: '',
      order: column.kind === 'date' && column.order ? 'open' : '',
    }));
  const names = columns.map(({ name }) => name);
  const pick = (text) => names[text.length % (names.length + 1)] ?? '';
  const ids = Object.keys(FINDINGS);
  const seen = new Set();
  const keeps = item.keeps.flatMap((keep) => {
    const finding = ids[keep.finding.length % ids.length];
    const column = finding === 'large' ? '' : pick(keep.column);
    const key = `${finding} ${column}`;
    if ((finding !== 'large' && !column) || seen.has(key)) return [];
    seen.add(key);
    return [{ ...keep, finding, column, gone: '' }];
  });
  const filter = pick(item.filter);
  const own = {
    ...item,
    value: pick(item.value),
    by: pick(item.by),
    across: pick(item.across),
    date: pick(item.date),
    filter,
    keepOnly: filter ? item.keepOnly.trim() : '',
    measure:
      (item.kind === 'different' && item.measure === 'count') ||
      (item.kind === 'share' && item.measure !== 'count')
        ? 'sum'
        : item.measure,
    size: '',
    opened: '',
    columns,
    keeps,
  };
  // A column is in one place of the table.
  const made = withoutRows(
    ['kind', 'by', 'date', 'across', 'filter'].reduce(
      (all, place) => apart(all, { [place]: all[place] }),
      own,
    ),
  );
  // A reason for something that this question doesn't have is in no file.
  return { ...made, keeps: foundIn(made) };
}

export const {
  columns,
  csvRows,
  fromCsv,
  fromText,
  isSavedWork,
  item,
  keptInCsv,
  keptInText,
  key,
  status,
  toMarkdown,
} = randomWork(sheet, nextStep, possible);
export { nextStep };
