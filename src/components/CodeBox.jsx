import { useId, useLayoutEffect, useRef, useState } from 'react';
import Button from './Button.jsx';
import styles from './CodeBox.module.css';

// Code to copy, such as SQL, in a box that scrolls. text is null while there is
// nothing to copy yet. Say beside it what is missing. wraps: a long line goes on under
// itself. isRepeated: one of several like it, with a smaller button. actionName: what that
// button is called for who can't see which box it is in. Without onCopy there is no button.
// isWords: it is no code, but words.
export default function CodeBox({
  heading,
  about,
  action,
  actionName,
  text,
  wraps,
  isRepeated,
  isWords,
  onCopy,
}) {
  const headingId = useId();
  const boxRef = useRef(null);
  // One that wraps can still be taller than its box.
  const [isTall, setIsTall] = useState(false);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || !wraps) return undefined;
    const measure = () => setIsTall(box.scrollHeight > box.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, [text, wraps]);
  return (
    <div className={styles.code}>
      <div className={styles.top}>
        <div>
          <h3 id={headingId} className={styles.heading}>
            {heading}
          </h3>
          {about && <p className={styles.about}>{about}</p>}
        </div>
        {onCopy && (
          <Button
            variant={isRepeated ? 'small' : 'quiet'}
            aria-label={actionName}
            disabled={text === null}
            onClick={onCopy}
          >
            {action}
          </Button>
        )}
      </div>
      {text !== null && (
        // The keyboard has to reach the box to scroll it.
        <pre
          ref={boxRef}
          className={`${styles.text} ${wraps ? styles.wraps : ''} ${isWords ? styles.isWords : ''}`}
          {...((!wraps || isTall) && {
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
