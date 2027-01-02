import { useId, useRef, useState } from 'react';
import styles from './AddSeveral.module.css';
import Button from './Button.jsx';
import Notice from './Notice.jsx';

// A box to paste a list or a few spreadsheet columns into. hint: what can go in
// it. action: the words on its button. isPrivate: see GrowingField. onAdd gets the text and returns a problem in words, or null when the rows were added.
export default function AddSeveral({
  items,
  hint,
  text,
  takeFocus,
  isPrivate,
  action = `Add these ${items}`,
  onChange,
  onAdd,
  onCancel,
}) {
  // The number makes the same problem a new message each time.
  const [problem, setProblem] = useState({ number: 0, message: null });
  const boxRef = useRef(null);
  const boxId = useId();
  const hintId = useId();

  function handleAdd() {
    const message = onAdd(text);
    if (!message) return;
    setProblem(({ number }) => ({ number: number + 1, message }));
    boxRef.current.focus();
  }

  return (
    <div className={styles.box}>
      <label htmlFor={boxId} className={styles.label}>
        Paste {items}, one per line
      </label>
      <p id={hintId} className={styles.hint}>
        {hint}
      </p>
      <textarea
        ref={boxRef}
        id={boxId}
        aria-describedby={hintId}
        className={styles.text}
        rows={5}
        spellCheck={isPrivate ? false : undefined}
        // Without it, Chrome and Edge write what is in here to a file of their own.
        autoComplete="off"
        data-paste
        autoFocus={takeFocus}
        value={text}
        // The browser scrolls to the cursor, which can leave the rest cut off.
        onFocus={(event) =>
          event.currentTarget.scrollIntoView({ block: 'nearest' })
        }
        onChange={(event) => onChange(event.target.value)}
      />
      {problem.message && (
        <Notice key={problem.number} message={problem.message} />
      )}
      <div className={styles.buttons}>
        <Button variant="quiet" onClick={handleAdd}>
          {action}
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
