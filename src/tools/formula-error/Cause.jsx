import { useId } from 'react';
import Button from '../../components/Button.jsx';
import { TextField } from '../../components/FormField.jsx';
import Sign from '../../components/Sign.jsx';
import styles from './FormulaErrors.module.css';
import { sheet } from './logic.js';
import Words from './Words.jsx';

const SAW = 'What you saw';
const { limit } = sheet.tables.checks.parts.note;

// "Make them..." becomes "make them...", and TEXT and =LEN(A2) stay as they are.
const small = (words) =>
  words.replace(/^[A-Z](?=[a-z']* )/, (letter) => letter.toLowerCase());

// One likely cause: a line that opens what to check. isNext: it is the one to check now.
// isJustNot: it just got "Not this", and what the visitor saw can still be written down.
export default function Cause({
  cause: { name, check, fix, marks, answer },
  fieldId,
  place,
  isNext,
  isOpen,
  isJustNot,
  isMarked,
  onFold,
  onMark,
  onAnswer,
  onNote,
  onUndo,
  onOpenNote,
}) {
  const bodyId = useId();
  const checkId = useId();
  const is = answer?.result;
  const saw = () => (
    <div className={styles.saw} data-fields>
      <TextField
        fieldId={fieldId}
        label={SAW}
        name={`${SAW}, ${name}`}
        prompt="such as: Ctrl+F finds it"
        limit={limit}
        value={answer.note}
        onChange={onNote}
      />
      <Button
        variant="small"
        once
        aria-label={`Undo this answer, ${name}`}
        onClick={onUndo}
      >
        Undo this answer
      </Button>
    </div>
  );
  const kind = { yes: styles.yes, no: styles.no }[is] ?? '';
  return (
    <li
      className={`${styles.cause} ${kind} ${isNext ? styles.next : ''}`}
      data-whole
    >
      <button
        type="button"
        className={styles.line}
        data-fold
        data-place={place}
        aria-expanded={isOpen}
        aria-controls={isOpen ? bodyId : undefined}
        aria-describedby={isOpen ? checkId : undefined}
        onClick={onFold}
      >
        <Sign name="arrow" isOpen={isOpen} />
        <span className={styles.name}>{name}</span>
        {is && ' '}
        {is && (
          <span className={styles.result}>
            {is === 'yes' && <Sign name="check" />}
            <span>{is === 'yes' ? 'This was it' : 'Not this'}</span>
          </span>
        )}
      </button>
      {isOpen && (
        <div id={bodyId} className={styles.body}>
          {/* The button does the same for the keyboard. Selected words stay selected. */}
          <div
            className={styles.words}
            onClick={() => {
              if (marks.length > 0 && String(window.getSelection()) === '')
                onMark();
            }}
          >
            <p id={checkId} className={styles.check}>
              <Words>{check}</Words>
            </p>
            {fix && (
              <p className={styles.fix}>
                <Words>{`To fix it: ${small(fix)}`}</Words>
              </p>
            )}
          </div>
          {is ? (
            saw()
          ) : (
            <div className={styles.press}>
              <Button
                variant="quiet"
                once
                aria-label={`This is it, ${name}`}
                onClick={() => onAnswer('yes')}
              >
                This is it
              </Button>
              <Button
                variant="quiet"
                once
                aria-label={`Not this, ${name}`}
                onClick={() => onAnswer('no')}
              >
                Not this
              </Button>
              {marks.length > 0 && (
                <Button
                  variant="small"
                  aria-label={`Show in the formula, ${name}`}
                  aria-pressed={isMarked}
                  onClick={onMark}
                >
                  Show in the formula
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {/* Without an answer when a backup took its place. */}
      {!isOpen && isJustNot && answer && (
        <div className={styles.body}>{saw()}</div>
      )}
      {!isOpen && !isJustNot && answer?.note && (
        // The line above does the same for the keyboard.
        <p className={styles.note} onClick={onOpenNote}>
          {SAW}: {answer.note}
        </p>
      )}
    </li>
  );
}
