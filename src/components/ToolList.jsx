import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import { inGroups, toolPath, tools } from '../tools/registry.js';
import { useShell } from './shellState.js';
import Sign from './Sign.jsx';
import styles from './ToolList.module.css';

const RING = 8;
const place = (element) => element.getBoundingClientRect();
// The element that scrolls around the list, or nothing when the page does.
const boxOf = (list) => {
  const box = list.closest('[data-scrolls]');
  return box && box.scrollHeight > box.clientHeight ? box : null;
};

// All tools under their headings. current: the id of the tool that is open, if there
// is one. Its group is always open, so its heading is no button. The others open and
// close.
export default function ToolList({ current }) {
  const { openGroups, toggleGroup } = useShell();
  const listRef = useRef(null);
  const pressedRef = useRef(null);
  const lastPressRef = useRef(null);

  function toggle(id, { detail, clientX, clientY, timeStamp }) {
    pressedRef.current = id;
    // Enter and Space have no place, and count no presses.
    lastPressRef.current =
      detail > 0 ? { id, clientX, clientY, timeStamp } : null;
    toggleGroup(id);
  }

  // Showing a group can move the list, and then a tool, or the gap between two, is
  // under the pointer. A quick second press in the same place is still for the
  // heading, unless the visitor scrolled. Another heading may be meant, and does no
  // harm.
  function catchSecondPress(event) {
    const last = lastPressRef.current;
    // Enter on a tool is no press of the pointer. Safari gives it a place all the same.
    if (!last || event.detail === 0 || event.target.closest('button')) return;
    const isSamePlace =
      Math.hypot(event.clientX - last.clientX, event.clientY - last.clientY) <
      8;
    if (!isSamePlace || event.timeStamp - last.timeStamp > 1000) return;
    event.preventDefault();
    event.stopPropagation();
    document
      .getElementById(`tool-group-${last.id}`)
      .focus({ preventScroll: true });
    toggle(last.id, event);
  }

  // Counts up when a wide window changes size. On a phone the size also changes
  // while the page scrolls.
  const [sizes, setSizes] = useState(0);
  useEffect(() => {
    const countUp = () => {
      if (window.innerWidth >= 1100) setSizes((count) => count + 1);
    };
    window.addEventListener('resize', countUp);
    return () => window.removeEventListener('resize', countUp);
  }, []);

  // The open tool is in view at first. After a press on a heading, its group stays in
  // view, and the open tool too if there is room for both.
  useEffect(() => {
    const list = listRef.current;
    const box = boxOf(list);
    const openTool = list.querySelector('[aria-current="page"]');
    const pressed =
      pressedRef.current &&
      list.querySelector(`#tool-group-${pressedRef.current}`).parentElement;
    pressedRef.current = null;
    const show = (element) => {
      if (!box) return element.scrollIntoView({ block: 'nearest' });
      const [part, edge] = [place(element), place(box)];
      const above = part.top - RING - edge.top;
      const below = part.bottom + RING - edge.bottom;
      // The top counts most, when it is taller than the list.
      if (above < 0) box.scrollTop += above;
      else if (below > 0) box.scrollTop += Math.min(above, below);
      return undefined;
    };
    const bothFit = () => {
      const [tool, group] = [place(openTool), place(pressed)];
      const height =
        Math.max(tool.bottom, group.bottom) - Math.min(tool.top, group.top);
      return height + 2 * RING <= (box?.clientHeight ?? window.innerHeight);
    };
    if (openTool && (!pressed || bothFit())) show(openTool);
    if (pressed) show(pressed);
  }, [current, openGroups, sizes]);

  return (
    <nav
      ref={listRef}
      className={styles.nav}
      aria-label="Tools"
      onClickCapture={catchSecondPress}
      onWheel={() => {
        lastPressRef.current = null;
      }}
    >
      {inGroups(tools, ({ id }) => id).map(({ id, name, items }) => {
        const hasCurrent = items.some((tool) => tool.id === current);
        const isOpen = hasCurrent || openGroups.includes(id);
        const headingId = `tool-group-${id}`;
        const listId = `${headingId}-list`;
        return (
          <div key={id}>
            {hasCurrent ? (
              <p id={headingId} className={styles.heading}>
                {name}
              </p>
            ) : (
              <button
                type="button"
                id={headingId}
                className={`${styles.heading} ${styles.toggle}`}
                aria-expanded={isOpen}
                aria-controls={listId}
                onClick={(event) => toggle(id, event)}
              >
                {name}
                <Sign name="arrow" isOpen={isOpen} />
              </button>
            )}
            <ul
              id={listId}
              className={styles.list}
              aria-labelledby={headingId}
              hidden={!isOpen}
            >
              {items.map((tool) => (
                <li key={tool.id}>
                  {tool.available ? (
                    <NavLink to={toolPath(tool)} className={styles.link}>
                      {tool.name}
                    </NavLink>
                  ) : (
                    <div className={styles.soon}>
                      <span>{tool.name}</span>
                      <span className={styles.status}>Coming soon</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <p className={styles.note}>
        Every tool works on its own. Open one, use it, export, done.
      </p>
    </nav>
  );
}
