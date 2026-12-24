import { Link, NavLink } from 'react-router';
import Button from '../components/Button.jsx';
import FindTool from '../components/FindTool.jsx';
import styles from './Header.module.css';
import { pages } from './pages.js';

export default function Header({
  tools,
  menuId,
  menuOpen,
  menuButtonRef,
  onToggleMenu,
}) {
  return (
    <header className={styles.header}>
      <Link to="/" className={styles.name}>
        Analyst Workbench
      </Link>
      <div className={styles.find}>
        <FindTool tools={tools} floating />
      </div>
      <div className={styles.menu}>
        <Button
          ref={menuButtonRef}
          variant="white"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={onToggleMenu}
        >
          Tools
        </Button>
      </div>
      <nav className={styles.pages} aria-label="Guides and templates">
        {pages.map(({ path, name }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              isActive ? `${styles.page} ${styles.current}` : styles.page
            }
          >
            {name}
          </NavLink>
        ))}
      </nav>
      <p className={styles.privacy}>Your work stays on this device</p>
    </header>
  );
}
