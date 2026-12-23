import { useId, useState } from 'react';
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
  const [problem, setProblem] = useState(null);
  const boxId = useId();
  const hintId = useId();

  return (
    <div className={styles.box}>
      <label htmlFor={boxId} className={styles.label}>
        Paste {items}, one on each line
      </label>
      <p id={hintId} className={styles.hint}>
        From a spreadsheet, copy up to three columns in this order: {columns}.
      </p>
      <textarea
        id={boxId}
        aria-describedby={hintId}
        className={styles.text}
        rows={5}
        data-paste
        autoFocus={takeFocus}
        value={text}
        onChange={(event) => onChange(event.target.value)}
      />
      {problem && <Notice message={problem} />}
      <div className={styles.buttons}>
        <Button onClick={() => setProblem(onAdd(text))}>
          Add these {items}
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
