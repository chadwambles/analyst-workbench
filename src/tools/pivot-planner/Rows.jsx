import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import Folded from '../../components/Folded.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import OpenCsv from '../../components/OpenCsv.jsx';
import { hasNoHeadings } from '../../lib/columnNames.js';
import { isFilled } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { readInSteps } from './opened.js';
import styles from './PivotPlanner.module.css';
import { rowsBy, sideBySide } from './question.js';
import { count, listed, otherColumns, sizeOf, usesIn } from './words.js';

const SAVED =
  'Your rows are never saved. They are gone when you close or refresh the page. The names of your columns are saved.';
const LIMITS = 'Up to 10 MB, 100,000 rows and 100 columns.';
const SHOWN = 8;

// The columns of numbers, with what each one is. The order is set when it opens, so nothing
// moves after a choice.
function Columns({ item, setUse }) {
  const [order] = useState(() => {
    const used = [item.value, rowsBy(item), sideBySide(item), item.filter];
    const place = ({ name }) => (used.includes(name) ? 0 : 1);
    return item.columns
      .toSorted((one, two) => place(one) - place(two))
      .map(({ id }) => id);
  });
  const [hasAll, setHasAll] = useState(false);
  // What waits at first. One that the visitor changed never does.
  const [changed, setChanged] = useState([]);
  const numbers = item.columns
    .filter(({ use }) => use)
    .toSorted((one, two) => order.indexOf(one.id) - order.indexOf(two.id));
  if (numbers.length === 0) return null;
  const shown = numbers.filter(
    ({ id }, index) => hasAll || index < SHOWN || changed.includes(id),
  );
  const waiting = numbers.length - shown.length;
  const firstWaiting = numbers.find((column) => !shown.includes(column));
  const others = otherColumns(item.columns);
  return (
    <Folded heading="What is this column?" summary={usesIn(item.columns)}>
      <div className={styles.table} data-fields>
        <div className={styles.two}>
          {shown.map(({ id, name, use }) => (
            <ChoiceField
              key={id}
              label={name}
              fieldId={`${id}-use`}
              empty={null}
              choices={sheet.tables.columns.parts.use.choices}
              value={use}
              onChange={(value) => {
                setChanged([...changed, id]);
                setUse(id, value);
              }}
            />
          ))}
        </div>
        {waiting > 0 && (
          <div className={styles.press}>
            <Button
              variant="small"
              onClick={() => {
                flushSync(() => setHasAll(true));
                document
                  .querySelector(
                    `[data-field-id="${CSS.escape(`${firstWaiting.id}-use`)}"]`,
                  )
                  .focus();
              }}
            >
              {waiting === 1
                ? 'Show the other column'
                : `Show the other ${count(waiting)} columns`}
            </Button>
          </div>
        )}
        {others && <p className={styles.small}>{others}</p>}
      </div>
    </Folded>
  );
}

// R7. take(table, name) puts the rows in the pivot, and says whether a field was emptied.
// lost: the names of the columns that the
// question had and that aren't in them.
export default function Rows(props) {
  const { item, table, name, lost, take, setUse, startsOpen, onRead } = props;
  const boxRef = useRef(null);
  const askRef = useRef(null);
  const fileRef = useRef(null);
  const placeRef = useRef(null);
  const [isPasting, setIsPasting] = useState(false);
  const [hasTyped, setHasTyped] = useState(false);
  const [problem, setProblem] = useState('');
  // Rows whose first one looks like data. Headings are saved, so it asks first.
  const [asked, setAsked] = useState(null);
  const hasColumns = item.columns.length > 0;
  const hasBox = !hasColumns || isPasting;

  function close() {
    setIsPasting(false);
    setHasTyped(false);
    setAsked(null);
    setProblem('');
  }
  // On a phone it can be folded, and then nobody sees what is said in it.
  const open = () =>
    placeRef.current
      .querySelector('[data-fold]')
      .closest('[aria-expanded="false"]')
      ?.click();
  function keep(own, read) {
    close();
    if (boxRef.current) boxRef.current.value = '';
    if (take(read, own)) open();
  }
  function keepOrAsk(own, read) {
    setProblem('');
    const isData = hasNoHeadings({
      columns: read.columns.map((column) => column.name),
      rows: read.rows,
    });
    if (isData) {
      open();
      setAsked({ name: own, table: read });
    } else keep(own, read);
  }
  const goToButton = () =>
    placeRef.current
      .querySelector('[data-menu], button:not([data-fold])')
      .focus();
  function cancel() {
    flushSync(close);
    goToButton();
  }
  const size = sizeOf(item);
  const opened = !hasColumns
    ? undefined
    : !table
      ? Number(item.size) > 0
        ? `${size}, the last time you opened them.`
        : 'Only the names of the columns are here, without rows.'
      : name
        ? `${name}, ${size}.`
        : `${size}, pasted.`;
  const summary = hasColumns
    ? `${table && name ? `${name}, ` : ''}${size}`
    : undefined;

  return (
    <div ref={placeRef} className={styles.rows}>
      <OpenCsv
        ref={fileRef}
        heading="Your rows"
        startsOpen={startsOpen}
        summary={summary}
        label={hasColumns ? 'Open other rows' : 'Open a CSV file'}
        fileWords="Open a CSV file"
        others={
          hasColumns
            ? [
                {
                  words: 'Paste rows',
                  onPick() {
                    open();
                    flushSync(() => setIsPasting(true));
                    boxRef.current.focus();
                  },
                },
              ]
            : undefined
        }
        dropWords="Drop it to open your rows"
        readInSteps={readInSteps}
        sayFailed={(words) => {
          setAsked(null);
          if (words) open();
          const isSaid = !hasColumns || words.includes('Nothing was');
          setProblem(words && `${words}${isSaid ? '' : ' Nothing changed.'}`);
        }}
        keep={keepOrAsk}
        onKept={(isHere) => {
          if (!isHere) return;
          const ask = askRef.current?.querySelector('button');
          if (ask) ask.focus();
          else onRead(goToButton);
        }}
        opened={opened}
      >
        <div className={styles.table}>
          {!hasColumns && <p className={styles.small}>{LIMITS}</p>}
          {problem && (
            <p role="alert" className={styles.problem}>
              {problem}
            </p>
          )}
          {asked && (
            <div className={styles.data} ref={askRef}>
              <p role="alert" className={styles.problem}>
                The first row looks like data, not like headings. Headings are
                saved, and rows never are.
              </p>
              <div className={styles.press}>
                <Button
                  variant="quiet"
                  once
                  onClick={() => {
                    flushSync(() => keep(asked.name, asked.table));
                    onRead(goToButton);
                  }}
                >
                  Use it as headings
                </Button>
                <Button
                  variant="quiet"
                  onClick={() => {
                    flushSync(() => setAsked(null));
                    goToButton();
                  }}
                >
                  Take something else
                </Button>
              </div>
            </div>
          )}
          {hasBox && (
            <>
              <div className={styles.top}>
                <label className={styles.small} htmlFor={`${item.id}-paste`}>
                  {hasColumns
                    ? 'Paste the rows here, with the headings'
                    : 'Or paste the rows here, with the headings'}
                </label>
                {hasColumns && (
                  <span>
                    <Button variant="small" onClick={cancel}>
                      Cancel
                    </Button>
                  </span>
                )}
              </div>
              <textarea
                id={`${item.id}-paste`}
                ref={boxRef}
                data-field-id={`${item.id}-paste`}
                className={styles.paste}
                rows={4}
                spellCheck={false}
                // Without it, a browser writes what is typed here in its own files, to
                // bring it back after a restart.
                autoComplete="off"
                onInput={({ currentTarget }) =>
                  setHasTyped(isFilled(currentTarget.value))
                }
                onPaste={(event) => {
                  const text = event.clipboardData.getData('text/plain');
                  // The text never goes into the box: Chrome freezes on a long one.
                  event.preventDefault();
                  if (isFilled(text)) fileRef.current.readText(text);
                }}
                onKeyDown={({ key, currentTarget }) => {
                  if (key === 'Escape' && isPasting && !currentTarget.value)
                    cancel();
                }}
              />
              {hasTyped && !asked && (
                <div className={styles.press}>
                  <Button
                    variant="quiet"
                    onClick={() =>
                      fileRef.current.readText(boxRef.current.value)
                    }
                  >
                    Use these rows
                  </Button>
                </div>
              )}
            </>
          )}
          {lost.length > 0 && (
            <p className={styles.small}>
              {listed(lost)} {lost.length === 1 ? "isn't" : "aren't"} in these
              rows, so {lost.length === 1 ? 'its field is' : 'their fields are'}{' '}
              empty now.
            </p>
          )}
          <p className={styles.small}>{SAVED}</p>
        </div>
        {hasColumns && (
          <div className={styles.columns}>
            <Columns key={item.opened} item={item} setUse={setUse} />
          </div>
        )}
      </OpenCsv>
    </div>
  );
}
