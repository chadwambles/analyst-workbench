import styles from './Section.module.css';

// A part of the page under the work: a heading, its buttons, and plain text or a
// table. note: a small line under it about how the tool got there.
export default function Section({ heading, actions, note, children }) {
  return (
    <section className={styles.section} aria-label={heading}>
      <div className={styles.top}>
        <h2>{heading}</h2>
        <div className={styles.actions}>{actions}</div>
      </div>
      {children}
      {note && <p className={styles.note}>{note}</p>}
    </section>
  );
}
