import ResultBox from '../../components/ResultBox.jsx';
import { findingsOf, isKept } from './findings.js';
import styles from './Found.module.css';
import { isSettled } from './logic.js';

// What was found in the join. Rule R14 in specs/join-checker.md.
export default function Found({ item }) {
  const found = findingsOf(item);
  if (found.length === 0 && !isSettled(item)) return null;
  return (
    <ResultBox heading="What was found">
      {found.length === 0 ? (
        <p>
          No problems found. Run the SQL below to check that your answers are
          right.
        </p>
      ) : (
        <>
          <ul className={`${styles.lines} ${isKept(item) ? styles.kept : ''}`}>
            {found.map(({ kind, line }) => (
              <li key={kind}>{line}</li>
            ))}
          </ul>
          {isKept(item) && <p>{`Kept: ${item.keep.trim()}`}</p>}
        </>
      )}
    </ResultBox>
  );
}
