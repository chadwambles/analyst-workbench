import { Link } from 'react-router';
import styles from './CountBar.module.css';

// Goes in a Panel footer. counts: [{ id, count, words }]
// guide: the address of the tool's guide, once it is written.
export default function CountBar({ counts, guide }) {
  return (
    <div className={styles.bar}>
      <ul className={styles.counts} aria-label="Counts">
        {counts.map(({ id, count, words }) => (
          <li key={id}>
            <strong className={styles.number}>
              {count.toLocaleString('en-US')}
            </strong>{' '}
            {words}
          </li>
        ))}
      </ul>
      {guide && (
        <Link to={guide} className={styles.guide}>
          Read the guide
        </Link>
      )}
    </div>
  );
}
