import { useState } from 'react';
import ChecksTable from '../../components/ChecksTable.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { changeRow, isFilled } from '../../lib/sheet/work.js';
import styles from './ConditionalFormula.module.css';
import { columnsIn, FIRST_COLUMN, sheet, withoutColumn } from './logic.js';
import { cellProblem, columnGap, isTotal } from './parts.js';

const { limit, parts } = sheet.tables.columns;
const FULL = `This is full. The limit is ${limit} columns.`;
const KINDS = { number: 'a number', date: 'a date', text: 'a text' };

const looks = (isSum) => [
  {
    part: 'name',
    label: 'Column',
    prompt: 'such as: Total',
    limit: parts.name.limit,
  },
  {
    part: 'kind',
    label: 'Kind',
    size: 'short',
    start: 'number',
    options: parts.kind.choices,
  },
  {
    part: 'cell',
    label: isSum ? 'Its cells' : 'First cell',
    prompt: isSum ? 'such as B2:B500' : 'such as B2',
    limit: parts.cell.limit,
    narrow: true,
    exact: true,
  },
];

// R8: the name, the kind and the place of each column.
export default function Columns({ item, change, changeAll, rows }) {
  const columns = columnsIn(item);
  // Only when the rule set opens. Nothing folds while somebody works. Undo from another
  // rule set opens this one, with the column that came back.
  const [startsOpen] = useState(
    () =>
      columnGap(item) !== null || columns.some(({ id }) => id === rows.newId),
  );
  // An empty first column has its fields in view, also on a phone.
  const [openId] = useState(() =>
    columns.length === 1 && !isFilled(columns[0].cell) ? columns[0].id : null,
  );
  const summary = item.columns
    .map(
      ({ name, kind, cell }) =>
        `${name.trim()}, ${KINDS[kind]} in ${cell.trim() || 'no cell yet'}`,
    )
    .join('. ');
  const withFirst = (own) =>
    own.columns.length > 0 ? own : { ...own, columns: [FIRST_COLUMN] };
  return (
    <ResultBox heading="The columns" startsOpen={startsOpen} summary={summary}>
      <div className={styles.columns}>
        <ChecksTable
          name="The columns"
          item="column"
          checks={columns}
          columns={looks(isTotal(item))}
          newId={rows.newId}
          startsOpenId={openId}
          full={columns.length >= limit && FULL}
          question={({ cell }) => {
            const ask = isFilled(cell) && cellProblem(item, cell);
            return ask ? [{ part: 'cell', ask, isWrong: true }] : [];
          }}
          onAdd={() => {
            if (item.columns.length === 0) change(withFirst);
            rows.add('columns');
          }}
          onChange={(id, part, value) =>
            change((own) =>
              changeRow(sheet, withFirst(own), 'columns', id, part, value),
            )
          }
          onDelete={
            columns.length > 1
              ? (id) => changeAll((own) => withoutColumn(own, id), 'Deleted.')
              : undefined
          }
        />
      </div>
    </ResultBox>
  );
}
