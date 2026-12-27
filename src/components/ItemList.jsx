import { useLayoutEffect, useRef } from 'react';
import Button from './Button.jsx';
import styles from './ItemList.module.css';
import Menu from './Menu.jsx';
import Sign from './Sign.jsx';

// The visitor's items, in the sidebar. items: [{ id, title, status, ready }].
// menu: the choices about all the items, see Menu.
export default function ItemList({
  heading,
  items,
  selectedId,
  onSelect,
  newLabel,
  onNew,
  menu,
}) {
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
        <Button variant="quiet" aria-label={newLabel} onClick={onNew}>
          New
        </Button>
        {menu && (
          <Menu
            name={`More for ${heading[0].toLowerCase()}${heading.slice(1)}`}
            choices={menu}
          />
        )}
      </div>
      <div ref={scrollRef} className={styles.scroll}>
        <ul className={styles.list} aria-label={heading}>
          {items.map(({ id, title, status, ready }) => (
            <li key={id}>
              <button
                type="button"
                className={styles.item}
                data-item
                aria-current={id === selectedId ? 'true' : undefined}
                onClick={() => onSelect(id)}
              >
                <span className={styles.title}>{title}</span>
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
