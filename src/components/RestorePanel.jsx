import { useLayoutEffect, useRef } from 'react';
import { MOST_BYTES } from '../lib/back/backup.js';
import { focusPage } from '../lib/focusPage.js';
import Button from './Button.jsx';
import FileButton from './FileButton.jsx';
import styles from './ImportPanel.module.css';
import Notice from './Notice.jsx';

const Lines = ({ heading, lines, isWrong }) =>
  lines.length > 0 && (
    <div>
      <h3 className={styles.heading}>{heading}</h3>
      <ul className={styles.list} aria-label={heading}>
        {lines.map(({ title, detail, note }, index) => (
          <li key={index} className={styles.item}>
            <span className={styles.strong}>{title}</span>
            <span className={isWrong ? styles.problem : styles.detail}>
              {detail}
            </span>
            {note && <span>{note}</span>}
          </li>
        ))}
      </ul>
    </div>
  );

// What is in a backup, before anything is added. words: from previewWords. madeAt:
// the day in words, or ''. problem: why it could not be added. onFile: gets another
// file, see FileButton.
export default function RestorePanel({
  words,
  madeAt,
  problem,
  onAdd,
  onFile,
  onCancel,
}) {
  const { summary, button, cannot, here, can } = words;
  const boxRef = useRef(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    box.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return () => {
      if (box.contains(document.activeElement)) focusPage();
    };
  }, []);

  return (
    <section
      ref={boxRef}
      tabIndex={-1}
      className={styles.panel}
      aria-labelledby="restore-heading"
    >
      {problem && (
        <Notice key={problem.id} takeFocus message={problem.message} />
      )}
      <h1 id="restore-heading" className={styles.top}>
        Restore from a backup
      </h1>
      <div role="status" className={styles.result}>
        <p>{summary}</p>
        <p className={styles.detail}>
          {madeAt && `This backup is from ${madeAt}. `}Nothing you have is
          changed or replaced.
        </p>
      </div>
      <div className={styles.buttons}>
        {button && (
          <Button once onClick={onAdd}>
            {button}
          </Button>
        )}
        <FileButton
          accept=".json,application/json"
          limit={MOST_BYTES}
          onRead={onFile}
        >
          Choose another file
        </FileButton>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <Lines heading="Cannot be added" lines={cannot} isWrong />
      <Lines heading="Can be added" lines={can} />
      <Lines heading="Here already" lines={here} />
    </section>
  );
}
