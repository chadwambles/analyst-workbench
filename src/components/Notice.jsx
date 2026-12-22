import { useLayoutEffect, useRef } from 'react';
import styles from './Notice.module.css';

// A problem the visitor needs to know about. children: white Buttons.
export default function Notice({ message, children }) {
  const ref = useRef(null);

  // A button here can make the notice go away, so focus moves to the page.
  useLayoutEffect(() => {
    const box = ref.current;
    return () => {
      if (box.contains(document.activeElement)) box.closest('main')?.focus();
    };
  }, []);

  return (
    <div ref={ref} className={styles.notice}>
      <p role="alert" className={styles.message}>
        {message}
      </p>
      <div className={styles.buttons}>{children}</div>
    </div>
  );
}
