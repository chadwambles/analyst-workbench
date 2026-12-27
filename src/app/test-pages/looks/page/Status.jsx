import styles from './Status.module.css';

// A hollow dot for what isn't finished and a check mark for what is, with the words
// that say the same.
export default function Status({ isReady, children }) {
  return (
    <span className={styles.status}>
      <svg
        className={styles.sign}
        viewBox="0 0 12 12"
        width="12"
        height="12"
        aria-hidden="true"
      >
        {isReady ? (
          <path d="M2 6.5 5 9.5 10 3" />
        ) : (
          <circle cx="6" cy="6" r="3.5" />
        )}
      </svg>
      <span>{children}</span>
    </span>
  );
}
