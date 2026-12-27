import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { firstButton } from '../../lib/focusFirst.js';
import styles from './CsvMasker.module.css';
import { rowsOf, sameRowLine, whatItIs } from './findings.js';
import { sheet, STATUS } from './logic.js';
import { isOutOfDate, numberOf, withCheck } from './mask.js';
import { answersOf, matchesOf, memory } from './opened.js';

const HINT =
  "Each of these may give away something that you hide. If it does, remove the column. If it only looks the same, say that it's a coincidence. Rows are counted as in a spreadsheet, so row 1 is the first line of the file. The matches are only on this page and are never saved.";
const MOST_ROWS = 10;
const MOST_MATCHES = 20;
const inWords = (count) => count.toLocaleString('en-US');

// One match, with its rows and the answer of the visitor.
function Match({ match, isAnswered, answer }) {
  const [hasAll, setHasAll] = useState(false);
  const boxRef = useRef(null);
  // The pressed button goes, so the focus goes to the match with its rows.
  function showAll() {
    flushSync(() => setHasAll(true));
    boxRef.current.focus();
  }
  const { text, around, rows, canAnswer } = match;
  const most = hasAll ? Infinity : MOST_ROWS;
  const same = sameRowLine(match, most);
  const name = `${text}, ${rowsOf(match, 1)}`;
  return (
    <li ref={boxRef} tabIndex={-1} className={styles.match}>
      <p>
        <strong>&quot;{text}&quot;</strong> {whatItIs(match)}
      </p>
      <p>
        {rowsOf(match, most)}. {same}
      </p>
      {around !== text && <p className={styles.around}>{around}</p>}
      {!canAnswer && (
        <p>This is never a coincidence. Mask or remove this column.</p>
      )}
      {isAnswered && <p>You said it&apos;s a coincidence.</p>}
      <div className={styles.buttons}>
        {canAnswer && (
          <Button
            variant="quiet"
            once
            aria-label={`${isAnswered ? 'Change this answer' : "It's a coincidence"}: ${name}`}
            onClick={() => answer([match.id], !isAnswered)}
          >
            {isAnswered ? 'Change this answer' : "It's a coincidence"}
          </Button>
        )}
        {rows.length > MOST_ROWS && !hasAll && (
          <Button variant="quiet" onClick={showAll}>
            Show all {inWords(rows.length)} rows
          </Button>
        )}
      </div>
    </li>
  );
}

// The matches of one column.
function Column({ name, matches, answers, answer, remove }) {
  const [shown, setShown] = useState(MOST_MATCHES);
  const [isAsking, setIsAsking] = useState(false);
  const headingRef = useRef(null);
  const boxRef = useRef(null);
  const listRef = useRef(null);
  const rest = matches.filter(
    ({ id, kind, canAnswer, sameRows }) =>
      canAnswer &&
      kind !== 'whole' &&
      sameRows.length === 0 &&
      !answers.has(id),
  );
  const births = rest.filter(({ kind }) => kind === 'birth').length;
  const seen = new Set(matches.slice(0, shown).map(({ id }) => id));
  const unseen = rest.filter(({ id }) => !seen.has(id)).length;
  // The pressed button goes, so the focus goes to the one that is there instead.
  function ask() {
    flushSync(() => setIsAsking(true));
    firstButton(boxRef.current).focus();
  }
  // Not to "Remove this column", which a second press would remove.
  function close() {
    flushSync(() => setIsAsking(false));
    headingRef.current.focus();
  }
  function showMore() {
    flushSync(() => setShown(shown + MOST_MATCHES));
    const next = listRef.current.children[shown];
    (next.querySelector('button') ?? next).focus();
  }
  return (
    <div role="group" aria-label={`Matches in ${name}`}>
      <h3 ref={headingRef} tabIndex={-1} className={styles.column}>
        {name}
      </h3>
      <div
        ref={boxRef}
        onKeyDown={(event) => {
          if (isAsking && event.key === 'Escape') close();
        }}
      >
        {isAsking && (
          <p>
            Did you read them? This calls{' '}
            {rest.length === 1 ? '1 match' : `${inWords(rest.length)} matches`}{' '}
            in &quot;{name}&quot; a coincidence.{' '}
            {unseen > 0 &&
              `${inWords(unseen)} of them ${unseen === 1 ? "isn't" : "aren't"} on the page yet. `}
            {births > 0 &&
              `${inWords(births)} of them ${births === 1 ? 'is a birth date' : 'are birth dates'}. `}
            Other whole values need an answer of their own, and so do matches in
            the same row as the value you hide.
          </p>
        )}
        <div className={styles.buttons}>
          {isAsking ? (
            <>
              <Button variant="quiet" once onClick={close}>
                Cancel
              </Button>
              <Button
                variant="quiet"
                onClick={() => {
                  answer(
                    rest.map(({ id }) => id),
                    true,
                  );
                  close();
                }}
              >
                Yes, call these a coincidence
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="quiet"
                aria-label={`Remove this column: ${name}`}
                onClick={remove}
              >
                Remove this column
              </Button>
              {rest.length > 1 && (
                <Button
                  variant="quiet"
                  aria-label={`Answer ${inWords(rest.length)} at once: ${name}`}
                  onClick={ask}
                >
                  Answer {inWords(rest.length)} at once
                </Button>
              )}
            </>
          )}
        </div>
      </div>
      <ul ref={listRef} className={styles.matches}>
        {matches.slice(0, shown).map((match) => (
          <Match
            key={match.id}
            match={match}
            isAnswered={match.canAnswer && answers.has(match.id)}
            answer={answer}
          />
        ))}
      </ul>
      {matches.length > shown && (
        <Button variant="quiet" onClick={showMore}>
          Show {Math.min(MOST_MATCHES, matches.length - shown)} more
        </Button>
      )}
    </div>
  );
}

// R12a in specs/csv-masker.md. The matches have values of the file in them, so they
// are only on the page and never in the plan.
export default function Matches({ item, change }) {
  const opened = memory.useKept(item.id);
  const matches = matchesOf(item, opened);
  const isOpen = item.columns.some(
    ({ use, hidden }) => use !== 'remove' && numberOf(hidden) > 0,
  );
  // An imported plan can be open without a file. The callout points here then too.
  const isCalled = sheet.status(item) === STATUS.hidden;
  if (!isCalled && isOutOfDate(item)) return null;
  if (matches ? matches.length === 0 : !isCalled && !isOpen) return null;
  const answers = answersOf(opened);

  function answer(ids, isCoincidence) {
    const next = new Set(answers);
    ids.forEach((id) => (isCoincidence ? next.add(id) : next.delete(id)));
    const { settings } = withCheck(item, opened.result, next);
    memory.keep(item.id, { answers: next, code: settings });
    change((own) => withCheck(own, opened.result, next));
  }
  function remove(name) {
    // The list goes with the check, so the focus goes to the button for the next one.
    flushSync(() =>
      change((own) => ({
        ...own,
        columns: own.columns.map((column) =>
          column.name.trim() === name ? { ...column, use: 'remove' } : column,
        ),
      })),
    );
    [
      ...document.querySelectorAll(
        `[data-field-id="${item.id}-noticed"] button`,
      ),
    ]
      .find((button) => button.textContent === STATUS.toCheck)
      ?.focus();
  }

  const names = [...new Set((matches ?? []).map(({ column }) => column))];
  return (
    <div tabIndex={-1} data-field-id={`${item.id}-matches`}>
      <ResultBox heading="The matches" hint={matches ? HINT : undefined}>
        {matches ? (
          names.map((name) => (
            <Column
              key={name}
              name={name}
              matches={matches.filter(({ column }) => column === name)}
              answers={answers}
              answer={answer}
              remove={() => remove(name)}
            />
          ))
        ) : (
          <p>
            The matches are never saved. Open the file again and check the copy
            to see them.
          </p>
        )}
      </ResultBox>
    </div>
  );
}
