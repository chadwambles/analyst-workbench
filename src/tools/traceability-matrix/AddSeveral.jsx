import { useId, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Notice from '../../components/Notice.jsx';
import styles from './AddSeveral.module.css';

// R6. A box to paste a list or a few spreadsheet columns into. onAdd gets the
// text and returns a problem in words, or null when the rows were added.
export default function AddSeveral({
  items,
  columns,
  text,
  takeFocus,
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
        Paste {items}, one on each line
      </label>
      <p id={hintId} className={styles.hint}>
        From a spreadsheet, copy up to three columns in this order: {columns}.
      </p>
      <textarea
        ref={boxRef}
        id={boxId}
        aria-describedby={hintId}
        className={styles.text}
        rows={5}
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
        <Button onClick={handleAdd}>Add these {items}</Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
