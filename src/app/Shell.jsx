import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import FindTool from '../components/FindTool.jsx';
import ToolList from '../components/ToolList.jsx';
import { toolPath, tools } from '../tools/registry.js';
import Header from './Header.jsx';
import { findMeta } from './meta.js';
import { pages } from './pages.js';
import { useWholeFocus } from '../lib/useWholeFocus.js';
import styles from './Shell.module.css';

const MENU_ID = 'tool-menu';

export default function Shell() {
  useWholeFocus();
  const { key, pathname } = useLocation();
  // Holds the visit the menu was opened on, so choosing a tool closes it.
  const [openedOn, setOpenedOn] = useState(null);
  const menuOpen = openedOn === key;
  const menuButtonRef = useRef(null);

  // A page that isn't in the list, such as "Page not found", sets its own.
  useEffect(() => {
    const page = findMeta(pathname);
    if (page) document.title = page.title;
  }, [pathname]);

  // Its guide and its samples count as the tool too.
  const current = tools.find((tool) =>
    `${pathname}/`.startsWith(`${toolPath(tool)}/`),
  );
  // Only the groups that the visitor opened. Nothing is saved.
  const [openGroups, setOpenGroups] = useState([]);
  const pressedRef = useRef(null);
  function toggleGroup(id) {
    pressedRef.current = id;
    setOpenGroups((open) =>
      open.includes(id) ? open.filter((one) => one !== id) : [...open, id],
    );
  }

  // Keeps the open tool in view when a page opens. After a press on a heading,
  // its group stays in view, and the open tool too if there is room for both. In
  // the menu the page scrolls. Beside a page, the list does.
  const listRef = useRef(null);
  useEffect(() => {
    const box = listRef.current.lastElementChild;
    const openTool = box.querySelector(
      '[aria-labelledby="tool-list-label"] [aria-current="page"]',
    );
    const pressed =
      pressedRef.current &&
      box.querySelector(`#tool-group-${pressedRef.current}`).parentElement;
    pressedRef.current = null;
    const RING = 8;
    const place = (element) => element.getBoundingClientRect();
    const show = (element) => {
      if (menuOpen) element.scrollIntoView({ block: 'nearest' });
      const [part, edge] = [place(element), place(box)];
      const above = part.top - RING - edge.top;
      const below = part.bottom + RING - edge.bottom;
      // The top counts most, when it is taller than the list.
      if (above < 0) box.scrollTop += above;
      else if (below > 0) box.scrollTop += Math.min(above, below);
    };
    const bothFit = () => {
      const [tool, group] = [place(openTool), place(pressed)];
      const height =
        Math.max(tool.bottom, group.bottom) - Math.min(tool.top, group.top);
      const room = menuOpen ? window.innerHeight : box.clientHeight;
      return height + 2 * RING <= room;
    };
    if (openTool && (!pressed || bothFit())) show(openTool);
    if (pressed) show(pressed);
  }, [pathname, openGroups, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function closeOnEscape(event) {
      // Something inside the menu can use Escape first.
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      setOpenedOn(null);
      menuButtonRef.current.focus();
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  return (
    <div className={styles.shell}>
      <Header
        tools={tools}
        menuId={MENU_ID}
        menuOpen={menuOpen}
        menuButtonRef={menuButtonRef}
        onToggleMenu={() => setOpenedOn(menuOpen ? null : key)}
      />
      <div className={styles.columns}>
        <div
          id={MENU_ID}
          ref={listRef}
          className={menuOpen ? styles.tools : `${styles.tools} ${styles.shut}`}
        >
          <div className={styles.find}>
            <FindTool tools={tools} />
          </div>
          <ToolList
            tools={tools}
            current={current?.id}
            opened={openGroups}
            onToggle={toggleGroup}
            pages={pages}
          />
        </div>
        <Outlet />
      </div>
      <footer className={styles.footer}>
        <NavLink to="/about" className={styles.about}>
          Made by Chad Wambles
        </NavLink>
      </footer>
    </div>
  );
}
