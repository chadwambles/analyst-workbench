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
  const toggleGroup = (id) =>
    setOpenGroups((open) =>
      open.includes(id) ? open.filter((one) => one !== id) : [...open, id],
    );

  // Keeps the open tool in view, when a page opens and when a group opens or
  // closes. In the menu the page scrolls. Beside a page, the list does.
  const listRef = useRef(null);
  useEffect(() => {
    const open = listRef.current.querySelector(
      '[aria-labelledby="tool-list-label"] [aria-current="page"]',
    );
    if (!open) return;
    const box = listRef.current.lastElementChild;
    if (menuOpen) open.scrollIntoView({ block: 'nearest' });
    const [link, edge] = [open, box].map((element) =>
      element.getBoundingClientRect(),
    );
    const RING = 8;
    const below = link.bottom + RING - edge.bottom;
    const above = edge.top + RING - link.top;
    if (below > 0) box.scrollTop += below;
    else if (above > 0) box.scrollTop -= above;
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
