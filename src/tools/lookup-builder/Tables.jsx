import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { unfoldAround } from '../../lib/goToField.js';
import { isFilled } from '../../lib/sheet/work.js';
import { columnsOf, pastedEnd } from './formulas.js';
import {
  firstCellProblem,
  rowProblem,
  secondCellProblem,
  sheet,
  sheetProblem,
} from './logic.js';
import { named } from './found.js';
import styles from './LookupBuilder.module.css';
import { hasNoHeadings } from '../../lib/columnNames.js';

const NAMES = {
  first: 'The table that gets the formula',
  second: 'The table to look in',
};
const SAVED =
  'Your rows are never saved. They are gone when you close or refresh the page.';
const ROWS =
  "Did you copy all of it? Rows that a filter hides aren't copied. Will the list grow? Then choose a higher number.";
const { firstCell, sheet: sheetName, secondCell, lastRow } = sheet.fields;
const count = (number, one) =>
  `${Number(number).toLocaleString('en-US')} ${one}${Number(number) === 1 ? '' : 's'}`;
const rowsOf = (item, which) =>
  which === 'first' ? item.rows : item.secondRows;

function Table({ which, item, table, read, take, children }) {
  const { length } = columnsOf(item, which);
  const headingId = useId();
  const problemId = useId();
  const boxRef = useRef(null);
  const againRef = useRef(null);
  const askRef = useRef(null);
  const [isAgain, setIsAgain] = useState(false);
  const [hasTyped, setHasTyped] = useState(false);
  const [problem, setProblem] = useState(null);
  // A table whose first row looks like data. Headings are saved, so it asks first.
  const [asked, setAsked] = useState(null);
  const hasBox = length === 0 || isAgain;

  function keep(found) {
    setAsked(null);
    setProblem(null);
    setHasTyped(false);
    setIsAgain(false);
    take(which, found);
  }
  function handleText(text) {
    const found = read(which, text);
    if (typeof found === 'string') {
      setAsked(null);
      return setProblem(found);
    }
    if (!hasNoHeadings(found)) return keep(found);
    // The button that was pressed goes. After a paste, the focus stays in the box.
    const isPressed = document.activeElement !== boxRef.current;
    flushSync(() => {
      setProblem(null);
      setAsked(found);
    });
    if (isPressed) askRef.current.querySelector('button').focus();
  }
  function close() {
    flushSync(() => {
      setIsAgain(false);
      setHasTyped(false);
      setProblem(null);
      setAsked(null);
    });
    againRef.current.querySelector('button').focus();
  }
  const rows = rowsOf(item, which);
  const size = [rows && count(rows, 'row'), count(length, 'column')]
    .filter(Boolean)
    .join(' and ');
  const again = table ? 'Paste it again' : 'Paste the rows';
  return (
    <section className={styles.table} aria-labelledby={headingId}>
      <div className={styles.top}>
        <h3 id={headingId}>{NAMES[which]}</h3>
        {length > 0 && (
          <span ref={againRef}>
            <Button
              variant="small"
              data-field-id={`${item.id}-${which}-again`}
              aria-label={`${isAgain ? 'Cancel' : again}: ${NAMES[which]}`}
              onClick={(event) => {
                if (isAgain) return close();
                // The button for it at the result can press this one too.
                unfoldAround(event.currentTarget);
                flushSync(() => setIsAgain(true));
                boxRef.current.focus();
              }}
            >
              {isAgain ? 'Cancel' : again}
            </Button>
          </span>
        )}
      </div>
      {length > 0 && (
        <p className={styles.small}>
          {size}
          {!table &&
            (rows ? ', the last time you pasted them' : ', without its rows')}
          . Saved as headings:{' '}
          <span className={styles.names}>
            {named(columnsOf(item, which).map(({ name }) => name))}
          </span>
        </p>
      )}
      {hasBox && (
        <>
          <label className={styles.small} htmlFor={`${headingId}-box`}>
            Paste the rows here, with the headings
          </label>
          <textarea
            id={`${headingId}-box`}
            ref={boxRef}
            data-field-id={`${item.id}-${which}`}
            className={styles.paste}
            rows={4}
            spellCheck={false}
            // Without it, a browser writes what is typed here in its own files, to bring it
            // back after a restart.
            autoComplete="off"
            aria-describedby={problem ? problemId : undefined}
            aria-invalid={Boolean(problem) || undefined}
            onInput={(event) =>
              setHasTyped(isFilled(event.currentTarget.value))
            }
            onPaste={(event) => {
              const text = event.clipboardData.getData('text/plain');
              // The text never goes into the box: Chrome freezes on a long one.
              event.preventDefault();
              handleText(text);
            }}
            onKeyDown={(event) => {
              if (
                event.key === 'Escape' &&
                isAgain &&
                !event.currentTarget.value
              )
                close();
            }}
          />
          {problem && (
            <p id={problemId} role="alert" className={styles.problem}>
              {problem}
            </p>
          )}
          {asked && (
            <div className={styles.ask} ref={askRef}>
              <p role="alert" className={styles.problem}>
                The first row looks like data, not like headings. Headings are
                saved, and rows never are.
              </p>
              <div className={styles.press}>
                <Button variant="quiet" onClick={() => keep(asked)}>
                  Use it as headings
                </Button>
                <Button
                  variant="quiet"
                  onClick={() => {
                    flushSync(() => setAsked(null));
                    boxRef.current.focus();
                  }}
                >
                  Paste something else
                </Button>
              </div>
            </div>
          )}
          {hasTyped && !asked && (
            <div className={styles.press}>
              <Button
                variant="quiet"
                onClick={() => handleText(boxRef.current.value)}
              >
                Use these rows
              </Button>
            </div>
          )}
        </>
      )}
      {length > 0 && children}
    </section>
  );
}

// R7.
export default function Tables({ item, set, tables, read, take, startsOpen }) {
  const text = (part, label, { limit }, more) => (
    <TextField
      label={label}
      fieldId={`${item.id}-${part}`}
      limit={limit}
      value={item[part]}
      onChange={(value) => set(part, value)}
      {...more}
    />
  );
  const cell = 'First cell under the headings';
  const summary = `${count(item.rows || 0, 'row')}, and ${Number(item.secondRows || 0).toLocaleString('en-US')} to look in${isFilled(item.sheet) ? ` on ${item.sheet}` : ''}`;
  const about = (which) => ({ which, item, table: tables[which], read, take });
  return (
    <ResultBox
      heading="The two tables"
      startsOpen={startsOpen}
      summary={summary}
    >
      <div className={styles.tables} data-fields>
        <p className={styles.small}>{SAVED}</p>
        <Table {...about('first')}>
          <div className={styles.two}>
            {text('firstCell', cell, firstCell, {
              name: `${cell}, in the first table`,
              problem: firstCellProblem(item),
            })}
          </div>
        </Table>
        <Table {...about('second')}>
          <div className={styles.two}>
            {text('sheet', 'Name of its sheet', sheetName, {
              prompt: 'empty if it is the same sheet',
              problem: sheetProblem(item),
            })}
            {text('secondCell', cell, secondCell, {
              name: `${cell}, in the second table`,
              problem: secondCellProblem(item),
            })}
          </div>
          <div className={styles.two}>
            {text('lastRow', 'Last row of the list', lastRow, {
              prompt:
                item.secondRows === ''
                  ? 'such as: 91'
                  : `${pastedEnd(item)}, the last one you pasted`,
              problem: rowProblem(item),
            })}
            <p className={`${styles.small} ${styles.beside}`}>{ROWS}</p>
          </div>
        </Table>
      </div>
    </ResultBox>
  );
}
