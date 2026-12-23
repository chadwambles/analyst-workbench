import Button from './Button.jsx';
import styles from './Callout.module.css';

// The one thing still missing, with a button that starts it.
// pill is optional: a Pill with the kind it is about.
export default function Callout({ label, pill, message, action, onAction }) {
  return (
    <section className={styles.callout} aria-label={label} data-surface="dark">
      {pill}
      <p className={styles.message}>{message}</p>
      <Button variant="highlight" onClick={onAction}>
        {action}
      </Button>
    </section>
  );
}
