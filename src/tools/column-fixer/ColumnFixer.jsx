import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRest } from '../../lib/useRest.js';
import Clean from './Clean.jsx';
import Column from './Column.jsx';
import styles from './ColumnFixer.module.css';
import Formula from './Formula.jsx';
import Found from './Found.jsx';
import Left from './Left.jsx';
import {
  cleaned,
  needsValues,
  nextStep,
  openQuestion,
  wasPasted,
  yearAsked,
  withAnswer,
  withKind,
  withPaste,
} from './logic.js';
import { keepValues, useValues } from './pasted.js';
import { count, eitherWay, howRead, many, questionFor } from './words.js';

// From here on, there is room for two sides. The same width as in the CSS.
const TWO_SIDES = 900;
const REST = 400;

// R7 to R12. How the column was read is at the left, and what it gives at the right.
export default function ColumnFixer({ item, change, changeAll, copy }) {
  const frameRef = useRef(null);
  const [said, setSaid] = useState('');
  const values = useValues(item);
  // In one column, one with nothing missing opens with its result in view.
  const [startsFolded, setStartsFolded] = useState(false);
  const [asksPaste, setAsksPaste] = useState(0);
  const wasReady = useRef(nextStep(item) === null);
  useLayoutEffect(() => {
    if (wasReady.current && frameRef.current.clientWidth < TWO_SIDES)
      setStartsFolded(true);
  }, []);

  const { kind, order, orderFrom, mark, markFrom, years, serial, forms } = item;
  const found = useMemo(
    () =>
      cleaned(
        { kind, order, orderFrom, mark, markFrom, years, serial },
        values,
      ),
    [values, kind, order, orderFrom, mark, markFrom, years, serial],
  );
  const open = openQuestion({ forms });
  const yearCount = yearAsked({ forms });
  const question = useMemo(() => {
    if (!open) return null;
    const one = questionFor(open, found?.rows, yearCount);
    if (!found) return { ...one, waits: null };
    const own = { kind, order, orderFrom, mark, markFrom, years, serial };
    const withAnswers = (answers) =>
      cleaned(
        {
          ...own,
          ...answers,
          orderFrom: answers.order ? 'answer' : orderFrom,
          markFrom: answers.mark ? 'answer' : markFrom,
        },
        values,
      ).rows;
    return { ...one, waits: eitherWay(found.rows, one, withAnswers, kind) };
  }, [
    open,
    yearCount,
    found,
    values,
    kind,
    order,
    orderFrom,
    mark,
    markFrom,
    years,
    serial,
  ]);

  const isPasted = wasPasted(item);
  const cell = useRest(item.cell, REST);

  const fieldOf = (part) =>
    frameRef.current.querySelector(
      `[data-field-id="${CSS.escape(`${item.id}-${part}`)}"]`,
    );
  const set = (part, value) => change((own) => ({ ...own, [part]: value }));
  const result = (next) =>
    `${count(Number(next.clean))} clean, ${count(Number(next.left))} left.`;
  // Shows the change and says it, and gives the item as it is then.
  function apply(make, words) {
    const next = make(item);
    flushSync(() => {
      change(make);
      setSaid(words(next));
    });
    return next;
  }
  function applyWithUndo(make) {
    changeAll(make, 'What the values gave is gone.');
  }
  function takeValues(all) {
    const paste = keepValues(all);
    const make = (own) => ({ ...withPaste(own, all), paste });
    const next = make(item);
    const how = next.kind
      ? howRead(next, cleaned(next, all), 0, Boolean(openQuestion(next)))
      : null;
    const read = `${many(Number(next.total), 'value')} read.`;
    flushSync(() => {
      if (isPasted) changeAll(make, read);
      else change(make);
      setSaid(
        [
          !isPasted && read,
          how?.value
            ? `${how.value} on line ${count(how.line)} ${how.words}`
            : how?.words,
        ]
          .filter(Boolean)
          .join(' '),
      );
    });
    const field = !next.kind ? 'kind' : openQuestion(next) ? 'ask' : 'again';
    fieldOf(field).focus();
  }
  function answer(id, value) {
    const next = apply(
      (own) => withAnswer(own, id, value, values),
      (one) => {
        const other = openQuestion(one);
        if (other) return '';
        return needsValues(one)
          ? 'Paste the column again to count with this answer.'
          : result(one);
      },
    );
    fieldOf(openQuestion(next) ? 'ask' : id)?.focus();
  }

  // The fold with the box can be closed.
  function goPaste() {
    // What is typed there already stays.
    if (!fieldOf('values')?.getClientRects().length)
      flushSync(() => setAsksPaste((times) => times + 1));
    const box = fieldOf('values');
    if (box) return box.focus();
    fieldOf('again').click();
  }

  const parts = { item, values, found, question, isPasted, set };
  return (
    <div className={styles.frame} ref={frameRef}>
      <div className={styles.sides}>
        <div className={styles.side} key={`${startsFolded}`}>
          <Column
            {...parts}
            key={asksPaste}
            startsOpen={!startsFolded || asksPaste > 0}
            take={takeValues}
            answer={answer}
            chooseAgain={(id, value) =>
              apply(
                (own) => withAnswer(own, id, value, values),
                (next) => (needsValues(next) ? '' : result(next)),
              )
            }
            chooseKind={(value) =>
              // Without the values, what they gave can't be worked out again.
              (values || !isPasted ? apply : applyWithUndo)(
                (own) => withKind(own, value, values),
                (next) =>
                  openQuestion(next) || needsValues(next) ? '' : result(next),
              )
            }
          />
          {isPasted && kind && <Found {...parts} copy={copy} />}
        </div>
        <div className={styles.side}>
          {isPasted && kind && <Left {...parts} />}
          <Clean {...parts} copy={copy} say={setSaid} goPaste={goPaste} />
          {isPasted && kind && (
            <Formula {...parts} rested={{ ...item, cell }} copy={copy} />
          )}
        </div>
      </div>
      <p aria-live="polite" className={styles.unseen}>
        {said}
      </p>
    </div>
  );
}
