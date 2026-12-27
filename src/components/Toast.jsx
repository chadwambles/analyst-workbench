import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Button from './Button.jsx';
import { focusPage } from '../lib/focusPage.js';
import { useShell } from './shellState.js';
import styles from './Toast.module.css';

const isTyping = (element) =>
  element.matches('input:not([type="checkbox"]), textarea');

function ToastBox({ id, message, action, onAction, onClose, duration }) {
  const left = useRef(duration);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;

  // The countdown waits while the visitor is on the bar.
  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = setTimeout(() => onClose(id), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [paused, onClose, id]);

  // Ctrl+Z or Cmd+Z presses the button, except where it undoes typing.
  useEffect(() => {
    if (!action) return;
    function handleKeyDown(event) {
      const { key, ctrlKey, metaKey, shiftKey, altKey, target } = event;
      if (key.toLowerCase() !== 'z' || !(ctrlKey || metaKey)) return;
      if (shiftKey || altKey || isTyping(target)) return;
      event.preventDefault();
      onAction();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [action, onAction]);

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
      {action && (
        <Button variant="quiet" once onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  );
}

// Says what just happened, and goes away by itself.
// toasts: [{ id, message, action, onAction }], the newest last. The button is
// optional. A new id starts the time again. onClose gets the id. ref: the area, to focus when the pressed button is about to go away.
// What the shell has to say comes first, on every page with a Toast.
export default function Toast({ ref, toasts: own, onClose, duration = 8000 }) {
  const { note, closeNote } = useShell();
  const toasts = note && !note.isProblem ? [note, ...own] : own;
  const lastCount = useRef(0);
  const count = toasts.length;

  // Focus moves to the page when the bar goes away with focus in it.
  useLayoutEffect(() => {
    const active = document.activeElement;
    const lost =
      active === document.body || (count === 0 && active === ref.current);
    if (count < lastCount.current && lost) {
      focusPage();
    }
    lastCount.current = count;
  }, [count, ref]);

  return (
    <div
      ref={ref}
      role="status"
      tabIndex={-1}
      className={styles.area}
      data-over-page
    >
      {toasts.map((toast) => (
        <ToastBox
          key={toast.id}
          id={toast.id}
          message={toast.message}
          action={toast.action}
          onAction={toast.onAction}
          onClose={toast === note ? closeNote : onClose}
          duration={duration}
        />
      ))}
    </div>
  );
}
