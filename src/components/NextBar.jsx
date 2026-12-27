import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router';
import Button from './Button.jsx';
import styles from './NextBar.module.css';
import Sign from './Sign.jsx';

export function Counts({ counts }) {
  return (
    <ul className={styles.counts} aria-label="Counts">
      {counts.map(({ id, count, words }) => (
        <li key={id}>
          <span>{count}</span> {words}
        </li>
      ))}
    </ul>
  );
}

// The line at the bottom of an item: the one thing still missing, with a button that
// starts it, or its status when nothing is.
// next: { message, action }, or null. status, ready: of the item.
// counts: [{ id, count, words }]. guide: the address of the tool's guide.
export default function NextBar({
  next,
  onNext,
  status,
  ready = true,
  counts,
  guide,
}) {
  const barRef = useRef(null);

  // Says how tall it is, for the Toast and for what gets the focus.
  useLayoutEffect(() => {
    const bar = barRef.current;
    const { style } = document.documentElement;
    const measure = () =>
      style.setProperty('--foot', `${Math.ceil(bar.offsetHeight)}px`);
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(bar);
    return () => {
      watcher.disconnect();
      style.removeProperty('--foot');
    };
  }, []);

  return (
    <div ref={barRef} className={styles.bar} data-over-page data-next>
      {next ? (
        <section className={styles.next} aria-label="What is missing">
          <div className={styles.words}>
            <Sign name="dot" />
            <p className={styles.message}>{next.message}</p>
          </div>
          <Button onClick={onNext}>{next.action}</Button>
        </section>
      ) : (
        <p className={styles.next}>
          <span className={styles.words}>
            <Sign name={ready ? 'check' : 'dot'} />
            <span className={styles.message}>{status}</span>
          </span>
        </p>
      )}
      <div className={styles.rest}>
        <span className={styles.privacy}>Your work stays on this device</span>
        <Counts counts={counts} />
        {guide && (
          <Link to={guide} className={styles.guide}>
            Read the guide
          </Link>
        )}
      </div>
    </div>
  );
}
