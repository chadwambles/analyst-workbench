import { useRef, useState } from 'react';
import Notice from '../../components/Notice.jsx';
import Sign from '../../components/Sign.jsx';
import DraftForm from './DraftForm.jsx';
import styles from './DraftSection.module.css';
import { outdatedMessage } from './logic.js';

// The drafting form. Once the set has cases it is a closed row.
// onDraft: drafts, and returns how many cases were added.
// outdated: the cases that may not fit the new limit.
export default function DraftSection({ hasCases, outdated, onDraft, ...form }) {
  const [open, setOpen] = useState(false);
  const rowRef = useRef(null);

  function handleDraft() {
    if (onDraft() === 0) return;
    setOpen(false);
    // The pressed button is about to go, so focus moves to the row.
    requestAnimationFrame(() => rowRef.current?.focus());
  }

  return (
    <>
      {hasCases ? (
        <details
          open={open}
          onToggle={(event) => setOpen(event.currentTarget.open)}
        >
          <summary ref={rowRef} className={styles.summary}>
            <Sign name="arrow" isOpen={open} />
            Draft more cases
          </summary>
          <div className={styles.body}>
            <DraftForm {...form} onDraft={handleDraft} />
          </div>
        </details>
      ) : (
        <DraftForm {...form} onDraft={handleDraft} />
      )}
      {outdated.length > 0 && <Notice message={outdatedMessage(outdated)} />}
    </>
  );
}
