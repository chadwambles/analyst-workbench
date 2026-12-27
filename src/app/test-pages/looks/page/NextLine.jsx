import Press from './Press.jsx';
import Status from './Status.jsx';
import styles from './NextLine.module.css';

// The one line about the whole item: what is missing, or that it is ready, and the
// counts. onGo: null when the button is at the end of the rows.
export default function NextLine({ work, isFilled, onGo }) {
  const { next, status, ready, counts } = work;
  return (
    <div className={styles.next}>
      <div className={styles.message}>
        <Status isReady={ready}>
          <span className={next ? styles.words : ''}>
            {next ? next.message : `${status}.`}
          </span>
        </Status>
        {next && onGo && (
          <Press isFilled={isFilled} className={styles.go} onClick={onGo}>
            {next.action}
          </Press>
        )}
      </div>
      <p className={styles.counts}>
        {counts.map(({ count, words }) => `${count} ${words}`).join(', ')}
      </p>
    </div>
  );
}
