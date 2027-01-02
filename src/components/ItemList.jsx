import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { MOST_PINS } from '../lib/back/backup.js';
import { withoutPin, withPin } from '../lib/back/home.js';
import { saveAll } from '../lib/savedWork.js';
import { changeHome, useHome } from '../lib/useHome.js';
import { toolAt } from '../tools/registry.js';
import Button from './Button.jsx';
import styles from './ItemList.module.css';
import Menu from './Menu.jsx';
import { useShell } from './shellState.js';
import Sign from './Sign.jsx';

// The visitor's items, in the sidebar. items: [{ id, title, status, ready, mark }]. mark: a
// word after the title, or nothing.
// menu: the choices about all the items, see Menu. ways: the choices under "New", when
// there is more than one way to start.
export default function ItemList({
  heading,
  items,
  selectedId,
  onSelect,
  newLabel,
  onNew,
  ways,
  menu,
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { say } = useShell();
  // Not on the page with samples, because those are in no backup.
  const tool = toolAt(pathname);
  const { pins } = useHome();
  const isPinned = pins.includes(tool?.id);
  const pin = {
    words: isPinned ? 'Unpin from the home page' : 'Pin to the home page',
    onPick() {
      if (!isPinned && pins.length >= MOST_PINS) {
        return say(
          `You have ${MOST_PINS} pinned tools. Unpin one first.`,
          true,
        );
      }
      const change = isPinned ? withoutPin : withPin;
      if (!changeHome((home) => change(home, tool.id))) {
        return say('The pin could not be saved.', true);
      }
      return say(
        isPinned ? 'Unpinned from the home page.' : 'Pinned to the home page.',
      );
    },
  };
  const everything = {
    words: 'Back up everything',
    hint: 'Your work from every tool, in one file',
    onPick() {
      if (!saveAll()) {
        return say(
          'Your last changes are not saved, so they would not be in the backup. Copy or download them first.',
          true,
        );
      }
      navigate('/your-work');
      return window.scrollTo(0, 0);
    },
  };
  const scrollRef = useRef(null);
  // The open one is in view when the page opens, without moving the page.
  useLayoutEffect(() => {
    const box = scrollRef.current;
    const open = box.querySelector('[aria-current]');
    if (!open || box.scrollHeight <= box.clientHeight) return;
    const [own, edge] = [open, box].map((one) => one.getBoundingClientRect());
    if (own.bottom > edge.bottom) box.scrollTop += own.bottom - edge.bottom + 8;
    if (own.top < edge.top) box.scrollTop -= edge.top - own.top + 8;
  }, [selectedId]);

  return (
    <>
      <div className={styles.top}>
        <h2 className={styles.heading}>
          {heading} <span className={styles.count}>{items.length}</span>
        </h2>
        {ways ? (
          <Menu label="New" name={newLabel} choices={ways} />
        ) : (
          <Button variant="quiet" aria-label={newLabel} onClick={onNew}>
            New
          </Button>
        )}
        {menu && (
          <Menu
            name={`More for ${heading[0].toLowerCase()}${heading.slice(1)}`}
            choices={tool ? [...menu, pin, everything] : menu}
          />
        )}
      </div>
      <div ref={scrollRef} className={styles.scroll}>
        <ul className={styles.list} aria-label={heading}>
          {items.map(({ id, title, status, ready, mark }) => (
            <li key={id}>
              <button
                type="button"
                className={styles.item}
                data-item
                aria-current={id === selectedId ? 'true' : undefined}
                onClick={() => onSelect(id)}
              >
                <span className={styles.title}>
                  {title}
                  {mark && (
                    <>
                      {' '}
                      <small className={styles.mark}>{mark}</small>
                    </>
                  )}
                </span>
                <span className={styles.status}>
                  <Sign name={ready ? 'check' : 'dot'} />
                  {status}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
