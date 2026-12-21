import styles from './Panel.module.css';

export default function Panel({ children, footer }) {
  return (
    <div className={styles.panel}>
      <div className={styles.body}>{children}</div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}
