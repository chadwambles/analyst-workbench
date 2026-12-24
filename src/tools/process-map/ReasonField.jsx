import GrowingField from '../../components/GrowingField.jsx';
import { REASON_LIMIT } from './logic.js';
import styles from './ReasonField.module.css';

// R4. Asked for when nothing else is missing and no step is a question.
export default function ReasonField({ map, onChange }) {
  return (
    <div
      className={styles.field}
      data-fields
      // On Tab the browser only shows the line with the cursor, and can cut off
      // the ring around the box. A click or coming back to the window should not
      // move the page.
      onKeyUp={(event) => {
        if (event.key === 'Tab' && !event.altKey && !event.ctrlKey) {
          event.currentTarget.scrollIntoView({ block: 'nearest' });
        }
      }}
    >
      <label className={styles.field}>
        <span className={styles.label}>Why nothing can go wrong</span>
        <GrowingField
          fieldId={`${map.id}-noQuestionReason`}
          label="Why nothing can go wrong"
          className={styles.text}
          prompt="what makes you sure?"
          value={map.noQuestionReason}
          limit={REASON_LIMIT}
          onChange={onChange}
        />
      </label>
    </div>
  );
}
