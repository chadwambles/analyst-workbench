import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from './Menu.module.css';
import parts from './parts.module.css';

const STEPS = { ArrowDown: 1, ArrowUp: -1 };

// A button that opens a plain list of things to do. name: what the button is
// called when its words don't say it, as with "...". choices: [{ words, onPick }].
export default function Menu({ children, name, choices }) {
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef(null);
  const buttonRef = useRef(null);

  // Goes when the visitor goes elsewhere, so only one is ever open.
  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = ({ target, type }) => {
      // In Safari a press on a button gives the focus to the page around it.
      if (type === 'focusin' && target.contains(boxRef.current)) return;
      if (!boxRef.current.contains(target)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [isOpen]);

  const items = () => [...boxRef.current.querySelectorAll('[role=menuitem]')];
  function open(place) {
    flushSync(() => setIsOpen(true));
    items().at(place).focus();
  }
  function close() {
    flushSync(() => setIsOpen(false));
    buttonRef.current.focus();
  }

  function pressKey(event) {
    const { key } = event;
    if (key === 'Escape' && isOpen) {
      event.stopPropagation();
      return close();
    }
    const all = isOpen ? items() : [];
    const last = all.length - 1;
    const at = all.indexOf(document.activeElement);
    let to;
    if (key in STEPS) {
      event.preventDefault();
      if (!isOpen) return open(key === 'ArrowDown' ? 0 : -1);
      to = at + STEPS[key];
      if (to > last) to = 0;
      if (to < 0) to = last;
    }
    if (isOpen && key === 'Home') to = 0;
    if (isOpen && key === 'End') to = last;
    if (to === undefined) return undefined;
    event.preventDefault();
    return all[to].focus();
  }

  return (
    <div ref={boxRef} className={styles.box} onKeyDown={pressKey}>
      <button
        ref={buttonRef}
        type="button"
        className={parts.button}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={name}
        onClick={() => (isOpen ? close() : open(0))}
      >
        {children}
      </button>
      {isOpen && (
        <div role="menu" aria-label={name ?? children} className={styles.list}>
          {choices.map(({ words, onPick }) => (
            <button
              key={words}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={styles.choice}
              onClick={() => {
                close();
                onPick();
              }}
            >
              {words}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
