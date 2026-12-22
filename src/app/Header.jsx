import { Link } from 'react-router';
import styles from './Header.module.css';

export default function Header() {
  return (
    <header className={styles.header}>
      <Link to="/" className={styles.name}>
        Analyst Workbench
      </Link>
      <p className={styles.privacy}>Your work stays on this device</p>
    </header>
  );
}
