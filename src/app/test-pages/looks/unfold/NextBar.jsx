import { Link } from 'react-router';
import { StatusMark } from './Marks.jsx';
import styles from './NextBar.module.css';
import parts from './parts.module.css';

// The bar along the bottom: the one next step, the counts and the guide. It grows
// upward, so nothing moves. onGo gets where the step leads, see tools.js.
export default function NextBar({ ref, work, toolId, onGo }) {
  const { next, ready, status, counts, rows } = work;
  // An empty item has that same button where the first row will be.
  const isThere = next?.goTo.add && rows.length === 0;
  return (
    <div ref={ref} className={styles.bar}>
      <section className={styles.next} aria-label="What is missing">
        <StatusMark ready={ready} />
        <p>{next ? next.message : status}</p>
        {next && !isThere && (
          <button
            type="button"
            className={parts.filled}
            onClick={() => onGo(next.goTo)}
          >
            {next.action}
          </button>
        )}
      </section>
      <div className={styles.end}>
        <ul className={styles.counts} aria-label="Counts">
          {counts.map(({ id, count, words }) => (
            <li key={id}>
              {count} {words}
            </li>
          ))}
        </ul>
        <Link to={`/tools/${toolId}/guide`} className={parts.link}>
          Read the guide
        </Link>
      </div>
    </div>
  );
}
