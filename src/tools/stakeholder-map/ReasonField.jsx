import { useId } from 'react';
import GrowingField from '../../components/GrowingField.jsx';
import { REASON_LIMIT } from './logic.js';
import styles from './ReasonField.module.css';

// R4. Asked for when everyone is placed and nobody is in "Keep informed".
export default function ReasonField({ map, onChange }) {
  const hintId = useId();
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
        <span className={styles.label}>Why nobody to keep informed</span>
        <GrowingField
          fieldId={`${map.id}-nobodyReason`}
          label="Why nobody to keep informed"
          describedBy={hintId}
          className={styles.text}
          prompt="such as only the team that asked for it will notice"
          value={map.nobodyReason}
          limit={REASON_LIMIT}
          onChange={onChange}
        />
      </label>
      <p id={hintId} className={styles.hint}>
        Nearly every change touches someone who can&apos;t stop it. If yours
        doesn&apos;t, say why.
      </p>
    </div>
  );
}
