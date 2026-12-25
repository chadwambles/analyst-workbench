import styles from './Panel.module.css';

// scrolls: it can be lower than what is in it. Firefox would make it a stop for
// Tab, and everything in it is one already.
export default function Panel({
  children,
  footer,
  compact = false,
  scrolls = false,
}) {
  return (
    <div className={styles.panel} tabIndex={scrolls ? -1 : undefined}>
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
