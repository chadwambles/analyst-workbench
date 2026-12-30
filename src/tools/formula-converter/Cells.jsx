import { useEffect, useRef, useState } from 'react';
import ChecksTable from '../../components/ChecksTable.jsx';
import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { tablesIn } from './cells.js';
import styles from './FormulaConverter.module.css';
import { counts, KINDS, sheet, withRow, withTable } from './logic.js';

const { parts } = sheet.tables.refs;
const isValue = ({ kind }) => kind === 'value';
const isDone = (row) =>
  row.kind !== '' && isFilled(isValue(row) ? row.value : row.column);

// A range is code, and the words around it are not.
function Ref({ row }) {
  const [, words = '', range = ''] =
    row.ref.match(/^((?:The \w+ column|Column \d+) of )?([\s\S]*)$/) ?? [];
  return (
    <span className={styles.ref}>
      {words && <span>{words}</span>}
      {range}
    </span>
  );
}

const FIXED = {
  heading: 'Cell',
  name: ({ ref }) => ref,
  Show: Ref,
  isDone,
  details(row) {
    const { kind, column, value, empties } = row;
    if (isValue(row)) return [value, KINDS.value].filter(isFilled).join(', ');
    const empty = { yes: 'can be empty', no: 'never empty' }[empties] ?? '';
    return (
      [column, KINDS[kind] ?? '', empty].filter(isFilled).join(', ') || 'Column'
    );
  },
};
const COLUMNS = [
  {
    part: 'column',
    label: 'Column',
    prompt: 'such as amount',
    limit: parts.column.limit,
    instead: {
      when: isValue,
      column: {
        part: 'value',
        label: 'Value',
        prompt: 'such as 100',
        limit: parts.value.limit,
      },
    },
  },
  {
    part: 'kind',
    label: 'Kind',
    size: 'kind',
    options: ({ kind }) => [
      ['', 'Choose', kind !== ''],
      ...Object.entries(KINDS).map(([one, words]) => [
        one,
        one === 'number' ? 'Number, with decimals' : words,
      ]),
    ],
    isShort: true,
  },
  {
    part: 'empties',
    label: 'Can it be empty?',
    size: 'short',
    isQuiet: true,
    options: [
      ['', 'Not sure'],
      ['yes', 'Yes'],
      ['no', 'No'],
    ],
    applies: (row) => !isValue(row) && isFilled(row.column),
  },
];

const TWO_SIDES =
  '(min-width: 1232px), (min-width: 952px) and (max-width: 1099.98px)';

// R8: which column each cell stands for. onCell gets the id of the one that somebody is
// typing about, or null.
export default function Cells({ item, change, onCell }) {
  const { main, others } = tablesIn(item);
  const [firstOpen] = useState(() => item.refs.find((row) => !isDone(row))?.id);
  const isNamed = item.refs.every(isDone);
  // With everything filled in, one column has more use for the room. These are the widths
  // at which there are two: with the sidebar, and without it.
  const [startsOpen] = useState(
    () => !isNamed || window.matchMedia(TWO_SIDES).matches,
  );
  const boxRef = useRef(null);
  // The cell stays marked while the focus goes from one field of its row to the next.
  useEffect(() => {
    const box = boxRef.current;
    const follow = ({ target }) =>
      onCell(target.closest('[data-row]')?.dataset.row ?? null);
    const stop = ({ relatedTarget }) => {
      if (!box.contains(relatedTarget)) onCell(null);
    };
    box.addEventListener('focusin', follow);
    box.addEventListener('focusout', stop);
    return () => {
      box.removeEventListener('focusin', follow);
      box.removeEventListener('focusout', stop);
    };
  }, [onCell]);

  const rows = (list, name, hidesHead) => (
    <ChecksTable
      name={name}
      item="cell"
      checks={list}
      columns={COLUMNS}
      fixed={FIXED}
      hidesHead={hidesHead}
      startsOpenId={firstOpen}
      onChange={(id, part, value) =>
        change((one) => withRow(one, id, part, value))
      }
    />
  );
  const hasUnsure = item.refs.some(
    (row) => !isValue(row) && isFilled(row.column) && row.empties === '',
  );
  const ownTable =
    item.table || (main.find(({ table }) => isFilled(table))?.table ?? '');
  const [named] = counts(item);
  return (
    <ResultBox
      heading="What each cell is"
      startsOpen={startsOpen}
      summary={`${named.count} ${named.words}`}
    >
      <div ref={boxRef} className={styles.cells}>
        <div className={styles.table}>
          <TextField
            label="Table"
            fieldId={`${item.id}-table`}
            value={ownTable}
            prompt="such as sales"
            limit={sheet.fields.table.limit}
            onChange={(table) => change((one) => withTable(one, table))}
          />
        </div>
        {main.length > 0 && rows(main, 'What each cell is', false)}
        {others.map(({ id, isLookup, rows: own }, index) => (
          <div key={id} className={styles.group}>
            <div className={styles.table}>
              <TextField
                label={isLookup ? 'The table it looks in' : 'The other table'}
                name={
                  others.length > 1
                    ? `${isLookup ? 'The table it looks in' : 'The other table'}, for ${own[0].ref}`
                    : undefined
                }
                fieldId={`${own[0].id}-table`}
                value={own.find(({ table }) => table !== '')?.table ?? ''}
                prompt="such as products"
                limit={parts.table.limit}
                onChange={(table) =>
                  change((one) => withTable(one, table, own))
                }
              />
            </div>
            {rows(
              own,
              `What each cell of ${own[0].table.trim() || `table ${index + 2}`} is`,
              main.length > 0,
            )}
          </div>
        ))}
        {hasUnsure && (
          <p className={styles.hint}>&quot;Not sure&quot; counts as yes.</p>
        )}
      </div>
    </ResultBox>
  );
}
