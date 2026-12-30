import { useId } from 'react';
import Button from './Button.jsx';
import styles from './CodeBox.module.css';

// Code to copy, such as SQL, in a box that scrolls. text is null while there is
// nothing to copy yet. Say beside it what is missing. wraps: a long line goes on under
// itself. isRepeated: one of several like it, with a smaller button. actionName: what that
// button is called for who can't see which box it is in.
export default function CodeBox({
  heading,
  about,
  action,
  actionName,
  text,
  wraps,
  isRepeated,
  onCopy,
}) {
  const headingId = useId();
  return (
    <div className={styles.code}>
      <div className={styles.top}>
        <div>
          <h3 id={headingId} className={styles.heading}>
            {heading}
          </h3>
          {about && <p className={styles.about}>{about}</p>}
        </div>
        <Button
          variant={isRepeated ? 'small' : 'quiet'}
          aria-label={actionName}
          disabled={text === null}
          onClick={onCopy}
        >
          {action}
        </Button>
      </div>
      {text !== null && (
        // The keyboard has to reach the box to scroll it. One that wraps never scrolls.
        <pre
          className={`${styles.text} ${wraps ? styles.wraps : ''}`}
          {...(!wraps && {
            role: 'region',
            'aria-labelledby': headingId,
            tabIndex: 0,
          })}
        >
          {text}
        </pre>
      )}
    </div>
  );
}
