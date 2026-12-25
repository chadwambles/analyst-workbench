import styles from './ResultBox.module.css';

// What a tool worked out from the visitor's work: a heading, a button or two,
// and a quiet box. hint: a line above the box. note: a line under it, for what
// the visitor should know about it. isBare: for a child with a box of its own.
export default function ResultBox({
  heading,
  hint,
  actions,
  note,
  isBare,
  children,
}) {
  return (
    <section className={styles.section} aria-label={heading}>
      <div className={styles.top}>
        <h2 className={styles.heading}>{heading}</h2>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {hint && <p className={styles.note}>{hint}</p>}
      {isBare ? children : <div className={styles.box}>{children}</div>}
      {note && <p className={styles.note}>{note}</p>}
    </section>
  );
}
