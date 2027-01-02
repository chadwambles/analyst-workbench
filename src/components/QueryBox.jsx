import { useId, useRef, useState } from 'react';
import {
  goneFrom,
  MOST_LETTERS,
  MOST_LINES,
  toLines,
  toText,
  withText,
} from '../lib/sql/lines.js';
import CodeLines from './CodeLines.jsx';
import styles from './QueryBox.module.css';

const TOO_LONG = `That's too long. The limit is ${MOST_LINES} lines of ${MOST_LETTERS.toLocaleString('en-US')} characters.`;

const isSameText = (typed, lines) => {
  const mine = toLines(typed) ?? [];
  return (
    mine.length === lines.length &&
    mine.every(
      ({ text, indent }, index) =>
        text === lines[index].text && indent === lines[index].indent,
    )
  );
};

// Where a query is pasted, for a tool whose items have lines. It holds the text as it
// was typed, because the lines leave out the spaces at their end. example: what it
// shows while it is empty. advice: what to do about a query that is too long.
// hasReasons: whether each line can have a reason, in "why".
// isNumbered: with the number of each line beside it. marked, warn and boxRef are for
// CodeLines then, and foot takes the place of the line under the box.
export default function QueryBox({
  item: query,
  change,
  example,
  advice,
  hasReasons = false,
  isNumbered = false,
  marked,
  warn,
  boxRef,
  foot,
}) {
  const [typed, setTyped] = useState('');
  const [isTooLong, setIsTooLong] = useState(false);
  const goneRef = useRef([]);
  const boxId = useId();
  const noteId = useId();
  const problemId = useId();
  const value = isSameText(typed, query.lines) ? typed : toText(query.lines);
  function handleChange({ target }) {
    const text = target.value;
    const next = withText(
      query,
      text,
      () => crypto.randomUUID(),
      hasReasons ? goneRef.current : null,
    );
    setIsTooLong(next === null);
    if (!next) return;
    if (hasReasons) goneRef.current = goneFrom(query, next, goneRef.current);
    setTyped(text);
    change((own) => ({ ...own, lines: next.lines }));
  }
  const box = (more) => (
    <textarea
      id={boxId}
      data-field-id={`${query.id}-query`}
      value={value}
      placeholder={example}
      spellCheck={false}
      // Without it, Chrome and Edge write what is in here to a file of their own.
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      wrap="off"
      aria-describedby={isTooLong ? `${problemId} ${noteId}` : noteId}
      onChange={handleChange}
      // From here on it shows the lines as they are kept.
      onBlur={() => setTyped('')}
      {...more}
    />
  );
  return (
    <section
      className={`${styles.box} ${isNumbered ? styles.numbered : ''}`}
      aria-label="The query"
    >
      <h2 className={styles.heading}>The query</h2>
      {!isNumbered && (
        <p className={styles.note}>Line numbers match the query you paste.</p>
      )}
      <div className={styles.field}>
        <label htmlFor={boxId} className={styles.label}>
          Query
        </label>
        {isNumbered ? (
          <CodeLines
            count={value.split('\n').length}
            marked={marked}
            warn={warn}
            isTyped
            boxRef={boxRef}
          >
            {box}
          </CodeLines>
        ) : (
          box({ className: styles.query, rows: 12 })
        )}
      </div>
      {isTooLong && (
        <p id={problemId} role="alert" className={styles.problem}>
          {TOO_LONG} {advice}
        </p>
      )}
      {foot}
      <p id={noteId} className={styles.note} hidden={Boolean(foot)}>
        It stays in this browser, and is never run.
      </p>
    </section>
  );
}
