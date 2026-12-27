import { useReportFound } from './foundRows.js';
import styles from './FoundList.module.css';

// What a tool found in the rows of a table, inside a ResultBox. name: what the
// list is called. rows: [{ id, number, above, words, lines, keep }]. words: what
// the row says, as text or with FoundMark in it. above: a small line over it.
// fine: [text], what is right about it. lines: [text], what was found. keep: the
// reason it can stay, or ''. kept: the word in front of that.
export default function FoundList({ name, rows, kept = 'Kept' }) {
  // One with a reason to keep it needs no attention.
  useReportFound(
    rows
      .filter(({ lines, keep = '' }) => lines.length > 0 && keep.trim() === '')
      .map(({ id }) => id),
  );
  return (
    <ul className={styles.list} aria-label={name}>
      {rows.map(({ id, number, above, words, fine = [], lines, keep = '' }) => {
        const reason = keep.trim();
        return (
          <li key={id} className={styles.row}>
            <span className={styles.number}>{number}</span>
            <div className={styles.about}>
              {above && <p className={styles.reference}>{above}</p>}
              <p>{words}</p>
              {fine.map((line, index) => (
                <p key={index}>{line}</p>
              ))}
              {lines.map((line, index) => (
                <p key={index} className={reason ? styles.closed : styles.open}>
                  {line}
                </p>
              ))}
              {reason && (
                <p>
                  {kept}: {reason}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// The words that were found.
export function FoundMark({ children }) {
  return <mark className={styles.mark}>{children}</mark>;
}
