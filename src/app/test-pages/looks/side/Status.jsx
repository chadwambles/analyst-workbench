import styles from './Status.module.css';

// Small drawings, with the words beside them.
export const Hollow = () => (
  <svg className={styles.sign} viewBox="0 0 12 12" aria-hidden="true">
    <circle cx="6" cy="6" r="3.5" />
  </svg>
);

export const Dots = () => (
  <svg className={styles.dots} viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="3" cy="8" r="1.4" />
    <circle cx="8" cy="8" r="1.4" />
    <circle cx="13" cy="8" r="1.4" />
  </svg>
);

const Check = () => (
  <svg className={styles.sign} viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2 6.5 4.8 9.2 10 3.2" />
  </svg>
);

export default function Status({ isReady, children }) {
  return (
    <span className={styles.status}>
      {isReady ? <Check /> : <Hollow />}
      <span>{children}</span>
    </span>
  );
}
