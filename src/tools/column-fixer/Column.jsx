import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import styles from './ColumnFixer.module.css';
import { needsValues, sheet, yearAsked } from './logic.js';
import { isEmpty, isHeading, readValues } from './read.js';
import { many, signIn } from './words.js';

const SAVED =
  'Your values are never saved. They are gone when you close or refresh the page. Only your choices, the counts and the ways of writing are kept, such as with € in front.';
const ORDERS = { ymd: 'The year', dmy: 'The day', mdy: 'The month' };
const LAST = 'the last time you pasted them';

function sizeOf({ total }, values) {
  if (!values)
    return Number(total) > 0
      ? `${many(Number(total), 'value')}, ${LAST}.`
      : null;
  const empty = values.filter(isEmpty).length;
  const extra = [
    isHeading(values[0], 0) && 'a heading',
    empty > 0 && many(empty, 'empty line'),
  ].filter(Boolean);
  return `${many(Number(total), 'value')}${extra.length > 0 ? `, with ${extra.join(' and ')}` : ''}.`;
}

// The box to paste in. A pasted text never goes into it: Chrome freezes on a long one.
function Values({ item, values, isPasted, take }) {
  const headingId = useId();
  const problemId = useId();
  const boxRef = useRef(null);
  const [isAgain, setIsAgain] = useState(false);
  const [hasTyped, setHasTyped] = useState(false);
  const [problem, setProblem] = useState(null);
  // An answer that waits for the values has the box ready.
  const isAsked = !values && needsValues(item);
  const hasBox = !isPasted || isAgain || isAsked;
  function handleText(text) {
    const read = readValues(text);
    if (read.problem) return setProblem(read.problem);
    const isNothing = (value, index) =>
      isEmpty(value) || isHeading(value, index);
    if (read.values.every(isNothing))
      return setProblem(
        'There is no date or number in it, so nothing was read.',
      );
    setProblem(null);
    setHasTyped(false);
    setIsAgain(false);
    if (boxRef.current) boxRef.current.value = '';
    take(read.values);
  }
  function close() {
    flushSync(() => {
      setIsAgain(false);
      setHasTyped(false);
      setProblem(null);
    });
    document
      .querySelector(`[data-field-id="${CSS.escape(`${item.id}-again`)}"]`)
      .focus();
  }
  const size = isPasted ? sizeOf(item, values) : null;
  return (
    <section className={styles.table} aria-labelledby={headingId}>
      <div className={styles.top}>
        <h3 id={headingId}>Values</h3>
        {isPasted && !isAsked && (
          <span>
            <Button
              variant="small"
              data-field-id={`${item.id}-again`}
              onClick={() => {
                if (isAgain) return close();
                flushSync(() => setIsAgain(true));
                boxRef.current.focus();
              }}
            >
              {isAgain
                ? 'Cancel'
                : values
                  ? 'Paste it again'
                  : 'Paste the values'}
            </Button>
          </span>
        )}
      </div>
      {size && <p className={styles.small}>{size}</p>}
      {hasBox && (
        <>
          <label className={styles.small} htmlFor={`${headingId}-box`}>
            Paste the column here, one value on each line
          </label>
          <textarea
            id={`${headingId}-box`}
            ref={boxRef}
            data-field-id={`${item.id}-values`}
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
          {hasTyped && (
            <div className={styles.press}>
              <Button
                variant="quiet"
                onClick={() => handleText(boxRef.current.value)}
              >
                Use these values
              </Button>
            </div>
          )}
        </>
      )}
      <p className={styles.small}>{SAVED}</p>
    </section>
  );
}

function Question({ item, question, answer }) {
  const id = useId();
  return (
    <section
      className={styles.ask}
      tabIndex={-1}
      data-field-id={`${item.id}-ask`}
      aria-labelledby={id}
    >
      <h3 id={id}>{question.words}</h3>
      <p className={styles.small}>{question.about}</p>
      <div>
        {question.answers.map(([value, words]) => (
          <Button
            key={value}
            variant="quiet"
            once
            onClick={() => answer(question.id, value)}
          >
            {words}
          </Button>
        ))}
      </div>
    </section>
  );
}

export default function Column(props) {
  const { item, values, found, question, isPasted, startsOpen } = props;
  const { take, answer, chooseAgain, chooseKind } = props;
  const isDate = item.kind === 'date';
  const what = item.kind === '' ? 'value' : isDate ? 'date' : 'number';
  const sign = signIn(found?.rows);
  const other = sign === 'comma' ? 'period' : 'comma';
  const choice = (id, label, choices) => (
    <ChoiceField
      label={label}
      fieldId={`${item.id}-${id}`}
      empty={null}
      choices={choices}
      value={item[id]}
      onChange={(value) => chooseAgain(id, value)}
    />
  );
  // What the short dates leave possible: the year and the day, or all three.
  const howMany = found ? found.yearAnswers.length : yearAsked(item);
  const isPossible = (order) =>
    howMany > 0 ? order !== 'mdy' || howMany === 3 : order !== 'ymd';
  const orders = Object.fromEntries(
    Object.entries(ORDERS).filter(
      ([order]) =>
        order === item.order ||
        isPossible(order) ||
        (!found && item.order === 'ymd'),
    ),
  );
  const summary =
    Number(item.total) > 0
      ? `${many(Number(item.total), what)}${values ? '' : `, ${LAST}`}`
      : undefined;
  return (
    <ResultBox heading="The column" startsOpen={startsOpen} summary={summary}>
      <div className={styles.tables} data-fields>
        <Values item={item} values={values} isPasted={isPasted} take={take} />
        {isPasted && (
          <div className={styles.two}>
            <ChoiceField
              label="These are"
              fieldId={`${item.id}-kind`}
              choices={sheet.fields.kind.choices}
              value={item.kind}
              onChange={chooseKind}
            />
            {isDate &&
              item.serial &&
              choice('serial', 'Numbers such as 45000', {
                yes: 'Are dates',
                no: 'Stay as they are',
              })}
            {isDate &&
              item.orderFrom === 'answer' &&
              choice('order', 'What comes first', orders)}
            {item.kind === 'number' &&
              item.markFrom === 'answer' &&
              choice('mark', `The ${sign} is for`, {
                [other]: 'Thousands',
                [sign]: 'Decimals',
              })}
            {isDate &&
              item.years &&
              choice('years', 'Years of two digits', {
                1900: 'Up to 29 in the 2000s, and the rest in the 1900s',
                2000: 'All in the 2000s',
              })}
          </div>
        )}
        {question && (
          <Question
            key={question.id}
            item={item}
            question={question}
            answer={answer}
          />
        )}
      </div>
    </ResultBox>
  );
}
