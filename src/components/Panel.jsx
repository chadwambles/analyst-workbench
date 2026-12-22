import styles from './Panel.module.css';

export default function Panel({ children, footer, compact = false }) {
  return (
    <div className={styles.panel}>
      <div className={compact ? styles.compactBody : styles.body}>
        {children}
      </div>
      {footer && (
        <div className={compact ? styles.compactFooter : styles.footer}>
          {footer}
        </div>
      )}
    </div>
  );
}
