import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import Menu from '../../components/Menu.jsx';
import { wholeWords } from './session.js';
import { HIDE_KINDS, kindOf } from './kinds.js';
import styles from './SafeToPaste.module.css';

function wordsFor(value) {
  const kind = kindOf(value);
  if (value.choice === '') return `${kind}. To choose.`;
  if (value.choice === 'leave') return `${kind}. Left in the text.`;
  return value.word
    ? `${kind}. Becomes ${value.word}.`
    : `${kind}. Gets a made-up word.`;
}

// One line under the box, for where the cursor is: what is marked there, or a way to hide
// what the visitor marked. field: gives the box. onHide({ from, to }, kind).
export default function AtCursor({ text, values, field, onHide, onGoTo }) {
  const [at, setAt] = useState(null);
  useEffect(() => {
    const look = () => {
      const box = field();
      if (!box || document.activeElement !== box) return;
      const { selectionStart: from, selectionEnd: to } = box;
      setAt((old) =>
        old?.from === from && old.to === to ? old : { from, to },
      );
    };
    document.addEventListener('selectionchange', look);
    // Firefox tells it on the field itself.
    document.addEventListener('select', look, true);
    document.addEventListener('keyup', look, true);
    document.addEventListener('mouseup', look, true);
    return () => {
      document.removeEventListener('selectionchange', look);
      document.removeEventListener('select', look, true);
      document.removeEventListener('keyup', look, true);
      document.removeEventListener('mouseup', look, true);
    };
  }, [field]);

  const marked =
    at && at.to > at.from && at.to <= text.length ? wholeWords(text, at) : null;
  const isMarked = marked && marked.to > marked.from;
  // What is marked can be hidden already.
  const value =
    at &&
    values.find(({ places }) =>
      places.some(({ from, to }) =>
        isMarked
          ? from <= marked.from && marked.to <= to
          : from <= at.from && at.from <= to,
      ),
    );
  // A part of what stays in the text can be hidden.
  const canHide =
    !value ||
    value.choice === 'leave' ||
    (value.choice === '' && value.kind === 'name');
  if (isMarked && canHide)
    return (
      <div className={styles.atCursor}>
        <Menu
          label="Hide this too"
          choices={HIDE_KINDS.map(([kind, words]) => ({
            words,
            onPick: () => {
              flushSync(() => onHide(marked, kind));
              const box = field();
              box.focus();
              box.setSelectionRange(marked.from, marked.to);
            },
          }))}
        />
      </div>
    );
  return (
    <div className={styles.atCursor}>
      {value ? (
        <>
          <span>{wordsFor(value)}</span>
          <Button variant="small" onClick={() => onGoTo(value)}>
            Change it
          </Button>
        </>
      ) : (
        <span className={styles.quiet}>
          Mark words in the text to hide them too.
        </span>
      )}
    </div>
  );
}
