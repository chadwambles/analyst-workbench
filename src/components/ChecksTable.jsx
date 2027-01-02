import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { fitColumns } from '../lib/rowColumns.js';
import { useFoundRows } from './foundRows.js';
import { useAfterPress } from '../lib/useAfterPress.js';
import { PLACE } from '../lib/useRowPlaces.js';
import Button from './Button.jsx';
import styles from './ChecksTable.module.css';
import GrowingField from './GrowingField.jsx';
import Sign from './Sign.jsx';
import { skipSecondClick } from './skipSecondClick.js';

// Whether two objects have the same values under the same names.
const isSame = (a, b) =>
  a === b ||
  (Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((name) => Object.is(a[name], b[name])));
// The choices of a dropdown are made again for each letter that is typed.
const isSameColumn = (a, b) =>
  isSame(
    { ...a, options: null, text: null, applies: null },
    { ...b, options: null, text: null, applies: null },
  ) &&
  (a.options === b.options ||
    (typeof a.options === 'object' &&
      JSON.stringify(a.options) === JSON.stringify(b.options))) &&
  (a.text === b.text || isSameColumn(a.text, b.text));
const areSameColumns = (a, b) =>
  a.length === b.length && a.every((one, index) => isSameColumn(one, b[index]));

// A row is drawn again only when something in it changed, or typing gets slow in
// a table with hundreds of rows.
const areSameRow = (before, after) =>
  isSame(before.check, after.check) &&
  areSameColumns(before.line, after.line) &&
  areSameColumns(before.waiting, after.waiting) &&
  isSame(
    { ...before, check: null, line: null, waiting: null },
    { ...after, check: null, line: null, waiting: null },
  );

const upper = (text) => text[0].toUpperCase() + text.slice(1);

const choicesOf = ({ options }, check) => {
  const choices = typeof options === 'function' ? options(check) : options;
  return Array.isArray(choices) ? choices : Object.entries(choices);
};
// Where a column says so, start is a function of the row.
const startOf = ({ start = '' }, check) =>
  typeof start === 'function' ? start(check) : start;
// An answer to a question can be only its words, which go in the field then.
const answerOf = (answer) =>
  typeof answer === 'string' ? { words: answer, value: answer } : answer;
// A condition has a dropdown and one or two values, each a part of the row.
const partsIn = ({ part, condition }) =>
  condition ? [condition.op, condition.a, condition.b] : [part];
const wordsOf = (column, check) =>
  column.options
    ? (choicesOf(column, check).find(
        ([value]) => value === check[column.part],
      )?.[1] ?? '')
    : check[column.part];
// The column that a row has there, see instead below.
const shownIn = (column, check) =>
  column.instead?.when(check) ? column.instead.column : column;
const isFilled = ({ part }, check) =>
  typeof check[part] === 'string' && check[part].trim() !== '';
const doesApply = (column, check) => {
  const { applies, part } = column;
  if (column.isElsewhere?.(check)) return false;
  if (!applies || applies(check)) return true;
  return isFilled(column, check) && check[part] !== startOf(column, check);
};

function Cell({ column, check, name, isNew, on, className = '' }) {
  const { part, label, prompt, limit, onLeave, lineBreak, exact, isPrivate } =
    column;
  const shared = {
    'aria-label': `${label}, ${name}`,
    autoFocus: isNew,
  };
  const isEmpty = check[part] === '';
  if (column.options) {
    const choices = choicesOf(column, check);
    const words = wordsOf(column, check);
    const isShort = column.isPair || column.isValue || column.isShort;
    return (
      <span
        className={`${styles.choice} ${isEmpty ? (column.isQuiet ? styles.unsure : styles.empty) : ''} ${column.isStrong ? styles.strong : ''} ${className}`}
      >
        <span
          className={styles.words}
          aria-hidden="true"
          data-words={isShort ? words.split(',')[0] : words}
        />
        <select
          {...shared}
          className={styles.select}
          data-field-id={`${check.id}-${part}`}
          value={check[part]}
          onChange={(event) => on.current.choose(check.id, part, event.target)}
        >
          {choices.map(([value, words, isGone = false]) => (
            <option key={value} value={value} disabled={isGone} hidden={isGone}>
              {words}
            </option>
          ))}
        </select>
      </span>
    );
  }
  const change = (text) => on.current.change(check.id, part, text);
  return (
    <GrowingField
      fieldId={`${check.id}-${part}`}
      className={`${styles.text} ${isEmpty ? styles.empty : ''} ${className}`}
      label={shared['aria-label']}
      value={check[part]}
      prompt={typeof prompt === 'function' ? prompt(check) : prompt}
      limit={limit}
      autoFocus={isNew}
      lineBreak={lineBreak}
      exact={exact}
      isPrivate={isPrivate}
      onChange={change}
      onLeave={onLeave && change}
    />
  );
}

// A condition reads as words: "between 100 and 500". See size: 'condition' below.
function Condition({ column, check, name, isNew, focusPart, on }) {
  const { label, limit, condition } = column;
  const { op, a, b, options, count, prompt } = condition;
  const words = (what) => `${what} of ${label}`;
  const most = count(check[op]);
  const cell = (part, looks, className) => (
    <Cell
      column={{ part, label, ...looks }}
      check={check}
      name={name}
      isNew={isNew && part === focusPart}
      on={on}
      className={className}
    />
  );
  const value = { limit, prompt };
  return (
    <div className={styles.condition}>
      {cell(
        op,
        { label: `Condition on ${label}`, options },
        `${styles.op} ${most === 0 && check[op] === 'any' ? styles.any : ''}`,
      )}
      {most > 0 && cell(a, { ...value, label: words('Value') }, styles.value)}
      {most > 1 && (
        <>
          <span className={styles.and}>and</span>
          {cell(b, { ...value, label: words('Second value') }, styles.value)}
        </>
      )}
    </div>
  );
}

// Opens the calendar of the browser for a date that is typed as 2027-03-04.
function Calendar({ words, name, value, onChoose }) {
  const ref = useRef(null);
  return (
    <span className={styles.calendar}>
      <Button
        variant="small"
        aria-label={`${words}, ${name}`}
        onClick={() => ref.current.showPicker()}
      >
        {words}
      </Button>
      <input
        ref={ref}
        type="date"
        className={styles.picker}
        tabIndex={-1}
        aria-hidden="true"
        min="1900-01-01"
        max="9999-12-31"
        value={/^\d{4}-\d\d-\d\d$/.test(value) ? value : ''}
        onChange={({ target }) => target.value && onChoose(target.value)}
      />
    </span>
  );
}
function Calendars({ column, check, name, rowRef, on }) {
  const { op, a, b, count } = column.condition;
  const most = count(check[op]);
  const own = [a, b].slice(0, most);
  return own.map((part, index) => (
    <Calendar
      key={part}
      words={`Choose the ${most === 1 ? '' : ['first ', 'last '][index]}date`}
      name={`${column.label}, ${name}`}
      value={check[part]}
      onChoose={(value) => {
        flushSync(() => on.current.change(check.id, part, value));
        rowRef.current
          .querySelector(`[data-field-id="${check.id}-${part}"]`)
          ?.focus();
      }}
    />
  ));
}

// The two lines of a closed row in the tool's own words. See short below.
function Brief({ main, before, strong, more }) {
  return (
    <div role="cell" className={styles.short}>
      <span className={styles.main}>{main}</span>
      <span className={styles.details}>
        {before} <span className={styles.answer}>{strong}</span>
        {more && `, ${more}`}
      </span>
    </div>
  );
}

// What a closed row says when its fields are under each other: the words of one
// column, and the short ones in a line.
function Short({ columns: all, main, check, hidden, covered }) {
  const columns = all.map((column) => shownIn(column, check));
  if (covered)
    return (
      <div role="cell" className={styles.short}>
        <span className={styles.quiet}>{covered.words}</span>
        <span className={styles.details}>
          {columns
            .filter(
              (column) =>
                covered.shows.includes(column.part) && isFilled(column, check),
            )
            .map((column, index) =>
              index === 0
                ? wordsOf(column, check)
                : `${column.label}: ${wordsOf(column, check)}`,
            )
            .join(', ')}
        </span>
      </div>
    );
  const first =
    columns.find(({ part }) => part === main) ??
    columns.find(({ part }) => part !== PLACE);
  const others = columns.filter(
    (column) => column !== first && column.part !== PLACE,
  );
  const short = others
    .filter(
      (column) =>
        (column.options ||
          column.narrow ||
          column.size === 'amount' ||
          column.inShort) &&
        isFilled(column, check) &&
        !hidden.includes(column.part),
    )
    .map((column) => {
      const words = wordsOf(column, check);
      return /^(\d|yes\b|no\b)/i.test(words)
        ? `${column.label.replace(/\?$/, '')}: ${words}`
        : words;
    });
  const next = others.find((column) => isFilled(column, check));
  const more = short.length > 0 ? short.join(', ') : next && check[next.part];
  return (
    <div role="cell" className={styles.short}>
      {isFilled(first, check) ? (
        <span className={styles.main}>{wordsOf(first, check)}</span>
      ) : (
        <span className={styles.quiet}>{first.label}</span>
      )}
      {more && <span className={styles.details}>{more}</span>}
    </div>
  );
}

// hidden: the parts that don't apply, with a space between them.
// asked: the questions as text, so that the same ones are the same.
// on: a ref with what to do for { change, choose, answer, remove, open }, always the
// latest.
const Row = memo(function Row({
  check,
  index,
  item,
  line,
  waiting,
  isStacked,
  main,
  hidden,
  isOpen,
  isFound,
  focusPart,
  isNew,
  canDelete,
  actions,
  asked,
  brief,
  cover,
  isSingle,
  fixed,
  on,
}) {
  const rowRef = useRef(null);
  // What a field said when the cursor came. Escape puts that back first.
  const before = useRef('');
  const name = fixed ? fixed.name(check) : `${item} ${index + 1}`;
  // A field that the visitor is in stays, also when it doesn't apply any more. It
  // goes once they have left it and a press is over.
  const [held, setHeld] = useState(null);
  // The one they are typing in. What is asked about it comes when they have left it.
  const [typed, setTyped] = useState(null);
  // Whether they came to a line that stays until they leave the row.
  const [isAsking, setIsAsking] = useState(false);
  // Also a press on this row: its buttons move up when the field goes.
  const afterPress = useAfterPress();
  const isHidden = hidden.split(' ');
  // Its other place is still taken while they are typing in the field that is there.
  const isPlaceTaken = (part) =>
    [...line, ...waiting].some(
      (column) => column.part === typed && column.instead?.column.part === part,
    );
  const shows = ({ part, isElsewhere }) =>
    isElsewhere?.(check)
      ? isPlaceTaken(part)
      : held === part || !isHidden.includes(part);

  // The one they are typing in stays what it is, so no letter ends up in another field.
  const fieldIn = (column) =>
    column.part === typed ? column : shownIn(column, check);

  const shown = waiting.filter(shows);
  // Its texts are out of sight until somebody unfolds the row.
  const covered = cover && !isOpen ? JSON.parse(cover) : null;
  const isCovered = ({ part }) =>
    covered !== null && !covered.shows.includes(part);
  const coverAt = covered ? line.findIndex(isCovered) : -1;
  const filled = shown.filter(
    (column) =>
      !isCovered(column) &&
      column.part !== PLACE &&
      isFilled(column, check) &&
      check[column.part] !== startOf(column, check),
  );
  const cell = (column) =>
    column.condition ? (
      <Condition
        column={column}
        check={check}
        name={name}
        isNew={isNew}
        focusPart={focusPart}
        on={on}
      />
    ) : (
      <Cell
        column={fieldIn(column)}
        check={check}
        name={name}
        isNew={isNew && [column.part, fieldIn(column).part].includes(focusPart)}
        on={on}
      />
    );
  const calendars = (column) =>
    column.condition?.isDate &&
    column.condition.count(check[column.part]) > 0 && (
      <span key={column.part} className={styles.calendars}>
        <Calendars
          column={column}
          check={check}
          name={name}
          rowRef={rowRef}
          on={on}
        />
      </span>
    );
  // One that waits comes when nothing is typed in the row.
  const questions = JSON.parse(asked).filter(
    ({ part, waits, stays, onlyOpen }) =>
      stays
        ? !onlyOpen || isOpen || isAsking || (fixed && !isStacked)
        : part !== typed && !(waits && typed),
  );
  // On a phone it comes under the conditions, so the field above it never moves.
  const isUnder =
    isStacked && isOpen && line.some(({ condition }) => condition);
  // Or under the first field, which has the words that they are about.
  const isInside = isStacked && isOpen && !isUnder && !isSingle;
  const asks = questions.map(
    ({ part, ask, answers = [], isWrong, isStrong, stays }) => (
      <div
        key={`${part}-${ask}`}
        role={isUnder || isInside ? undefined : 'cell'}
        className={`${styles.question} ${stays ? styles.stays : ''}`}
        onClick={(event) => event.stopPropagation()}
      >
        <span
          className={`${styles.ask} ${isWrong ? styles.wrong : ''} ${isStrong ? styles.strongAsk : ''}`}
        >
          {ask}
        </span>
        {answers.map(answerOf).map((answer) => (
          <Button
            key={answer.words}
            variant="quiet"
            once
            onClick={(event) => {
              // The answer of the next row can move under the finger.
              skipSecondClick(event.nativeEvent);
              on.current.answer(check.id, part, answer);
            }}
          >
            {answer.words}
          </Button>
        ))}
      </div>
    ),
  );
  const toggle = () => on.current.open(check.id, !isOpen);
  const says = [
    upper(name),
    !isStacked &&
      !isOpen &&
      filled.length > 0 &&
      filled.map(({ label }) => label).join(', '),
    isFound && 'something found',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      ref={rowRef}
      role="row"
      data-row={check.id}
      className={`${styles.row} ${isOpen ? styles.open : ''} ${isStacked ? styles.stacked : ''} ${isSingle ? styles.single : ''} ${fixed?.isDone(check) ? styles.done : ''}`}
      onFocus={({ target }) => {
        if (!target.dataset.fieldId) return;
        before.current = target.value;
        if (JSON.parse(asked).some(({ stays, onlyOpen }) => stays && !onlyOpen))
          setIsAsking(true);
        setHeld(target.dataset.fieldId.slice(check.id.length + 1));
      }}
      onInput={({ target }) => {
        if (!target.dataset.fieldId) return;
        // Drawing the row again before the browser says "change" would put a dropdown
        // back.
        if (target.tagName === 'SELECT') return;
        setTyped(target.dataset.fieldId.slice(check.id.length + 1));
      }}
      onChange={({ target }) => {
        // Another answer can ask for another field, also while the cursor is still in one.
        if (target.tagName === 'SELECT') setTyped(null);
      }}
      onBlur={({ target, relatedTarget }) => {
        // With Tab, the next field has the focus only after this.
        const isStaying = rowRef.current.contains(relatedTarget);
        if (!target.dataset.fieldId) {
          if (!isStaying) setIsAsking(false);
          return;
        }
        afterPress(() => {
          if (document.activeElement === target) return;
          setHeld(null);
          setTyped(null);
          if (!isStaying && !rowRef.current?.contains(document.activeElement))
            setIsAsking(false);
        });
      }}
      onKeyDown={({ key, target, nativeEvent }) => {
        if (key !== 'Escape' || !isOpen || isSingle) return;
        if (nativeEvent.isComposing) return;
        // GrowingField has just put back what was there.
        if (target.matches('textarea') && target.value !== before.current)
          return;
        on.current.open(check.id, false);
      }}
      onClick={
        isStacked && !isOpen
          ? () => {
              // Words that were selected to copy them are no press.
              if (window.getSelection().isCollapsed) toggle();
            }
          : undefined
      }
    >
      {fixed && !isStacked && (
        <div role="rowheader" className={styles.own}>
          <fixed.Show row={check} />
        </div>
      )}
      {!isSingle && !(fixed && !isStacked) && (
        <div role="rowheader" className={styles.numberCell}>
          <button
            type="button"
            className={styles.number}
            data-number
            aria-expanded={isOpen}
            aria-label={says}
            onClick={(event) => {
              event.stopPropagation();
              toggle();
            }}
          >
            {!fixed && index + 1}
            {isFound ? (
              <span className={styles.found}>
                <Sign name="found" />
              </span>
            ) : (
              <Sign name="arrow" isOpen={isOpen} />
            )}
          </button>
        </div>
      )}
      {line.map((column, at) => (
        <div
          key={column.part}
          role="cell"
          className={`${styles.cell} ${column.size === 'amount' ? styles.amount : ''} ${column.isPair ? styles.pair : ''}`}
        >
          {at === coverAt && (
            <span className={styles.cover}>{covered.words}</span>
          )}
          {!isCovered(column) && shows(column) && cell(column)}
          {!isCovered(column) &&
            column.isPair &&
            shows(column.text) &&
            cell(column.text)}
        </div>
      ))}
      {fixed && isStacked && (
        <div
          role="cell"
          className={`${styles.short} ${isOpen ? styles.isOpen : ''}`}
        >
          <span className={styles.main}>
            <fixed.Show row={check} />
          </span>
          {!isOpen && (
            <span className={styles.details}>{fixed.details(check)}</span>
          )}
        </div>
      )}
      {!fixed && isStacked && !isOpen && brief && (
        <Brief {...JSON.parse(brief)} />
      )}
      {!fixed && isStacked && !isOpen && !brief && (
        <Short
          columns={waiting}
          main={main}
          check={check}
          hidden={hidden.split(' ')}
          covered={covered}
        />
      )}
      {!isStacked && !isOpen && filled.length > 0 && (
        <div
          role="cell"
          className={`${styles.waiting} ${styles.details}`}
          onClick={() => {
            if (!window.getSelection().isCollapsed) return;
            toggle();
            rowRef.current
              .querySelector(`[data-field-id="${check.id}-${filled[0].part}"]`)
              .focus();
          }}
        >
          {filled.map((column) => (
            <span key={column.part} className={styles.detail}>
              {column.label.replace(/\?$/, '')}: {wordsOf(column, check)}
            </span>
          ))}
        </div>
      )}
      {!isUnder && !isInside && asks}
      {isSingle && !isStacked && line.some(calendars) && (
        <div role="cell" className={styles.waiting}>
          {line.map(calendars)}
        </div>
      )}
      {isOpen && (
        <div role="cell" className={styles.waiting}>
          <div className={styles.fields}>
            {shown
              .filter(({ part }) => part !== PLACE)
              .flatMap((column, at) => [
                <div
                  key={column.part}
                  className={`${styles.field} ${fieldIn(column).options || column.narrow ? styles.half : ''}`}
                >
                  <span className={styles.label} aria-hidden="true">
                    {fieldIn(column).label}
                  </span>
                  {cell(column)}
                  {calendars(column)}
                </div>,
                at === 0 && isInside && asks.length > 0 && (
                  <div key="asks" className={styles.field}>
                    {asks}
                  </div>
                ),
              ])}
            {line.map(calendars)}
          </div>
          {isUnder && asks}
          {!isSingle && (
            <div className={styles.rowActions}>
              {shown
                .filter(({ part }) => part === PLACE)
                .map((column) => (
                  <span key={column.part} className={styles.place}>
                    <span className={styles.label} aria-hidden="true">
                      {column.label}
                    </span>
                    {cell(column)}
                  </span>
                ))}
              {actions &&
                actions.split('\n').map((words) => (
                  <Button
                    key={words}
                    variant="quiet"
                    once
                    aria-label={`${words}, ${name}`}
                    onClick={() => on.current.act(check.id, words)}
                  >
                    {words}
                  </Button>
                ))}
              {canDelete && (
                <Button
                  variant="quiet"
                  once
                  aria-label={`Delete ${name}`}
                  onClick={(event) => on.current.remove(check.id, index, event)}
                >
                  Delete
                </Button>
              )}
              <Button
                variant="quiet"
                aria-label={`Close ${name}`}
                onClick={toggle}
              >
                Close
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}, areSameRow);

function Last({ words, label, fieldId, question, isStacked, ...field }) {
  const isEmpty = field.value === '';
  return (
    <div
      role="row"
      className={`${styles.row} ${styles.last} ${isStacked ? styles.stacked : ''}`}
    >
      <div role="cell" className={styles.lastWords}>
        {words}
      </div>
      <div role="cell" className={styles.lastField}>
        <GrowingField
          {...field}
          fieldId={fieldId}
          label={label}
          className={`${styles.text} ${isEmpty ? styles.empty : ''}`}
        />
      </div>
      {question && (
        <div role="cell" className={styles.question}>
          <span
            className={`${styles.ask} ${question.isWrong ? styles.wrong : ''}`}
          >
            {question.ask}
          </span>
          {question.answer && (
            <Button variant="quiet" once onClick={question.onAnswer}>
              {question.answer}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// How much room the first column has, when it is no number.
const OWN = 120;
const PHONE = '(max-width: 699.98px)';

// A table of checks or cases, in the tool's own words. A row is one line of fields to
// type in. The number of a row unfolds it, for its other fields and "Delete".
//
// name: what the table is called. item: one row in words, such as "check".
// checks: [{ id, kind, ...parts }].
// kinds: { [kind]: { words } }, in the order they are offered. Without it there is no
// Kind column.
// columns: [{ part, label, prompt, limit, narrow, size, below, waits, withNext,
// applies, start, onLeave, lineBreak, exact, condition }].
// One with options, as { [value]: words }, or as [value, words] in the order to
// offer them, is a dropdown. options can also be a function that gets the row, for
// choices that differ from row to row. An empty value means nothing is chosen yet.
// [value, words, true] is out of sight. Use it for "Choose" once there is a choice,
// because Safari misses a choice when the others move up. See ChoiceField.
// below: true for a column that waits in the unfolded row when there is no room for
// all of them. The last ones go first. waits: true for one that always waits.
// withNext: a value, such as a score, that shares a column with the text after it.
// heading: the words above such a pair. In a pair the words of a choice stop at the first
// comma, such as "3" for "3, does it well".
// isElsewhere(row): the row has this field in another place, see instead.
// applies(row): whether the field applies. One with something in it always shows,
// unless that is start, the value that every new row has. start can be a function that
// gets the row.
// size: of a dropdown, 'number' or 'short' for a short one, 'line' for whole
// sentences, 'even' for as much room as text gets. 'amount' for money. 'condition' for
// one with condition: { op, a, b, options, count(op), prompt, isDate }: a dropdown and as
// many values as count says, which are the parts op, a and b. part is the same as op.
// prompt is text, or a function that gets the row and returns it. narrow: for
// short text. onLeave: true for a cell that changes only when the visitor leaves it.
// lineBreak: what a pasted line break turns into. exact and isPrivate: see GrowingField.
// main: the column that a closed row shows on a phone, if that isn't the first.
// question(check): what has to be asked about a row, as [{ part, ask, answers }], or
// nothing. An answer goes in that part. Without answers it only says something, and with
// isWrong that is a warning. While they type in it, that waits until the visitor has left the
// field, and with waits until they have left any field of the row. isStrong: it stands out
// from a line that only says something. An answer is its words, or { words, value } for
// another value in that part. stays: it is a line to read while they answer, so it stays until
// they have left the row, and onlyOpen: then it is only in an open row, or in every wide one with fixed. Or { words, goTo } to only go to a field of the row, or { words,
// act } for onAct(id, act). With staysClosed the row isn't unfolded for it.
// addWords: the words on the button that adds a row, when that isn't "Add a check".
// rowActions: [{ words, isShown(row, index), run(id) }], more buttons beside "Delete" in an
// unfolded row.
// full: why no more rows can be added, or nothing.
// newId: a row just added, so a cell of it is ready to type in: the first one,
// or the one for focusPart.
// startsOpenId: a row that is unfolded from the start on a phone, such as an empty first one.
// onChange gets the row's id, the part that changed and its new value.
// children: more buttons beside the one that adds a row.
// last: a line under the rows that isn't one: { words, label, fieldId, value, prompt,
// limit, onChange, question: { ask, answer, isWrong, onAnswer } }, with a field in the last
// column.
// short(row): what a closed row says on a phone: { main, before, strong, more }.
// covered: { when(row), words, shows: [part] }: a folded row with these words in place of its
// texts, and only the parts in shows. Unfold it, and they are all there.
// isSingle: there is one row, which has no number, no buttons and nothing to unfold.
// fixed: { heading, name(row), Show, details(row), isDone(row) } when the rows come from
// somewhere else, so nobody adds or deletes one. In place of a number they start with what
// they are about: heading is the words above that, name what a row is called, Show how it
// looks, details what a closed row says on a phone, and isDone whether nothing is open.
// It never changes. hidesHead: another table right above has the same headings.
// instead: { when(row), column } in a column, for a row that has another field there.
// isShort: the words of a choice stop at the first comma, as in a pair.
// isQuiet: an empty choice says something, such as "Not sure", and is no gap.
// onDelete is optional. Without it there are no Delete buttons.
// onChange gets the row, the part, the value, and true when it comes from an answer, which
// can take the place of what the visitor wrote.
//
// Made of divs with the roles of a table, because a browser no longer sees a table in
// rows that unfold.
export default function ChecksTable({
  name,
  item,
  checks,
  kinds,
  columns: ownColumns,
  newId,
  startsOpenId,
  focusPart = ownColumns[0].part,
  main,
  full,
  question,
  last,
  short,
  covered,
  isSingle = false,
  fixed,
  hidesHead = false,
  rowActions = [],
  addWords = `Add ${/^[aeiou]/.test(item) ? 'an' : 'a'} ${item}`,
  children,
  onAdd,
  onChange,
  onAct,
  onDelete,
}) {
  const boxRef = useRef(null);
  const bodyRef = useRef(null);
  const addRef = useRef(null);
  const deletedRow = useRef(null);
  const chosen = useRef(null); // The last dropdown that was changed.
  const on = useRef(null);

  const columns = kinds
    ? [
        {
          part: 'kind',
          label: 'Kind',
          isStrong: true,
          options: Object.entries(kinds).map(([kind, { words }]) => [
            kind,
            words,
          ]),
        },
        ...ownColumns,
      ]
    : ownColumns;

  // The rows that the visitor unfolded or closed: { [id]: whether it is open }.
  const [opened, setOpened] = useState({});
  // How much room the table has, before the first time it is drawn.
  const [room, setRoom] = useState({ width: 0, isPhone: false });
  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = () =>
      setRoom((last) => {
        const width = Math.floor(box.clientWidth);
        const isPhone = window.matchMedia(PHONE).matches;
        return last.width === width && last.isPhone === isPhone
          ? last
          : { width, isPhone };
      });
    measure();
    // Another width can put the field that someone types in elsewhere in its row, or in
    // a closed one. They go on where they were.
    const measureAgain = () => {
      const active = document.activeElement;
      const { fieldId } = active.dataset;
      const { selectionStart, selectionEnd } = active;
      const id = box.contains(active)
        ? active.closest('[data-row]')?.dataset.row
        : undefined;
      flushSync(measure);
      if (active.isConnected) {
        // A row that was new takes the focus again when its field is drawn again.
        const now = document.activeElement;
        if (now !== active && active === document.body) now.blur();
        else if (now !== active) active.focus({ preventScroll: true });
        return;
      }
      if (!id || !fieldId) return;
      const find = () =>
        box.querySelector(`[data-field-id="${CSS.escape(fieldId)}"]`);
      if (!find())
        flushSync(() => setOpened((all) => ({ ...all, [id]: true })));
      const field = find();
      field?.focus();
      if (field?.matches('textarea'))
        field.setSelectionRange(selectionStart, selectionEnd);
    };
    const watcher = new ResizeObserver(measureAgain);
    watcher.observe(box);
    return () => watcher.disconnect();
  }, []);
  // A row in order says its place at the end of the unfolded row.
  const { line, waiting, isStacked, template } = fitColumns(
    columns.map((column) =>
      column.part === PLACE ? { ...column, waits: true } : column,
    ),
    room.width,
    room.isPhone,
    isSingle ? 0 : fixed ? OWN : undefined,
  );

  // A new row is unfolded when its first field would not show otherwise.
  const isFocusHidden = !line.some(
    (column) =>
      partsIn(column).includes(focusPart) ||
      [column.text, column.instead?.column].some(
        (other) => other?.part === focusPart,
      ),
  );
  const isOpen = (id) =>
    isSingle
      ? isStacked
      : (opened[id] ??
        ((id === newId && isFocusHidden) ||
          (id === startsOpenId && isStacked)));
  // It stays open when another row is new.
  const wasNew = useRef(null);
  useEffect(() => {
    if (newId && isFocusHidden && wasNew.current !== newId)
      setOpened((all) => ({ ...all, [newId]: true }));
    wasNew.current = newId;
  }, [newId, isFocusHidden]);

  const foundIds = useFoundRows();

  useLayoutEffect(() => {
    on.current = {
      change: onChange,
      choose(id, part, select) {
        chosen.current = { id, select };
        onChange(id, part, select.value);
      },
      // The pressed button is about to go.
      answer(id, ownPart, { value, goTo, act, staysClosed }) {
        const part = goTo ?? ownPart;
        const isFolded = !bodyRef.current.querySelector(
          `[data-field-id="${CSS.escape(`${id}-${part}`)}"]`,
        );
        flushSync(() => {
          if (act) onAct(id, act);
          if (value !== undefined) onChange(id, ownPart, value, true);
          // The field it goes in may be folded away.
          if (isFolded && !staysClosed)
            setOpened((all) => ({ ...all, [id]: true }));
        });
        const row = bodyRef.current.querySelector(
          `[data-row="${CSS.escape(id)}"]`,
        );
        const field =
          row.querySelector(
            `[data-field-id="${CSS.escape(`${id}-${part}`)}"]`,
          ) ?? row.querySelector('[data-number]');
        field.focus();
        // A field that was folded away starts with the cursor in front of its words.
        if (value && field.matches('textarea'))
          field.setSelectionRange(field.value.length, field.value.length);
      },
      act(id, words) {
        rowActions.find((one) => one.words === words).run(id);
      },
      remove(id, index, event) {
        skipSecondClick(event.nativeEvent);
        deletedRow.current = index;
        onDelete(id);
      },
      open(id, isOpened) {
        flushSync(() => setOpened((all) => ({ ...all, [id]: isOpened })));
        const number = bodyRef.current.querySelector(
          `[data-row="${CSS.escape(id)}"] [data-number]`,
        );
        number.focus({ preventScroll: true });
        number.scrollIntoView({ block: 'nearest' });
      },
    };
  });

  // The pressed button is gone after a delete, so focus moves to a neighbor.
  useLayoutEffect(() => {
    if (deletedRow.current === null) return;
    const numbers = bodyRef.current?.querySelectorAll('[data-number]') ?? [];
    const next = numbers[Math.min(deletedRow.current, numbers.length - 1)];
    deletedRow.current = null;
    (next ?? addRef.current).focus();
  }, [checks]);

  // A choice can take its own field away, so focus moves to the next one.
  useLayoutEffect(() => {
    const { id, select } = chosen.current ?? {};
    chosen.current = null;
    if (!select || select.isConnected) return;
    bodyRef.current
      ?.querySelector(`[data-row="${CSS.escape(id)}"] :is(select, textarea)`)
      ?.focus();
  }, [checks]);

  // Enter in the last text of a row goes on to the next row, also when that is closed.
  const openNext = useCallback((event) => {
    const { key, target, nativeEvent } = event;
    if (key !== 'Enter' || nativeEvent.isComposing) return;
    if (!target.matches('textarea')) return;
    const row = target.closest('[data-row]');
    let next = row?.nextElementSibling;
    // A row that can't be opened may have no text yet, as with a question that waits for
    // its answer.
    while (next && !next.querySelector('textarea, [data-number]'))
      next = next.nextElementSibling;
    if (!next || next === row) return;
    const isNext = next === row.nextElementSibling;
    if (isNext && next.querySelector('textarea')) return;
    if ([...row.querySelectorAll('textarea')].at(-1) !== target) return;
    event.preventDefault();
    event.stopPropagation();
    if (!next.querySelector('textarea'))
      next.querySelector('[data-number]').click();
    next.querySelector('textarea')?.focus();
  }, []);

  return (
    <div ref={boxRef} className={styles.checks}>
      {checks.length > 0 && room.width > 0 && (
        <div
          className={styles.table}
          role="table"
          aria-label={name}
          data-fields
          style={{
            '--columns': fixed
              ? template?.replace(/^\d+px/, `minmax(${OWN}px, 1fr)`)
              : template,
          }}
          onKeyDownCapture={openNext}
        >
          <div role="rowgroup" className={styles.head} data-row-heads>
            <div
              role="row"
              className={
                isStacked || hidesHead ? styles.unseen : styles.headRow
              }
            >
              {!isSingle && (
                <span role="columnheader" className={styles.heading}>
                  {fixed ? (
                    fixed.heading
                  ) : (
                    <span className={styles.unseen}>Number</span>
                  )}
                </span>
              )}
              {(isStacked ? columns : line).map((column) => (
                <span
                  key={column.part}
                  role="columnheader"
                  className={`${styles.heading} ${column.size === 'amount' ? styles.amount : ''}`}
                >
                  {column.isPair || column.isValue
                    ? (column.heading ?? column.label)
                    : column.label}
                </span>
              ))}
            </div>
          </div>
          <div ref={bodyRef} role="rowgroup">
            {checks.map((check, index) => {
              const asked = question?.(check) ?? [];
              return (
                <Row
                  key={check.id}
                  check={check}
                  index={index}
                  item={item}
                  line={line}
                  waiting={waiting}
                  isStacked={isStacked}
                  main={main}
                  hidden={columns
                    .filter((column) => !doesApply(column, check))
                    .map(({ part }) => part)
                    .join(' ')}
                  isOpen={Boolean(isOpen(check.id))}
                  isFound={
                    foundIds.has(check.id) ||
                    asked.some(({ isWrong }) => isWrong)
                  }
                  brief={
                    short && isStacked
                      ? JSON.stringify(short(check))
                      : undefined
                  }
                  cover={
                    covered?.when(check) ? JSON.stringify(covered) : undefined
                  }
                  isSingle={isSingle}
                  fixed={fixed}
                  focusPart={focusPart}
                  isNew={check.id === newId}
                  canDelete={Boolean(onDelete)}
                  actions={rowActions
                    .filter(({ isShown }) => isShown(check, index))
                    .map(({ words }) => words)
                    .join('\n')}
                  asked={JSON.stringify(asked)}
                  on={on}
                />
              );
            })}
            {last && <Last {...last} isStacked={isStacked} />}
          </div>
        </div>
      )}
      {!isSingle && !fixed && (
        <div className={styles.buttons}>
          <Button
            ref={addRef}
            variant="quiet"
            disabled={Boolean(full)}
            onClick={onAdd}
          >
            {addWords}
          </Button>
          {children}
        </div>
      )}
      {full && <p className={styles.full}>{full}</p>}
    </div>
  );
}
