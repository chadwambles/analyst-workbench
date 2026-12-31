import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { goToPlace } from '../../lib/goToField.js';
import { findingsFor } from './found.js';
import { foundCopy } from './foundText.js';
import Found from './Found.jsx';
import { focusField } from './focus.js';
import {
  asSaid,
  foundIn,
  isOrderOpen,
  isPeriodOpen,
  hasKept,
  lostIn,
  withDecimals,
  withoutRows,
  withRows,
} from './logic.js';
import { keepRows, useRows } from './opened.js';
import { pivotOf } from './pivot.js';
import styles from './PivotPlanner.module.css';
import { apart, missingIn } from './question.js';
import Question from './Question.jsx';
import Result from './Result.jsx';
import Rows from './Rows.jsx';
import Steps from './Steps.jsx';
import { inWords } from './steps.js';
import { sizeOf } from './words.js';

// From here on, there is room for two sides. The same width as in the CSS.
const TWO_SIDES = 900;
const DOUBLE_CLICK = 500;
const isAskedIn = (item) => isOrderOpen(item) || isPeriodOpen(item);

// The rows and the question at the left, and what they give at the right.
export default function PivotPlanner({ item, change, changeAll, copy }) {
  const frameRef = useRef(null);
  const [said, setSaid] = useState('');
  const { table = null, name = '' } = useRows(item);
  // The columns that the rows from before had and these don't, for their opening.
  const [lost, setLost] = useState({ opened: '', places: [], value: '' });
  // In one column, one with nothing missing opens with its result in view.
  const [startsFolded, setStartsFolded] = useState(false);
  const wasDone = useRef(missingIn(item) === null && !isAskedIn(item));
  useLayoutEffect(() => {
    if (wasDone.current && frameRef.current.clientWidth < TWO_SIDES)
      setStartsFolded(true);
  }, []);

  const { kind, measure, value, by, across, date, step } = item;
  const { filter, keepOnly, order, largest, program, columns } = item;
  const { result, findings } = useMemo(() => {
    if (!table) return { result: null, findings: null };
    const about = { kind, measure, value, by, across, date, step };
    const own = { ...about, filter, keepOnly, order, largest, program };
    const named = asSaid(table, { columns });
    const found = pivotOf(named, own);
    return {
      result: found,
      findings: findingsFor(named, { ...own, columns }, found),
    };
  }, [
    table,
    columns,
    kind,
    measure,
    value,
    by,
    across,
    date,
    step,
    filter,
    keepOnly,
    order,
    largest,
    program,
  ]);

  const settle = (next) => (table ? withRows(next, table) : withoutRows(next));
  const set = (parts) => change((own) => settle(apart(own, parts)));

  // After rows were read: what is asked for next, or the button that opens other ones.
  const itemRef = useRef(item);
  const changeAllRef = useRef(changeAll);
  useLayoutEffect(() => {
    itemRef.current = item;
    changeAllRef.current = changeAll;
  });
  function goToNext(goToButton) {
    const own = itemRef.current;
    const missing = missingIn(own);
    if (missing === 'kind' || (!missing && isAskedIn(own)))
      focusField(own.id, 'ask');
    else if (missing) focusField(own.id, missing);
    else goToButton();
  }
  function take(read, file) {
    // What was chosen while a large file was read counts too.
    const item = itemRef.current;
    const opened = keepRows(read, file);
    const lostValue =
      !lostIn(item, read).includes(item.filter) && !hasKept(item, read);
    const gone = [...lostIn(item, read), ...(lostValue ? [item.keepOnly] : [])];
    const make = (own) =>
      withRows(
        { ...own, opened, ...(lostValue ? { keepOnly: '' } : {}) },
        read,
      );
    const words = `${sizeOf(make(item))} read.`;
    setLost({
      opened,
      places: ['value', 'by', 'across', 'date', 'filter'].flatMap((place) =>
        lostIn(item, read).includes(item[place])
          ? [{ place, name: item[place] }]
          : [],
      ),
      value: lostValue ? `${item.keepOnly.trim()} in ${item.filter}` : '',
    });
    if (gone.length > 0) changeAllRef.current(make, words);
    else change(make);
    setSaid(gone.length > 0 ? '' : words);
    return gone.length > 0;
  }
  // Until their fields have another column.
  const lostNames =
    lost.opened === item.opened
      ? [
          ...new Set([
            ...lost.places
              .filter(({ place }) => item[place] === '')
              .map((one) => one.name),
            ...(lost.value && item.filter && !item.keepOnly
              ? [lost.value]
              : []),
          ]),
        ]
      : [];

  // When something was pressed that makes the parts under it move up.
  const answeredAt = useRef(0);
  function choose(own) {
    answeredAt.current = performance.now();
    flushSync(() => set({ kind: own }));
    focusField(item.id, missingIn(apart(item, { kind: own })) ?? 'kind');
  }
  // What was under the question moves up. The second half of a double click would be on a
  // dropdown.
  function skipSecond(event) {
    if (event.detail < 2 || event.timeStamp - answeredAt.current > DOUBLE_CLICK)
      return;
    event.preventDefault();
    event.stopPropagation();
  }
  function answer(own) {
    answeredAt.current = performance.now();
    flushSync(() => {
      set({ order: own });
      setSaid(`The ${own === 'mdy' ? 'month' : 'day'} comes first.`);
    });
    focusField(
      item.id,
      isPeriodOpen({ ...item, order: own }) ? 'ask' : 'order',
    );
  }
  const setDecimals = (own) => change((now) => withDecimals(now, own, table));
  function answerPeriod(own) {
    answeredAt.current = performance.now();
    flushSync(() => {
      setDecimals(own);
      setSaid(
        `The period is for ${own === 'comma' ? 'thousands' : 'decimals'}.`,
      );
    });
    focusField(item.id, 'decimals');
  }
  const setUse = (id, use) =>
    change((own) =>
      settle({
        ...own,
        columns: own.columns.map((column) =>
          column.id === id ? { ...column, use } : column,
        ),
      }),
    );
  const setWhy = (id, why) =>
    change((own) => ({
      ...own,
      keeps: own.keeps.map((keep) =>
        keep.id === id ? { ...keep, why } : keep,
      ),
    }));
  function countDifferent({ column }) {
    answeredAt.current = performance.now();
    const parts = { kind: 'different', value: column };
    const next = apart(item, parts);
    const missing = missingIn(next);
    flushSync(() => {
      set(parts);
      setSaid(missing ? '' : inWords(next));
    });
    if (missing) focusField(item.id, missing);
    else goToPlace(frameRef.current, 'found');
  }

  const isDone = columns.length > 0 && missingIn(item) === null;
  const isAsked = isAskedIn(item);
  const canSort = !foundIn(item).some(
    ({ finding, why }) =>
      ['ids', 'average'].includes(finding) && why.trim() === '',
  );
  const about = { item, table, set };
  return (
    <div
      className={styles.frame}
      ref={frameRef}
      onMouseDownCapture={skipSecond}
      onClickCapture={skipSecond}
    >
      <div className={styles.sides}>
        <div className={styles.side} key={`${startsFolded}`}>
          <Rows
            item={item}
            table={table}
            name={name}
            lost={lostNames}
            take={take}
            setUse={setUse}
            startsOpen={!startsFolded}
            onRead={goToNext}
          />
          <Question
            {...about}
            choose={choose}
            answer={answer}
            answerPeriod={answerPeriod}
            setDecimals={setDecimals}
            startsOpen={!startsFolded}
          />
        </div>
        <div className={styles.side}>
          {isDone && !isAsked && (
            <Found
              item={item}
              findings={findings}
              copied={foundCopy(item, table, findings)}
              copy={copy}
              setWhy={setWhy}
              countDifferent={countDifferent}
            />
          )}
          <Result {...about} result={result} canSort={canSort} copy={copy} />
          {isDone && <Steps {...about} result={result} copy={copy} />}
        </div>
      </div>
      <p aria-live="polite" className={styles.unseen}>
        {said}
      </p>
    </div>
  );
}
