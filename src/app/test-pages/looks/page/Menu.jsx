import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import Press from './Press.jsx';
import styles from './Menu.module.css';

const CONTROLS = 'button, select, a';

// A button that opens a plain list. name: what it is called when its words are only
// "...". items: [{ words, onPick }], or with to, the address of a page. first: a field on top of the list.
export default function Menu({ words = '...', name, items, first }) {
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);

  // Not on blur. A row that gets another place loses the focus for a moment, and its
  // menu has to stay.
  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnPress = ({ target }) => {
      if (!boxRef.current?.contains(target)) setIsOpen(false);
    };
    const closeOutside = ({ target }) => {
      // In Safari a press on a button gives the focus to the page around it.
      if (target.contains(boxRef.current)) return;
      if (!boxRef.current?.contains(target)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnPress);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOnPress);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [isOpen]);

  useLayoutEffect(() => {
    if (isOpen) listRef.current.querySelector(CONTROLS).focus();
  }, [isOpen]);

  function close() {
    buttonRef.current.focus();
    setIsOpen(false);
  }

  function pressKey(event) {
    const { key, target } = event;
    if (!isOpen) {
      if (key !== 'ArrowDown') return;
      event.preventDefault();
      return setIsOpen(true);
    }
    if (key === 'Escape') {
      event.preventDefault();
      return close();
    }
    // In a dropdown the arrows choose.
    if (target.matches('select') || !['ArrowDown', 'ArrowUp'].includes(key))
      return;
    event.preventDefault();
    const all = [...listRef.current.querySelectorAll(CONTROLS)];
    const step = key === 'ArrowDown' ? 1 : -1;
    const place = all.indexOf(target);
    const to =
      place === -1 && step === -1
        ? all.length - 1
        : (place + step + all.length) % all.length;
    all[to].focus();
  }

  return (
    <div ref={boxRef} className={styles.menu} onKeyDown={pressKey}>
      <Press
        ref={buttonRef}
        className={words === '...' ? styles.dots : ''}
        aria-label={name}
        aria-expanded={isOpen}
        data-more
        onClick={() => (isOpen ? close() : setIsOpen(true))}
      >
        {words}
      </Press>
      {isOpen && (
        <ul ref={listRef} className={styles.list} aria-label={name ?? words}>
          {first && <li>{first}</li>}
          {items.map(({ words: text, onPick, to }) => (
            <li key={text}>
              {to ? (
                <Link to={to} className={styles.link}>
                  {text}
                </Link>
              ) : (
                <Press
                  className={styles.item}
                  onClick={() => {
                    close();
                    onPick();
                  }}
                >
                  {text}
                </Press>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
