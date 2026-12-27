import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import OpenCsv from '../../components/OpenCsv.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { firstButton } from '../../lib/focusFirst.js';
import { newId } from '../../lib/ids.js';
import { inTurns } from '../../lib/inTurns.js';
import { isTyping } from '../../lib/isTyping.js';
import { tableInSteps } from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import styles from './CsvMasker.module.css';
import { kindsInSteps, looksLikeData, tableWith, withTable } from './file.js';
import {
  hasSuggestions,
  looksLike,
  OPEN,
  STATUS,
  withSuggestions,
} from './logic.js';
import { choicesOf, maskInSteps, withCheck } from './mask.js';
import { answersOf, memory, tableOf } from './opened.js';
import { short } from './short.js';

const MOST_CELLS = 100;

// R8. The first row can be a person, so it is only on the page until it is known.
function IsThisTheHeadings({ raw, answer }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!isTyping()) ref.current.focus();
  }, [raw]);
  const more = raw.headings.length - MOST_CELLS;
  const isOnlyOne =
    raw.headings.length > 1 && raw.headings.filter(isFilled).length === 1;
  return (
    <div
      ref={ref}
      className={styles.question}
      role="group"
      aria-label="The first row"
      tabIndex={-1}
    >
      <p>The first row of the file:</p>
      <ul className={styles.row}>
        {raw.headings.slice(0, MOST_CELLS).map((heading, index) => (
          <li key={index}>{short(heading) || '(empty)'}</li>
        ))}
        {more > 0 && <li>And {more.toLocaleString('en-US')} more</li>}
      </ul>
      <p>
        Are these the column headings? If this row holds someone&apos;s details,
        choose &quot;No&quot;. Otherwise those details are saved as headings.
      </p>
      {isOnlyOne && (
        <p>
          Only one cell is filled. If it is a title, delete that row in the file
          first, and open it again.
        </p>
      )}
      {looksLikeData(raw) && <p>This row looks like data, not headings.</p>}
      <div className={styles.buttons}>
        <Button variant="quiet" onClick={() => answer(true)}>
          Yes, these are headings
        </Button>
        <Button variant="quiet" onClick={() => answer(false)}>
          No, there are no headings
        </Button>
      </div>
    </div>
  );
}

// R9 and R12.
function Noticed({ item, latest, sayFailed }) {
  const [isBusy, setIsBusy] = useState(false);
  // The one that is going on, so that a stopped one is not kept.
  const going = useRef(null);
  const boxRef = useRef(null);
  useEffect(
    () => () => {
      going.current = null;
    },
    [],
  );
  const focusButton = (words) =>
    [...boxRef.current.querySelectorAll('button')]
      .find((button) => button.textContent === words)
      ?.focus();

  async function check() {
    if (going.current) return;
    const table = tableOf(item, memory.get(item.id));
    if (!table) return sayFailed('Open the file first.');
    sayFailed('');
    const steps = maskInSteps(item, table);
    going.current = steps;
    // Shown at once. Safari can do all of it before React gets a turn.
    flushSync(() => setIsBusy(true));
    const result = await inTurns(
      steps,
      () => going.current === steps,
      () => {},
    );
    if (!result) return;
    going.current = null;
    setIsBusy(false);
    if (result.problem) return sayFailed(result.problem);
    // A choice or the file can be another one by now. Then this says nothing.
    const { item: own } = latest.current;
    if (
      tableOf(own, memory.get(item.id)) !== table ||
      choicesOf(own) !== choicesOf(item)
    ) {
      return sayFailed('Something changed during the check. Check it again.');
    }
    // The visitor may have gone on with something else meanwhile. Safari gives a
    // pressed button no focus, so this looks for a field.
    const goesOn = isTyping();
    const answers = answersOf(memory.get(item.id));
    const next = withCheck(own, result, answers);
    memory.keep(item.id, { result, code: next.settings });
    flushSync(() => latest.current.change(() => next));
    if (!goesOn) {
      document.querySelector(`[data-field-id="${item.id}-check"]`)?.focus();
    }
  }
  function stop() {
    going.current = null;
    // The pressed button goes, so the focus goes to the one that starts it.
    flushSync(() => setIsBusy(false));
    focusButton(STATUS.toCheck);
  }
  function suggest() {
    flushSync(() =>
      latest.current.changeAll(withSuggestions, 'Suggestions filled in.'),
    );
    focusButton(STATUS.toCheck);
  }

  const looks = item.columns.filter(
    ({ name, found }) => found !== '' && isFilled(name),
  );
  if (item.columns.length === 0) return null;
  return (
    <div ref={boxRef} data-field-id={`${item.id}-noticed`}>
      <ResultBox
        heading="What we noticed"
        actions={
          <>
            {hasSuggestions(item) && (
              <Button variant="quiet" onClick={suggest}>
                Use the suggestions
              </Button>
            )}
            <Button variant="quiet" onClick={check}>
              {STATUS.toCheck}
            </Button>
            {isBusy && (
              <Button variant="quiet" onClick={stop}>
                Stop
              </Button>
            )}
          </>
        }
      >
        {isBusy && <p>Checking</p>}
        {looks.length === 0 ? (
          <p>
            Nothing looks private, but this check can miss things. Look at every
            column yourself.
          </p>
        ) : (
          <>
            <ul className={styles.list}>
              {looks.map((column) => (
                <li key={column.id}>
                  {looksLike(column, column.name.trim())}
                  {column.found === 'text' &&
                    ' It can have names in it that nobody expects.'}
                </li>
              ))}
            </ul>
            <p>This list can miss some. Look at every column yourself.</p>
          </>
        )}
      </ResultBox>
    </div>
  );
}

function TheFile(props) {
  const { item, sayFailed } = props;
  const opened = memory.useKept(item.id);
  const [raw, setRaw] = useState(null);
  const boxRef = useRef(null);
  // Reading takes a moment, and the visitor can type meanwhile.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  // The answer that is being worked on, so that a second press does nothing.
  const answering = useRef(null);
  useEffect(
    () => () => {
      answering.current = null;
    },
    [],
  );

  async function answer(hasHeadings) {
    if (answering.current === raw) return;
    answering.current = raw;
    const table = tableWith(raw, hasHeadings);
    // Another file can have been opened meanwhile, or another plan.
    const kinds = await inTurns(
      kindsInSteps(table),
      () => answering.current === raw,
      () => {},
    );
    if (!kinds) return;
    const { problem, plan } = withTable(
      latest.current.item,
      table,
      newId,
      kinds,
    );
    const goesOn = isTyping();
    // The pressed button goes, so the focus goes to the one that opens a file.
    flushSync(() => {
      setRaw(null);
      if (problem) sayFailed(problem);
      else {
        memory.keep(item.id, {
          line: plan.file,
          table,
          result: null,
          answers: undefined,
        });
        latest.current.changeAll(() => plan, 'File opened.');
      }
    });
    if (!goesOn) firstButton(boxRef.current).focus();
  }

  const isGone = isFilled(item.file) && !tableOf(item, opened);
  return (
    <div className={styles.parts}>
      <div ref={boxRef} data-field-id={`${item.id}-file`}>
        <OpenCsv
          label={isFilled(item.file) ? 'Open another file' : OPEN}
          hint="Your file is read on this device. Its rows and its name are never saved."
          opened={raw ? "This file isn't in the plan yet." : item.file}
          readInSteps={(text) => tableInSteps(text, { keepsTitle: true })}
          sayFailed={sayFailed}
          keep={(name, table) => {
            answering.current = null;
            // The copy of the file before this one goes with it.
            memory.keep(item.id, { ...memory.get(item.id), result: null });
            setRaw(table);
          }}
        >
          {raw && <IsThisTheHeadings raw={raw} answer={answer} />}
          {isGone && !raw && (
            <p>
              The rows of your file are never saved. Open it again to make a
              copy.
            </p>
          )}
        </OpenCsv>
      </div>
      <Noticed {...props} latest={latest} />
    </div>
  );
}

// Another plan starts without the question about a file.
const File = (props) => <TheFile key={props.item.id} {...props} />;
export default File;
