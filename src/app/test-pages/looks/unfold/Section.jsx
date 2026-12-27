import { useId, useState } from 'react';
import { Arrow } from './Marks.jsx';
import styles from './Section.module.css';

// A part under the rows with a heading that folds it. actions: buttons beside it.
export default function Section({ heading, actions, note, children }) {
  const [isOpen, setIsOpen] = useState(true);
  const id = useId();
  return (
    <section className={styles.section} aria-labelledby={`${id}-name`}>
      <div className={styles.top}>
        <h2 className={styles.heading}>
          <button
            type="button"
            id={`${id}-name`}
            className={styles.fold}
            aria-expanded={isOpen}
            aria-controls={id}
            onClick={() => setIsOpen(!isOpen)}
          >
            {heading}
            <Arrow isOpen={isOpen} />
          </button>
        </h2>
        {isOpen && actions}
      </div>
      <div id={id} className={styles.body} hidden={!isOpen}>
        {children}
        {note && <p className={styles.note}>{note}</p>}
      </div>
    </section>
  );
}
