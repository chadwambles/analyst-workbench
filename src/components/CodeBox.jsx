import { useId } from 'react';
import Button from './Button.jsx';
import styles from './CodeBox.module.css';

// Code to copy, such as SQL, in a box that scrolls. text is null while there is
// nothing to copy yet. Say beside it what is missing.
export default function CodeBox({ heading, about, action, text, onCopy }) {
  const headingId = useId();
  return (
    <div className={styles.code}>
      <div className={styles.top}>
        <div>
          <h3 id={headingId} className={styles.heading}>
            {heading}
          </h3>
          <p className={styles.about}>{about}</p>
        </div>
        <Button variant="quiet" disabled={text === null} onClick={onCopy}>
          {action}
        </Button>
      </div>
      {text !== null && (
        // The keyboard has to reach the box to scroll it.
        <pre
          className={styles.text}
          role="region"
          aria-labelledby={headingId}
          tabIndex={0}
        >
          {text}
        </pre>
      )}
    </div>
  );
}
