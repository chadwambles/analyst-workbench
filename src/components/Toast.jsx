import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Button from './Button.jsx';
import styles from './Toast.module.css';

function ToastBox({ message, action, onAction, onClose, duration }) {
  const left = useRef(duration);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;

  // The countdown waits while the visitor is on the bar.
  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = setTimeout(onClose, left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [paused, onClose]);

  return (
    <div
      className={styles.box}
      data-surface="dark"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <p>{message}</p>
      <Button variant="highlight" onClick={onAction}>
        {action}
      </Button>
    </div>
  );
}

// Says what just happened, with one button, and goes away by itself.
// toast: null or { id, message, action, onAction }. A new id starts the time
// again. ref: the area, to focus when the pressed button is about to go away.
export default function Toast({ ref, toast, onClose, duration = 8000 }) {
  const wasOpen = useRef(false);

  // Focus moves to the page when the bar goes away with focus in it.
  useLayoutEffect(() => {
    const active = document.activeElement;
    const lost = active === document.body || active === ref.current;
    if (wasOpen.current && !toast && lost) {
      document.querySelector('main')?.focus({ preventScroll: true });
    }
    wasOpen.current = Boolean(toast);
  }, [toast, ref]);

  return (
    <div ref={ref} role="status" tabIndex={-1} className={styles.area}>
      {toast && (
        <ToastBox
          key={toast.id}
          message={toast.message}
          action={toast.action}
          onAction={toast.onAction}
          onClose={onClose}
          duration={duration}
        />
      )}
    </div>
  );
}
