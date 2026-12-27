import { Link } from 'react-router';
import styles from './SampleNote.module.css';

// Sits above a tool that is filled with samples. items: what the tool holds,
// such as "stories". own: the address of the visitor's own work.
export default function SampleNote({ items, own }) {
  return (
    <p className={styles.note}>
      These are sample {items}. Change anything you like. Your own {items} are
      kept separately.{' '}
      <Link to={own} onClick={() => window.scrollTo(0, 0)}>
        Go to your own {items}
      </Link>
    </p>
  );
}
