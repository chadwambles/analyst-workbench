import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import ToolList from '../components/ToolList.jsx';
import { tools } from '../tools/registry.js';
import Header from './Header.jsx';
import { pages } from './pages.js';
import styles from './Shell.module.css';

const MENU_ID = 'tool-menu';

export default function Shell() {
  const { key } = useLocation();
  // Holds the visit the menu was opened on, so choosing a tool closes it.
  const [openedOn, setOpenedOn] = useState(null);
  const menuOpen = openedOn === key;
  const menuButtonRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function closeOnEscape(event) {
      if (event.key !== 'Escape') return;
      setOpenedOn(null);
      menuButtonRef.current.focus();
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  return (
    <div className={styles.shell}>
      <Header
        menuId={MENU_ID}
        menuOpen={menuOpen}
        menuButtonRef={menuButtonRef}
        onToggleMenu={() => setOpenedOn(menuOpen ? null : key)}
      />
      <div className={styles.columns}>
        <div
          id={MENU_ID}
          className={menuOpen ? styles.tools : `${styles.tools} ${styles.shut}`}
        >
          <ToolList tools={tools} pages={pages} />
        </div>
        <Outlet />
      </div>
    </div>
  );
}
