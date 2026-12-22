import { Link } from 'react-router';
import Button from '../components/Button.jsx';
import styles from './Header.module.css';

export default function Header({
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
      <p className={styles.privacy}>Your work stays on this device</p>
    </header>
  );
}
