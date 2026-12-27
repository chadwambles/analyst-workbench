import { useEffect, useId, useRef, useState } from 'react';
import Press from './Press.jsx';
import styles from './AddSeveral.module.css';

// A box to paste a list into. onAdd gets the text, and returns what is wrong or null.
export default function AddSeveral({ items, hint, onAdd, onClose }) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState(null);
  const boxRef = useRef(null);
  const id = useId();

  // The buttons move down when it says what is wrong.
  useEffect(() => {
    if (problem)
      boxRef.current.parentElement.scrollIntoView({ block: 'nearest' });
  }, [problem]);

  function add() {
    const reason = onAdd(text);
    if (!reason) return onClose();
    setProblem(reason);
    return boxRef.current.focus();
  }

  return (
    <div
      className={styles.box}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !text) onClose();
      }}
    >
      <label htmlFor={id} className={styles.label}>
        Paste {items}, one per line
      </label>
      <p id={`${id}-hint`} className={styles.hint}>
        {hint}
      </p>
      <textarea
        ref={boxRef}
        id={id}
        className={styles.text}
        aria-describedby={`${id}-hint`}
        aria-invalid={problem ? true : undefined}
        rows={5}
        autoFocus
        value={text}
        onFocus={(event) =>
          event.currentTarget.parentElement.scrollIntoView({ block: 'nearest' })
        }
        onChange={(event) => setText(event.target.value)}
      />
      {problem && (
        <p role="alert" className={styles.problem}>
          Problem: {problem}
        </p>
      )}
      <div className={styles.buttons}>
        <Press onClick={add}>Add these {items}</Press>
        <Press onClick={onClose}>Cancel</Press>
      </div>
    </div>
  );
}
