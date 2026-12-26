import { useId, useRef, useState } from 'react';
import {
  goneFrom,
  MOST_LETTERS,
  MOST_LINES,
  toLines,
  toText,
  withText,
} from './lines.js';
import styles from './QueryChecker.module.css';

const EXAMPLE = `SELECT city, COUNT(*)
FROM customers
WHERE joined_on BETWEEN '2027-05-01' AND '2027-05-31'
GROUP BY city`;
const TOO_LONG = `That's too long. The limit is ${MOST_LINES} lines of ${MOST_LETTERS.toLocaleString('en-US')} characters. Check one query at a time.`;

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

// R7. The box holds the text as it was typed, because the lines leave out the spaces
// at their end.
export default function QueryBox({ item: query, change }) {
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
      goneRef.current,
    );
    setIsTooLong(next === null);
    if (!next) return;
    goneRef.current = goneFrom(query, next, goneRef.current);
    setTyped(text);
    change((own) => ({ ...own, lines: next.lines }));
  }
  return (
    <section className={styles.box} aria-label="The query">
      <h2 className={styles.heading}>The query</h2>
      <p className={styles.note}>Line numbers match the query you paste.</p>
      <div className={styles.field}>
        <label htmlFor={boxId} className={styles.label}>
          Query
        </label>
        <textarea
          id={boxId}
          data-field-id={`${query.id}-query`}
          className={styles.query}
          rows={12}
          value={value}
          placeholder={EXAMPLE}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          aria-describedby={isTooLong ? `${problemId} ${noteId}` : noteId}
          onChange={handleChange}
          // From here on it shows the lines as they are kept.
          onBlur={() => setTyped('')}
        />
      </div>
      {isTooLong && (
        <p id={problemId} role="alert" className={styles.problem}>
          {TOO_LONG}
        </p>
      )}
      <p id={noteId} className={styles.note}>
        It stays in this browser, and is never run.
      </p>
    </section>
  );
}
