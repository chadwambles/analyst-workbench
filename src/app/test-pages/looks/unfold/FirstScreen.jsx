import { useState } from 'react';
import styles from './FirstScreen.module.css';
import parts from './parts.module.css';
import { Instructions } from './Results.jsx';
import { toolWords } from './words.js';

// A tool without items, in the words of its EmptyState.
export default function FirstScreen({ work, toolId, onNew, onBringBack }) {
  const { words, skillTask } = work.tool;
  const { empty, skillItem } = toolWords[toolId];
  const { notHere } = work;
  const [hasInstructions, setHasInstructions] = useState(false);
  const more = [
    [`Bring back the sample ${words.items}`, onBringBack],
    [`Import ${words.items}`, () => notHere('Import')],
    ['Restore backup', () => notHere('Restore backup')],
  ];
  return (
    <div className={styles.first}>
      <h1 className={styles.heading}>{empty.heading}</h1>
      <p className={styles.text}>{empty.text}</p>
      <div>
        <button type="button" className={parts.filled} onClick={onNew}>
          Start your first {words.item}
        </button>
      </div>
      <div className={styles.more}>
        {more.map(([name, onClick]) => (
          <button
            key={name}
            type="button"
            className={parts.button}
            onClick={onClick}
          >
            {name}
          </button>
        ))}
        <button
          type="button"
          className={parts.button}
          aria-expanded={hasInstructions}
          onClick={() => setHasInstructions(!hasInstructions)}
        >
          Agent instructions
        </button>
      </div>
      {hasInstructions && (
        <Instructions task={skillTask} item={skillItem} notHere={notHere} />
      )}
    </div>
  );
}
