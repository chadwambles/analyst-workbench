import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { isFilled } from '../../lib/sheet/work.js';
import { useRest } from '../../lib/useRest.js';
import { columnsOf, isBrought } from './formulas.js';
import Formulas from './Formulas.jsx';
import Found from './Found.jsx';
import { askedOf, withChoice, withFound, withTable } from './logic.js';
import styles from './LookupBuilder.module.css';
import { workOut } from './match.js';
import Matching from './Matching.jsx';
import { keepRows, PASTE, useTables } from './pasted.js';
import Result from './Result.jsx';
import Tables from './Tables.jsx';
import { readTable } from './tables.js';

const REST = 400;
// From here on, there is room for two sides. The same width as in the CSS.
const TWO_SIDES = 900;
const isChosen = (item) =>
  isFilled(item.find) &&
  isFilled(item.match) &&
  item.columns.some(isBrought) &&
  askedOf(item).every(({ answer }) => answer);

const rowsRead = (count) =>
  `${count.toLocaleString('en-US')} ${count === 1 ? 'row' : 'rows'}`;

// What a visitor gives at the left, and what they get at the right.
export default function LookupBuilder({ item, change, changeAll, copy }) {
  const frameRef = useRef(null);
  const [said, setSaid] = useState('');
  const { first, second } = useTables(item);
  // In one column, a lookup that has everything opens with its result in view.
  const [startsFolded, setStartsFolded] = useState(false);
  const wasChosen = useRef(isChosen(item));
  useLayoutEffect(() => {
    if (wasChosen.current && frameRef.current.clientWidth < TWO_SIDES)
      setStartsFolded(true);
  }, []);

  // The result follows when the typing rests.
  const firstCell = useRest(item.firstCell, REST);
  const secondCell = useRest(item.secondCell, REST);
  const sheet = useRest(item.sheet, REST);
  const lastRow = useRest(item.lastRow, REST);
  const none = useRest(item.none, REST);
  const rested = { ...item, firstCell, secondCell, sheet, lastRow, none };
  const { columns, find, match, mode, program, semicolon } = item;
  const { findKind, findOrder, matchKind, matchOrder, secondRows } = item;
  const result = useMemo(() => {
    if (!first || !second) return null;
    const about = { columns, find, match, mode, program, none, semicolon };
    const list = { secondCell, secondRows, lastRow };
    return workOut(
      { ...about, ...list, findKind, findOrder, matchKind, matchOrder },
      { first, second },
    );
  }, [
    first,
    second,
    columns,
    find,
    match,
    mode,
    program,
    none,
    semicolon,
    findKind,
    findOrder,
    matchKind,
    matchOrder,
    secondCell,
    secondRows,
    lastRow,
  ]);

  const fieldOf = (part) =>
    frameRef.current.querySelector(
      `[data-field-id="${CSS.escape(`${item.id}-${part}`)}"]`,
    );
  function set(part, value) {
    const isFound = ['secondCell', 'lastRow', 'semicolon'].includes(part);
    change((own) => {
      const next = { ...own, [part]: value };
      return isFound ? withFound(next, { first, second }) : next;
    });
  }
  const choose = (parts) =>
    change((own) => withChoice(own, parts, { first, second }));

  // A string is what is wrong with the text, and { ask } is a table to ask about first.
  function read(which, text) {
    const other = which === 'first' ? second : first;
    const table = readTable(text, which, other);
    return table.problem ?? table;
  }
  function take(which, table) {
    const isAgain = columnsOf(item, which).length > 0;
    const id = keepRows(table);
    const tables = { first, second, [which]: table };
    const next = (own) =>
      withFound(
        { ...withTable(own, which, table), [PASTE[which]]: id },
        tables,
      );
    const words = rowsRead(table.rows.length);
    flushSync(() => {
      if (isAgain) changeAll(next, `${words} read.`);
      else {
        change(next);
        setSaid(
          `${words} and ${table.columns.length} ${table.columns.length === 1 ? 'column' : 'columns'} read.`,
        );
      }
    });
    const rest = [which === 'first' ? 'second' : 'first', 'find', 'match'];
    const field = rest.map(fieldOf).find((one) => one && !one.value);
    (field ?? fieldOf(`${which}-again`)).focus();
  }
  function handleSuggested({ first: one, second: two }) {
    flushSync(() => {
      choose({
        find: one,
        findKind: '',
        findOrder: '',
        match: two,
        matchKind: '',
        matchOrder: '',
      });
      setSaid(`${one} is chosen in both tables.`);
    });
    const next = ['findKind', 'matchKind', 'bring'].map(fieldOf).find(Boolean);
    next?.focus();
  }

  const hasBoth = ['first', 'second'].every(
    (which) => columnsOf(item, which).length > 0,
  );
  const parts = { item, set, choose, startsOpen: !startsFolded };
  return (
    <div className={styles.frame} ref={frameRef}>
      <div className={styles.sides}>
        <div className={styles.side} key={`${startsFolded}`}>
          <Tables
            {...parts}
            tables={{ first, second }}
            read={read}
            take={take}
          />
          {hasBoth && (
            <Matching
              {...parts}
              result={result}
              onSuggested={handleSuggested}
            />
          )}
        </div>
        <div className={styles.side}>
          <Found item={item} result={result} set={set} copy={copy} />
          <Result
            item={rested}
            result={result}
            tables={{ first, second }}
            copy={copy}
            isNarrow={startsFolded}
            onPaste={() => {
              const which = first ? 'second' : 'first';
              fieldOf(`${which}-again`).click();
            }}
          />
          <Formulas item={rested} result={result} set={set} copy={copy} />
        </div>
      </div>
      <p aria-live="polite" className={styles.unseen}>
        {said}
      </p>
    </div>
  );
}
