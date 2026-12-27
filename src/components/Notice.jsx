import { useLayoutEffect, useRef } from 'react';
import { focusPage } from '../lib/focusPage.js';
import { isTyping } from '../lib/isTyping.js';
import styles from './Notice.module.css';

// A problem or question the visitor needs to see. children: Buttons, if any.
// isQuestion: it asks something, and nothing went wrong.
// takeFocus: for an answer to something the visitor just did, so it scrolls
// into view and its buttons are next.
export default function Notice({
  message,
  takeFocus = false,
  isQuestion,
  children,
}) {
  const ref = useRef(null);

  // A button here can make the notice go away, so focus moves to the page.
  useLayoutEffect(() => {
    const box = ref.current;
    // Someone can start to type between the press and this message.
    if (takeFocus && !isTyping()) box.focus();
    return () => {
      if (box.contains(document.activeElement)) focusPage();
    };
  }, [takeFocus]);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`${styles.notice} ${isQuestion ? styles.question : ''}`}
      data-on-ground
    >
      <p role="alert" className={styles.message}>
        {message}
      </p>
      {children && <div className={styles.buttons}>{children}</div>}
    </div>
  );
}
