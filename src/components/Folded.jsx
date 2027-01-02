import { useId, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from './Folded.module.css';
import Sign from './Sign.jsx';

// One line that opens, for something that is there when somebody wants it. summary:
// more words on the line. startsOpen: whether it is open when the page opens. It never
// folds by itself. place: a name that "Go to" finds it by, see goTo in SheetTool.
// isEmptyAtFirst: what is in it is made when it opens, for a table that has to know how wide
// it is.
export default function Folded({
  heading,
  summary,
  startsOpen = false,
  place,
  isEmptyAtFirst = false,
  children,
}) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  const [wasOpen, setWasOpen] = useState(startsOpen || !isEmptyAtFirst);
  const bodyId = useId();
  return (
    <section className={styles.section} aria-label={heading}>
      <h2 className={styles.heading}>
        <button
          type="button"
          className={styles.fold}
          data-fold
          data-place={place}
          aria-expanded={isOpen}
          aria-controls={bodyId}
          // At once, so goToField can go on to what is in it.
          onClick={() =>
            flushSync(() => {
              setIsOpen(!isOpen);
              setWasOpen(true);
            })
          }
        >
          {heading}
          <Sign name="arrow" isOpen={isOpen} />
        </button>
        {summary && <span className={styles.summary}>{summary}</span>}
      </h2>
      <div id={bodyId} className={styles.body} hidden={!isOpen}>
        {wasOpen && children}
      </div>
    </section>
  );
}
