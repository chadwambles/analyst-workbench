import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from './AddSeveral.module.css';
import parts from './parts.module.css';

// "Add a risk" and "Add several at once", which opens a box to paste a list into.
// isFirst: there is no row yet, so adding one is the next thing to do. problem: why
// no more can be added. onAdd returns a problem in words, or null.
export default function AddSeveral({
  words,
  hint,
  isFirst,
  problem: full,
  onAddOne,
  onAdd,
}) {
  const [text, setText] = useState(null);
  const [problem, setProblem] = useState(null);
  const buttonRef = useRef(null);
  const boxRef = useRef(null);
  const boxId = useId();
  const isOpen = text !== null;

  function open() {
    if (!isOpen) flushSync(() => setText(''));
    boxRef.current.focus();
  }
  function close() {
    setText(null);
    setProblem(null);
    buttonRef.current.focus();
  }
  function add() {
    const found = onAdd(text);
    if (!found) return close();
    setProblem(found);
    return boxRef.current.focus();
  }

  return (
    <div className={styles.add}>
      <div className={styles.line}>
        <button
          type="button"
          data-add
          className={isFirst ? parts.filled : `${parts.button} ${styles.start}`}
          disabled={Boolean(full)}
          onClick={onAddOne}
        >
          Add a {words.row}
        </button>
        <button
          ref={buttonRef}
          type="button"
          className={parts.button}
          aria-expanded={isOpen}
          onClick={open}
        >
          Add several at once
        </button>
      </div>
      {full && <p className={parts.problem}>Problem: {full}</p>}
      {isOpen && (
        <div
          className={styles.box}
          onKeyDown={({ key }) => key === 'Escape' && text === '' && close()}
        >
          <label htmlFor={boxId} className={styles.label}>
            Paste {words.rows}, one per line
          </label>
          <p id={`${boxId}-hint`} className={parts.small}>
            {hint}
          </p>
          <textarea
            ref={boxRef}
            id={boxId}
            aria-describedby={`${boxId}-hint`}
            className={styles.text}
            rows={5}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          {problem && (
            <p role="alert" className={parts.problem}>
              Problem: {problem}
            </p>
          )}
          <div className={styles.line}>
            <button
              type="button"
              className={`${parts.button} ${styles.start}`}
              onClick={add}
            >
              Add these {words.rows}
            </button>
            <button type="button" className={parts.button} onClick={close}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
