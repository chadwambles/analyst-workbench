import Button from './Button.jsx';
import styles from './SampleNote.module.css';

// Sits above a tool that is filled with samples. items: what the tool holds,
// such as "stories". own: the address of the visitor's own work.
export default function SampleNote({ items, own }) {
  return (
    <div className={styles.note}>
      <p className={styles.message}>
        These are sample {items}. Change anything you like. Your own {items} are
        kept separately.
      </p>
      <Button variant="white" to={own} onClick={() => window.scrollTo(0, 0)}>
        Go to your own {items}
      </Button>
    </div>
  );
}
