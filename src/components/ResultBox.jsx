import { useId, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from './ResultBox.module.css';
import Sign from './Sign.jsx';

// What a tool worked out from the visitor's work: a heading that folds it, a button
// or two, and the result. startsOpen: whether it is open at first. summary: a line that
// only shows while it is folded. hint: a line above the result.
// note: a line under it, for what the visitor should know about it. place: a name that
// "Go to" finds it by, see goTo in SheetTool.
export default function ResultBox({
  heading,
  hint,
  actions,
  note,
  place,
  startsOpen = true,
  summary,
  children,
}) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  const bodyId = useId();
  return (
    <section className={styles.section} aria-label={heading}>
      <div className={styles.top}>
        <h2 className={styles.heading}>
          <button
            type="button"
            className={styles.fold}
            data-fold
            data-place={place}
            aria-expanded={isOpen}
            aria-controls={bodyId}
            // At once, so goToField can go on to what is in it.
            onClick={() => flushSync(() => setIsOpen(!isOpen))}
          >
            {heading}
            <Sign name="arrow" isOpen={isOpen} />
          </button>
        </h2>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {!isOpen && summary && <p className={styles.note}>{summary}</p>}
      <div id={bodyId} className={styles.body} hidden={!isOpen}>
        {hint && <p className={styles.note}>{hint}</p>}
        {children}
        {note && <p className={styles.note}>{note}</p>}
      </div>
    </section>
  );
}
