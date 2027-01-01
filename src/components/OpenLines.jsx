import { useId, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from './OpenLines.module.css';
import Sign from './Sign.jsx';

const SHOWN = 30;

// Which lines are open. The first one is, at the start and when the last open one is gone,
// so there is always something to read. One that the visitor closes stays closed.
function useOpen(keys, startsClosed) {
  const [open, setOpen] = useState(
    () => new Set(startsClosed ? [] : keys.slice(0, 1)),
  );
  const [seen, setSeen] = useState(keys);
  if (keys.join('\n') !== seen.join('\n')) {
    setSeen(keys);
    const wasOpen = seen.findIndex((key) => open.has(key));
    const isGone =
      seen.length === 0 || (wasOpen !== -1 && !keys.includes(seen[wasOpen]));
    const left = new Set([...open].filter((key) => keys.includes(key)));
    if (!startsClosed && left.size === 0 && isGone && keys.length > 0)
      left.add(keys[Math.min(Math.max(wasOpen, 0), keys.length - 1)]);
    setOpen(left);
  }
  const toggle = (key) => {
    const next = new Set(open);
    if (!next.delete(key)) next.add(key);
    // At once, so goToPlace can go on to what is in it.
    flushSync(() => setOpen(next));
  };
  return [open, toggle];
}

// A list of lines that each open to show more. name: what the list is called. items: what
// they are, for the button that shows the rest: 'findings'. lines: [{ key, name, words, end,
// isPicked, isAlways, body }]. body can be a function, for what takes time to make. words: a piece of the visitor's text. end: a word at the end
// of the line. isPicked: its words are marked in the text. isAlways: never behind "Show the
// other". key is also its data-place. isValues: name is a piece of the visitor's text, on
// one line while it is closed, and the browser is asked not to translate it. Then the words
// have a column of their own. startsClosed: none is open until somebody opens it.
export default function OpenLines({
  name,
  items,
  lines,
  isValues = false,
  startsClosed = false,
}) {
  const [open, toggle] = useOpen(
    lines.map(({ key }) => key),
    startsClosed,
  );
  const [isAll, setIsAll] = useState(false);
  const listId = useId();
  const shown = isAll
    ? lines
    : lines.filter(({ isAlways }, index) => index < SHOWN || isAlways);
  const more = lines.length - shown.length;
  return (
    <>
      <ul
        id={listId}
        className={`${styles.list} ${isValues ? styles.values : ''}`}
        aria-label={name}
        translate={isValues ? 'no' : undefined}
      >
        {shown.map(
          ({ key, name: title, words, end, isPicked, body }, index) => {
            const isOpen = open.has(key);
            const isSame =
              !isValues && index > 0 && shown[index - 1].name === title;
            const bodyId = `${listId}-${index}`;
            return (
              <li key={key} data-whole>
                <button
                  type="button"
                  className={`${styles.line} ${isOpen ? styles.open : ''} ${isPicked ? styles.picked : ''}`}
                  data-fold
                  data-place={key}
                  aria-expanded={isOpen}
                  aria-controls={bodyId}
                  onClick={() => toggle(key)}
                >
                  <Sign name="arrow" isOpen={isOpen} />
                  <span
                    className={isSame && !isOpen ? styles.same : styles.name}
                  >
                    {title}
                  </span>
                  {words && <span className={styles.words}>{words}</span>}
                  {end && <span className={styles.end}>{end}</span>}
                </button>
                <div id={bodyId} className={styles.body} hidden={!isOpen}>
                  {isOpen && (typeof body === 'function' ? body() : body)}
                </div>
              </li>
            );
          },
        )}
      </ul>
      {more > 0 && (
        <button
          type="button"
          className={styles.more}
          onClick={({ currentTarget }) => {
            const list = currentTarget.previousElementSibling;
            const before = [...list.children];
            flushSync(() => setIsAll(true));
            // The button is gone. The first line that it brought has the focus.
            [...list.children]
              .find((line) => !before.includes(line))
              ?.querySelector('button')
              .focus();
          }}
        >
          Show the other {more} {items}
        </button>
      )}
    </>
  );
}
