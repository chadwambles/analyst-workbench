import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { notesOf, notesPlain, notesText } from './notes.js';
import styles from './Notes.module.css';

// The notes as people will read them. Rule R11 in specs/release-notes.md.
export default function Notes({ item, copy }) {
  const notes = notesOf(item);
  if (!notes) return null;
  const { title, day, intro, parts } = notes;
  return (
    <ResultBox
      heading="The notes"
      actions={
        <>
          <Button
            variant="quiet"
            onClick={() => copy(notesText(item), 'notes')}
          >
            Copy notes
          </Button>
          <Button
            variant="quiet"
            onClick={() => copy(notesPlain(item), 'notes')}
          >
            Copy as plain text
          </Button>
        </>
      }
    >
      <div>
        <h3 className={styles.title}>{title}</h3>
        {day && <p className={styles.day}>{day}</p>}
      </div>
      {intro && <p>{intro}</p>}
      {parts.map(({ heading, items }) => (
        <div key={heading} className={styles.part}>
          <h4 className={styles.heading}>{heading}</h4>
          <ul className={styles.items}>
            {items.map((words, index) => (
              <li key={index}>{words}</li>
            ))}
          </ul>
        </div>
      ))}
    </ResultBox>
  );
}
