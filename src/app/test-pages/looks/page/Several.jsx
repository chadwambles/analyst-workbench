import { useId, useRef, useState } from 'react';
import Press from './Press.jsx';
import styles from './Several.module.css';

// Adds one row, or several from a list or a spreadsheet. isOpen: whether the box to
// paste in is there.
export default function Several({ work, isAddFilled, isOpen, onOpen }) {
  const { tool, isFull } = work;
  const { row, rows } = tool.words;
  const [text, setText] = useState('');
  const [problem, setProblem] = useState(null);
  const boxRef = useRef(null);
  const openRef = useRef(null);
  const [boxId, hintId, problemId] = [useId(), useId(), useId()];

  function close() {
    onOpen(false);
    setProblem(null);
    openRef.current.focus();
  }

  function add() {
    const words = work.addSeveral(text);
    setProblem(words);
    if (words) return boxRef.current.focus();
    setText('');
    close();
  }

  return (
    <div className={styles.several}>
      <div className={styles.buttons}>
        <Press
          isFilled={isAddFilled}
          disabled={isFull}
          data-add
          onClick={work.addRow}
        >
          Add {/^[aeiou]/.test(row) ? 'an' : 'a'} {row}
        </Press>
        <Press
          ref={openRef}
          aria-expanded={isOpen}
          onClick={() => (isOpen ? close() : onOpen(true))}
        >
          Add several at once
        </Press>
      </div>
      {isFull && (
        <p className={styles.quiet}>
          {rows === 'steps'
            ? `This map is full. The limit is ${tool.limit} steps. Split the process into two maps.`
            : `This is full. The limit is ${tool.limit} ${rows}.`}
        </p>
      )}
      {isOpen && (
        <div className={styles.paste}>
          <label htmlFor={boxId} className={styles.label}>
            Paste {rows}, one per line
          </label>
          <p id={hintId} className={styles.quiet}>
            {tool.pasteHint}
          </p>
          <textarea
            ref={boxRef}
            id={boxId}
            aria-describedby={`${hintId} ${problemId}`}
            aria-invalid={problem ? true : undefined}
            className={styles.text}
            rows={6}
            autoFocus
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <p
            id={problemId}
            role="status"
            className={problem ? styles.problem : ''}
          >
            {problem && `Problem: ${problem}`}
          </p>
          <div className={styles.buttons}>
            <Press isFilled onClick={add}>
              Add these {rows}
            </Press>
            <Press onClick={close}>Cancel</Press>
          </div>
        </div>
      )}
    </div>
  );
}
