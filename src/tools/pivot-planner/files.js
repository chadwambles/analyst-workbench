// How a pivot looks in a CSV and in Markdown. Exports and Import in specs/pivot-planner.md. A
// finding is named in words, and in the CSV it is on the row of its column.
import { cutText } from '../../lib/cutText.js';
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { hasFilter, isOverTime, rowsBy, sideBySide } from './question.js';
import { NAME } from './rows.js';

export const FINDINGS = {
  ids: 'A total of IDs or years',
  average: 'An average of averages',
  twice: 'People counted twice',
  orders: 'Day first and month first',
  dates: 'Dates that are text',
  numbers: 'Numbers that are text',
  empty: 'Empty cells',
  code: 'A code in the sheet',
  space: 'A space too many',
  large: 'Too large to read',
};
const idOf = (words) =>
  Object.keys(FINDINGS).find((id) => isSameText(FINDINGS[id], words));

// Dates such as 3/4/2027 that nothing proves. A file can't say it another way.
const UNPROVEN = 'open';
const short = (text) => (text.length > 40 ? `${cutText(text, 40)}...` : text);

const columnsOut = ({ columns }) =>
  columns.map((column) => ({
    ...column,
    kind: column.order === 'open' ? UNPROVEN : column.kind,
  }));
const findingsOut = ({ keeps }) =>
  keeps
    // A reason that isn't on the page would go along without the visitor knowing.
    .filter(({ gone }) => gone !== 'yes')
    .map((keep) => ({ ...keep, finding: FINDINGS[keep.finding] ?? '' }));
const measureOut = ({ kind, measure }) => {
  if (kind === 'different' && measure === 'sum') return '';
  // A share is of a total or a count.
  return kind === 'share' && measure !== 'count' ? 'sum' : measure;
};
// What says nothing about this question isn't there.
const fieldsOut = (item) => ({
  ...item,
  step: isOverTime(item) || item.step !== 'month' ? item.step : '',
  measure: measureOut(item),
});

// again: works out what is found, without the rows.
export function formatsFor({ fields, tables }, { again }) {
  const { name, kind, use, decimals } = tables.columns.parts;
  const { finding, why } = tables.keeps.parts;
  const kindPart = {
    ...kind,
    choices: { ...kind.choices, [UNPROVEN]: 'Date, day or month first?' },
  };

  function settle(item) {
    const problem = (words) => ({ problem: words });
    const columns = item.columns.map((column) => ({
      ...column,
      cells: '',
      kind: column.kind === UNPROVEN ? 'date' : column.kind,
      order: column.kind === UNPROVEN ? 'open' : '',
    }));
    const names = columns.map((column) => column.name.trim().toLowerCase());
    const twice = names.findIndex((own, at) => names.indexOf(own) !== at);
    if (twice !== -1)
      return problem(
        `Two columns are called "${short(columns[twice].name)}". Give each a name of its own.`,
      );
    // As the name is in the list of columns, or with a row of its own there.
    const find = (words) =>
      columns.find((column) => isSameText(column.name, words));
    const next = { ...item };
    const added = [
      ['value', ''],
      ['by', ''],
      ['across', ''],
      ['date', 'date'],
      ['filter', ''],
    ];
    for (const [place, own] of added) {
      if (!isFilled(item[place])) continue;
      const known = find(item[place]);
      if (known) next[place] = known.name;
      else
        columns.push({
          id: `columns-${columns.length + 1}`,
          name: item[place].trim(),
          kind: own,
          use: '',
          decimals: '',
          cells: '',
          order: '',
        });
    }
    if (columns.length > tables.columns.limit)
      return problem(
        `There are ${columns.length} columns. The limit is ${tables.columns.limit}.`,
      );
    const places = [rowsBy(next), sideBySide(next), next.filter].filter(
      isFilled,
    );
    const twicePlaced = places.find((own, at) => places.indexOf(own) !== at);
    if (next.kind && twicePlaced)
      return problem(
        `"${short(twicePlaced)}" is there twice. A pivot table can have a column in one place only: for each, side by side, or only where.`,
      );
    if (!isFilled(next.filter)) next.keepOnly = '';
    const keeps = [];
    for (const keep of item.keeps) {
      const id = idOf(keep.finding);
      if (!id)
        return problem(
          `"${short(keep.finding)}" is not a finding of this tool. It can be ${Object.values(
            FINDINGS,
          )
            .map((words) => `"${words}"`)
            .join(', ')}.`,
        );
      if (id !== 'large' && !isFilled(keep.column))
        return problem(`"${FINDINGS[id]}" needs the name of its column.`);
      keeps.push({
        ...keep,
        finding: id,
        column:
          id === 'large' ? '' : (find(keep.column)?.name ?? keep.column.trim()),
      });
    }
    return again({ ...next, columns, keeps });
  }

  const csv = {
    tables: {
      columns: {
        ...tables.columns,
        limit: tables.columns.limit + tables.keeps.limit,
        parts: {
          name: { ...name, isNeeded: false },
          kind: kindPart,
          use,
          decimals,
          finding: { ...finding, isNeeded: false },
          why,
        },
      },
    },
    // A second finding about a column has a row of its own, and so has one about none.
    forFiles(item) {
      const left = findingsOut(item);
      const take = (column) => {
        const at = left.findIndex((keep) => keep.column === column);
        return at === -1 ? { finding: '', why: '' } : left.splice(at, 1)[0];
      };
      const rows = columnsOut(item).map((column) => {
        const { finding: words, why: reason } = take(column.name);
        return { ...column, finding: words, why: reason };
      });
      const more = left.map((keep) => ({
        id: keep.id,
        name: keep.column,
        kind: '',
        use: '',
        decimals: '',
        finding: keep.finding,
        why: keep.why,
      }));
      return { ...fieldsOut(item), columns: [...rows, ...more] };
    },
    settle(item) {
      const columns = [];
      const keeps = [];
      for (const { finding: words, why: reason, ...column } of item.columns) {
        if (isFilled(words))
          keeps.push({
            id: `keeps-${keeps.length + 1}`,
            finding: words,
            column: column.name,
            why: reason,
            gone: '',
          });
        else if (isFilled(reason))
          return {
            problem: `There is a reason, "${short(reason)}", without a finding.`,
          };
        const isKnown = columns.some((own) =>
          isSameText(own.name, column.name),
        );
        const isMore = isFilled(words) && !column.kind && !column.use;
        if (!isFilled(column.name) || (isKnown && isMore)) continue;
        columns.push({ ...column, cells: '', order: '' });
      }
      if (keeps.length > tables.keeps.limit)
        return {
          problem: `There are ${keeps.length} findings. The limit is ${tables.keeps.limit}.`,
        };
      return settle({ ...item, columns, keeps });
    },
  };

  // "Status is Paid" is one line.
  const { keepOnly, filter, ...others } = fields;
  const isWords = ` ${keepOnly.name} `;
  const inOrder = Object.fromEntries(
    Object.entries({ ...others, filter }).flatMap(([part, own]) => {
      if (part === 'filter') return [];
      const line = [[part, own]];
      // Behind the step of the dates.
      if (part === 'step')
        line.push(['filter', { ...filter, limit: 2 * NAME + isWords.length }]);
      return line;
    }),
  );
  const text = {
    fields: inOrder,
    tables: {
      columns: {
        ...tables.columns,
        parts: { name, kind: kindPart, use, decimals },
      },
      keeps: tables.keeps,
    },
    // No headings above the two tables: their first columns tell them apart.
    header: () => undefined,
    forFiles: (item) => ({
      ...fieldsOut(item),
      filter: hasFilter(item)
        ? `${item.filter}${isFilled(item.keepOnly) ? `${isWords}${item.keepOnly}` : ''}`
        : '',
      columns: columnsOut(item),
      keeps: findingsOut(item),
    }),
    settle(item) {
      const words = item.filter;
      // A name can have "is" in it too, so the names of the columns come first.
      const names = item.columns
        .map((column) => column.name)
        .toSorted((one, two) => two.length - one.length);
      const lower = words.toLowerCase();
      const known = names.find(
        (own) =>
          isSameText(own, words) ||
          lower.startsWith(`${own.toLowerCase()}${isWords}`),
      );
      const at = known ? known.length : lower.indexOf(isWords);
      const own = {
        filter: (at === -1 ? words : words.slice(0, at)).trim(),
        keepOnly: at === -1 ? '' : words.slice(at + isWords.length).trim(),
      };
      for (const part of ['filter', 'keepOnly'])
        if (own[part].length > NAME)
          return {
            problem: `"Only where" is too long. The limit is ${NAME} characters for the column and ${NAME} for the value.`,
          };
      return settle({ ...item, ...own });
    },
  };
  return { csv, text };
}
