import styles from './CountBar.module.css';

// Goes in a Panel footer. counts: [{ id, count, words }]
export default function CountBar({ counts }) {
  return (
    <ul className={styles.counts} aria-label="Counts">
      {counts.map(({ id, count, words }) => (
        <li key={id}>
          <strong className={styles.number}>{count}</strong> {words}
        </li>
      ))}
    </ul>
  );
}
