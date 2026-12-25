import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import FindTool from '../components/FindTool.jsx';
import ToolList from '../components/ToolList.jsx';
import { tools as allTools } from '../tools/registry.js';
import Header from './Header.jsx';
import { findMeta } from './meta.js';
import { pages } from './pages.js';
import { useWholeFocus } from '../lib/useWholeFocus.js';
import styles from './Shell.module.css';

const MENU_ID = 'tool-menu';

// children: a page that brings its own list of tools, instead of a route.
export default function Shell({ tools = allTools, children }) {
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

  // On a low screen the list scrolls in its own box, and the tool that is open
  // can be under its edge.
  const listRef = useRef(null);
  useEffect(() => {
    const current = listRef.current.querySelector('[aria-current="page"]');
    const box = listRef.current.lastElementChild;
    if (!current || box.scrollHeight <= box.clientHeight) return;
    const [link, edge] = [current, box].map((element) =>
      element.getBoundingClientRect(),
    );
    if (link.top < edge.top || link.bottom > edge.bottom) {
      box.scrollTop += link.bottom - edge.top - edge.height / 2;
    }
  }, [pathname]);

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
          <ToolList tools={tools} pages={pages} />
        </div>
        {children ?? <Outlet />}
      </div>
      <footer className={styles.footer}>
        <NavLink to="/about" className={styles.about}>
          Made by Chad Wambles
        </NavLink>
      </footer>
    </div>
  );
}
