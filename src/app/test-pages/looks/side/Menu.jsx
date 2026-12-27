import { useEffect, useRef } from 'react';
import { placeAfter, usePopover } from './hooks.js';
import Press from './Press.jsx';
import Status from './Status.jsx';
import styles from './Menu.module.css';

// A button that opens a plain list. name: what a screen reader says, when words are
// not enough. entries: [{ id, words, status, isReady, isOwn, isCurrent, startsGroup,
// onPress }]. side: the edge of the button that the list lines up with.
export default function Menu({ words, name, entries, side = 'left' }) {
  const { isOpen, boxRef, close, toggle, onKeyDown } = usePopover();
  const listRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const list = listRef.current;
    const first =
      list.querySelector('[aria-current]') ?? list.querySelector('button');
    first.focus();
  }, [isOpen]);

  function walk(event) {
    const buttons = [...listRef.current.querySelectorAll('button')];
    const place = placeAfter(
      event.key,
      buttons.indexOf(event.target),
      buttons.length,
      ['ArrowDown', 'ArrowUp'],
    );
    if (place === null) return;
    event.preventDefault();
    buttons[place].focus();
  }

  return (
    <div ref={boxRef} className={styles.menu} onKeyDown={onKeyDown}>
      <Press aria-expanded={isOpen} aria-label={name} onClick={toggle}>
        {words}
      </Press>
      {isOpen && (
        <ul
          ref={listRef}
          className={`${styles.list} ${styles[side]}`}
          onKeyDown={walk}
        >
          {entries.map((entry) => (
            <li
              key={entry.id}
              className={entry.startsGroup ? styles.group : undefined}
            >
              <button
                type="button"
                className={styles.entry}
                aria-current={entry.isCurrent ? 'true' : undefined}
                onClick={() => {
                  // Before the press does its work, which can move the focus on.
                  close();
                  entry.onPress();
                }}
              >
                <span data-own={entry.isOwn || undefined}>{entry.words}</span>
                {entry.status && (
                  <Status isReady={entry.isReady}>{entry.status}</Status>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
