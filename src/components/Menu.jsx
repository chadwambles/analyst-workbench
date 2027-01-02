import { useId, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { decodeFile } from '../lib/readFile.js';
import Sign from './Sign.jsx';
import buttonStyles from './Button.module.css';
import styles from './Menu.module.css';

// How far a list stays from the sides of the window.
const EDGE = 16;

// A button that opens a list of things to do. label: its words, or without them three
// dots. name: what a screen reader hears, when that is more than the words.
// choices: [{ words, hint, onPick, once }], or { words, accept, onRead, limit } for
// one that asks for a file, see FileButton. In a menu to choose from, isOn is true or
// false, and the one that is on has a check. sample: something to see before the words.
// apart: true for one with a line above it. The button of such a menu has an arrow. The one that is on gets the focus first.
export default function Menu({ label, name, choices }) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  // The side of the button that the list lines up with, by the room there is.
  const [side, setSide] = useState({});
  const boxRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  // The choice that waits for a file.
  const [asking, setAsking] = useState(null);
  const isChoosing = choices.some(({ isOn }) => isOn !== undefined);

  // Goes when the visitor goes elsewhere, so only one is ever open.
  useLayoutEffect(() => {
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

  const all = () => [...listRef.current.querySelectorAll('button')];
  function open(place) {
    const { left, right, top, bottom } =
      buttonRef.current.getBoundingClientRect();
    setSide({
      isRight: left + right > window.innerWidth,
      isAbove: top > window.innerHeight - bottom && bottom > 400,
    });
    flushSync(() => setIsOpen(true));
    // A long list on a phone can have no room on either side.
    const list = listRef.current.getBoundingClientRect();
    const end = document.documentElement.clientWidth - EDGE;
    const shift =
      Math.min(0, end - list.right) || Math.max(0, EDGE - list.left);
    if (shift !== 0) setSide((own) => ({ ...own, shift }));
    all().at(place).focus();
  }
  function close() {
    buttonRef.current.focus();
    flushSync(() => setIsOpen(false));
  }

  function pressKey(event) {
    const { key } = event;
    if (key === 'Tab' && isOpen) {
      // From the button, the browser goes on to what is next.
      close();
      return;
    }
    if (!isOpen) {
      if (key !== 'ArrowDown' && key !== 'ArrowUp') return;
      event.preventDefault();
      open(key === 'ArrowDown' ? 0 : -1);
      return;
    }
    const buttons = all();
    const at = buttons.indexOf(document.activeElement);
    const last = buttons.length - 1;
    const to = {
      ArrowDown: at === last ? 0 : at + 1,
      ArrowUp: at <= 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[key];
    if (key !== 'Escape' && to === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    if (key === 'Escape') close();
    else buttons[to].focus();
  }

  function pick(choice, event) {
    if (choice.once && event.detail > 1) return;
    // Before the choice does its work, which can move the focus on.
    close();
    if (!choice.onRead) {
      choice.onPick();
      return;
    }
    flushSync(() => setAsking(choice));
    inputRef.current.click();
  }

  async function readChosen({ target: input }) {
    const [file] = input.files;
    if (!file) return;
    const result = await decodeFile(file, asking.limit);
    input.value = ''; // So the same file can be chosen again.
    asking.onRead(result);
  }

  return (
    <div ref={boxRef} className={styles.menu} onKeyDown={pressKey}>
      <button
        ref={buttonRef}
        type="button"
        className={`${buttonStyles.button} ${buttonStyles.quiet} ${label ? '' : styles.dots} ${isChoosing ? styles.choosing : ''}`}
        aria-expanded={isOpen}
        aria-label={name}
        data-menu
        onClick={() =>
          isOpen
            ? close()
            : open(
                Math.max(
                  0,
                  choices.findIndex(({ isOn }) => isOn),
                ),
              )
        }
      >
        {label ?? <Sign name="more" />}
        {isChoosing && <Sign name="arrow" isOpen />}
      </button>
      {isOpen && (
        <ul
          ref={listRef}
          className={`${styles.list} ${side.isRight ? styles.right : ''} ${side.isAbove ? styles.above : ''}`}
          style={side.shift ? { translate: `${side.shift}px` } : undefined}
          aria-label={name ?? label}
        >
          {choices.map((choice, index) => (
            <li
              key={choice.id ?? choice.words}
              className={choice.apart ? styles.apart : undefined}
            >
              <button
                type="button"
                className={`${styles.choice} ${choice.isOn === undefined ? '' : styles.toggle}`}
                aria-pressed={choice.isOn}
                aria-label={choice.hint && choice.words}
                aria-describedby={choice.hint && `${id}-${index}`}
                onClick={(event) => pick(choice, event)}
              >
                {choice.isOn !== undefined && (
                  <span className={styles.check}>
                    {choice.isOn && <Sign name="check" />}
                  </span>
                )}
                {choice.sample}
                <span>
                  {choice.words}
                  {choice.hint && (
                    <span id={`${id}-${index}`} className={styles.hint}>
                      {choice.hint}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {choices.some(({ onRead }) => onRead) && (
        <input
          ref={inputRef}
          type="file"
          accept={asking?.accept}
          hidden
          onChange={readChosen}
        />
      )}
    </div>
  );
}
