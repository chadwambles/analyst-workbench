import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import styles from './CheckList.module.css';

// R7. checks: from listChecks. onCopy gets the check to copy the query of.
export default function CheckList({ checks, onCopy }) {
  return (
    <ResultBox
      heading="Checks"
      hint="Copy a query to see the wrong rows of one check."
    >
      <ol className={styles.list}>
        {checks.map((check) => (
          <li key={check.id} className={styles.check}>
            <span className={styles.words}>{check.words}</span>
            {/* There are no wrong rows in a table without rows. */}
            {check.kind !== 'rows' && (
              <Button
                variant="small"
                aria-label={`Copy query, ${check.words}`}
                onClick={() => onCopy(check)}
              >
                Copy query
              </Button>
            )}
          </li>
        ))}
      </ol>
    </ResultBox>
  );
}
