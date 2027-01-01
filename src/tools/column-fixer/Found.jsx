import { memo, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { copyFound } from '../../components/copyFound.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import Sign from '../../components/Sign.jsx';
import { REASONS } from './clean.js';
import styles from './ColumnFixer.module.css';
import { formOf } from './formula.js';
import { foundCopy } from './foundText.js';
import {
  bothMarks,
  bothOrders,
  count,
  cut,
  findsFor,
  howRead,
  inOrder,
} from './words.js';

const START = 50;
// So many at a time, or the page stops for more than half a second.
const STEP = 5000;
const LONG = 8;
const COLUMNS = ['Line', 'Value', 'Becomes'];

// It can have thousands of rows, so it isn't drawn again for each letter of a reason.
const Rows = memo(function Rows({ found, question }) {
  const boxRef = useRef(null);
  const [most, setMost] = useState(START);
  // The rows that show stay where they are, and the others come under them.
  const all = useMemo(() => {
    const { first, rest } = inOrder(found.rows, formOf);
    const top = [...first, ...rest].slice(0, START);
    const shown = new Set(top.map(({ line }) => line));
    const others = [...first, ...rest].filter(({ line }) => !shown.has(line));
    return [...top, ...others.toSorted((one, two) => one.line - two.line)];
  }, [found]);
  const next = most < STEP ? STEP : most + STEP;
  const rows = all.slice(0, most).map(({ line, value, becomes, reason }) => ({
    id: String(line),
    cells: [
      count(line),
      cut(value),
      becomes || question?.waits?.get(line) || REASONS[reason],
    ],
    quietAt: becomes ? null : 2,
  }));
  return (
    <>
      <div className={styles.values} ref={boxRef}>
        <ResultTable
          name="What each value becomes"
          columns={COLUMNS}
          rows={rows}
          isLong={rows.length >= LONG}
          isTight
          narrowAt={0}
          textAt={[1, 2]}
        />
      </div>
      {all.length > most && (
        <div className={styles.more}>
          <Button
            variant="small"
            onClick={() => {
              flushSync(() => setMost(next));
              boxRef.current.querySelector('[role=group]').focus();
            }}
          >
            {next < all.length
              ? `Show ${count(next)} of the ${count(all.length)} values`
              : `Show all ${count(all.length)} values`}
          </Button>
        </div>
      )}
    </>
  );
});

// R10. How the column was read, and what each value becomes.
export default function Found({ item, found, question, copy }) {
  const unclear = item.reasons.find(({ reason }) => reason === REASONS.unclear);
  const waits = !question
    ? 0
    : (question.waits?.size ?? Number(unclear?.count ?? 0));
  const { value, line, words } = howRead(item, found, waits, Boolean(question));
  const both = found?.isMixed
    ? bothOrders(found.rows)
    : found?.isMixedMark
      ? bothMarks(found.rows)
      : '';
  const finds = found ? findsFor(found) : [];
  return (
    <ResultBox
      heading="What was found"
      place="found"
      {...copyFound({ id: item.id, found: foundCopy(item, found), copy })}
    >
      <p className={styles.read}>
        {value && (
          <>
            <strong>{cut(value.trim())}</strong> on line {count(line)}{' '}
          </>
        )}
        {words}
      </p>
      {both && <p className={styles.small}>{both}</p>}
      {finds.length > 0 && (
        <ul className={styles.found}>
          {finds.map(({ id, words: about, isQuiet }) => (
            <li key={id} className={isQuiet ? styles.calm : ''}>
              <Sign name="found" />
              <span>{about}</span>
            </li>
          ))}
        </ul>
      )}
      {found && found.counts.values > 0 && (
        <Rows key={item.paste} found={found} question={question} />
      )}
    </ResultBox>
  );
}
