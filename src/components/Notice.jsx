import { useLayoutEffect, useRef } from 'react';
import styles from './Notice.module.css';

// A problem or question the visitor needs to see. children: white Buttons, if any.
// takeFocus: for an answer to something the visitor just did, so it scrolls
// into view and its buttons are next.
export default function Notice({ message, takeFocus = false, children }) {
  const ref = useRef(null);

  // A button here can make the notice go away, so focus moves to the page.
  useLayoutEffect(() => {
    const box = ref.current;
    if (takeFocus) box.focus();
    return () => {
      if (box.contains(document.activeElement)) box.closest('main')?.focus();
    };
  }, [takeFocus]);

  return (
    <div ref={ref} tabIndex={-1} className={styles.notice}>
      <p role="alert" className={styles.message}>
        {message}
      </p>
      {children && <div className={styles.buttons}>{children}</div>}
    </div>
  );
}
