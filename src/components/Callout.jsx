import Button from './Button.jsx';
import styles from './Callout.module.css';
import Pill from './Pill.jsx';

// The one thing still missing, with a button that starts it.
// kind is optional: allow, refuse or edge.
export default function Callout({ label, kind, message, action, onAction }) {
  return (
    <section className={styles.callout} aria-label={label} data-surface="dark">
      {kind && <Pill kind={kind} />}
      <p className={styles.message}>{message}</p>
      <Button variant="highlight" onClick={onAction}>
        {action}
      </Button>
    </section>
  );
}
