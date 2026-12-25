import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { resultOf, resultText } from './result.js';
import styles from './Result.module.css';

// What is open, and what was decided. Rule R10 in specs/go-no-go.md.
export default function Result({ item, copy }) {
  if (item.conditions.length === 0) return null;
  const { line, more, back, lists } = resultOf(item);
  return (
    <ResultBox
      heading="The result"
      note={'The tool shows what is open. You and your team decide.'}
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(resultText(item), 'result')}
        >
          Copy result
        </Button>
      }
    >
      <p className={styles.line}>{line}</p>
      {[...more, ...back].map((words) => (
        <p key={words}>{words}</p>
      ))}
      {lists.map(({ heading, rows }) => (
        <div key={heading} className={styles.list}>
          <h3 className={styles.heading}>{heading}</h3>
          <ul className={styles.rows} aria-label={heading}>
            {rows.map(({ id, number, words }) => (
              <li key={id}>
                {number}. {words}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </ResultBox>
  );
}
