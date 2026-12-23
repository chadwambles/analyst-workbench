import Button from '../../components/Button.jsx';
import styles from './CheckList.module.css';

// R7. checks: from listChecks. onCopy gets the check to copy the query of.
export default function CheckList({ checks, onCopy }) {
  return (
    <section className={styles.checks} aria-label="Checks">
      <h2 className={styles.heading}>Checks</h2>
      <p className={styles.hint}>
        Copy a query to see the wrong rows of one check.
      </p>
      <ol className={styles.list}>
        {checks.map((check) => (
          <li key={check.id} className={styles.check}>
            <span className={styles.words}>{check.words}</span>
            {/* There are no wrong rows in a table without rows. */}
            {check.kind !== 'rows' && (
              <Button
                variant="quiet"
                aria-label={`Copy query, ${check.words}`}
                onClick={() => onCopy(check)}
              >
                Copy query
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
