import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { columnsOf, isBrought, startOf } from './formulas.js';
import { askedOf } from './logic.js';
import styles from './LookupBuilder.module.css';
import { resultCells, toShow } from './match.js';

const SHOWN = 50;
const EMPTY = {
  excel: 'An empty cell that is brought back shows as 0 in Excel.',
  sheets: 'An empty cell that is brought back stays empty in Google Sheets.',
};
const NOTHING =
  'An empty value is not looked up here. A sheet can still give something there: in Excel, XLOOKUP finds an empty cell, and MATCH and VLOOKUP find a 0.';
const ROUNDED =
  'A sheet can show 12.35 for 12.3456. Then it matches here, and not in your sheet.';

const matchWords = ({ state, times }, isBelow) => {
  if (state === 'nothing') return 'Nothing to look for';
  if (state === 'none') return isBelow ? 'Below the first step' : 'No match';
  return times > 1 ? `There ${times} times, the first one counts` : '';
};

// What to do first, or null once there is a result.
function waitsFor(item, { first, second }) {
  const has = (which) => columnsOf(item, which).length > 0;
  const see = 'and see here what each row gets.';
  if (!has('first') && !has('second')) return `Paste both tables, ${see}`;
  if (!has('second')) return `Paste the second table too, ${see}`;
  if (!has('first')) return `Paste the first table too, ${see}`;
  if (!first && !second)
    return `The rows are gone, because they are never saved.${columnsOf(item, 'second').some(isBrought) && isFilled(item.match) && isFilled(item.find) ? ' The formula is still here.' : ''} Paste the rows of both tables to see the result again.`;
  if (!first || !second)
    return `Paste the ${first ? 'second' : 'first'} table too, and see the result again.`;
  if (!isFilled(item.find) || !isFilled(item.match))
    return `Choose what to match, ${see}`;
  if (!columnsOf(item, 'second').some(isBrought))
    return `Choose what to bring back, ${see}`;
  const open = askedOf(item).find(({ answer }) => !answer);
  if (!open) return null;
  const name = open.table === 'first' ? item.find : item.match;
  return `${{ number: `Say if "${name}" is a number or text`, date: 'Say if these are real dates', order: 'Say what comes first, the day or the month' }[open.kind]}, ${see}`;
}

// R10.
export default function Result({
  item,
  result,
  tables,
  copy,
  isNarrow,
  onPaste,
}) {
  const [isAll, setIsAll] = useState(false);
  const [said, setSaid] = useState('');
  const boxRef = useRef(null);
  const waits = waitsFor(item, tables);
  if (waits || !result) {
    const isGone =
      item.columns.length > 0 && waits?.includes('see the result again');
    return (
      <ResultBox heading="The result">
        <p className={styles.quiet}>{waits}</p>
        {isGone && isNarrow && (
          <div className={styles.press}>
            <Button variant="quiet" onClick={onPaste}>
              Paste the rows
            </Button>
          </div>
        )}
      </ResultBox>
    );
  }
  const { rows, findings } = result;
  const hasBelow = findings.some(({ id }) => id === 'below');
  const all = toShow(rows).map((row) => ({
    ...row,
    words: matchWords(row, hasBelow),
  }));
  const hasWords = all.some(({ words }) => words);
  const shown = isAll ? all : all.slice(0, SHOWN);
  const columns = [
    item.find,
    'Row',
    ...(hasWords ? ['Match'] : []),
    ...columnsOf(item, 'second')
      .filter(isBrought)
      .map(({ name }) => name),
  ];
  const before = hasWords ? 3 : 2;
  const { row: firstRow } = startOf(item.firstCell);
  const table = shown.map(({ nr, value, words, state, back }) => {
    const cells = back.map((text) =>
      state === 'found' && !isFilled(text) ? 'empty' : text,
    );
    return {
      id: nr,
      cells: [
        value,
        String(firstRow + nr - 1),
        ...(hasWords ? [words] : []),
        ...cells,
      ],
      quietAt: back.flatMap((text, index) =>
        state !== 'found' || !isFilled(text) ? [index + before] : [],
      ),
    };
  });
  const isFound = ({ state }) => state === 'found';
  const notes = [
    all.findIndex(({ words }) => !words) > 0 && 'Those to look at are on top.',
    rows.some(
      (row) => isFound(row) && row.back.some((one) => !isFilled(one)),
    ) && EMPTY[item.program],
    rows.some(({ state }) => state === 'nothing') && NOTHING,
    item.mode === 'exact' &&
      rows.some(({ value }) => /^-?[\d,]*\.\d+$/.test(value.trim())) &&
      ROUNDED,
    '"Copy the results" gives them in the order of your first table, to paste beside it.',
  ].filter(Boolean);
  return (
    <ResultBox
      heading="The result"
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(resultCells(rows), 'result')}
        >
          Copy the results
        </Button>
      }
      note={notes.length > 0 ? notes.join(' ') : undefined}
    >
      <div ref={boxRef}>
        <ResultTable name="The result" columns={columns} rows={table} isLong />
      </div>
      {!isAll && all.length > SHOWN && (
        <div className={styles.press}>
          <Button
            variant="quiet"
            onClick={() => {
              flushSync(() => {
                setIsAll(true);
                setSaid(
                  `All ${all.length.toLocaleString('en-US')} rows are shown.`,
                );
              });
              boxRef.current.querySelector('[tabindex]').focus();
            }}
          >
            Show all {all.length.toLocaleString('en-US')} rows
          </Button>
        </div>
      )}
      <p aria-live="polite" className={styles.unseen}>
        {said}
      </p>
    </ResultBox>
  );
}
