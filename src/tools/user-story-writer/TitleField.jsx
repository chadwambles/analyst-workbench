import { useState } from 'react';
import { TITLE_LIMIT } from './logic.js';
import styles from './TitleField.module.css';

export default function TitleField({ title, onRename, autoFocus }) {
  // null until the visitor types, so the field keeps following the title.
  const [draft, setDraft] = useState(null);

  function save() {
    if (draft !== null && draft !== title) onRename(draft);
    setDraft(null);
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') save();
    if (event.key === 'Escape') setDraft(null);
  }

  return (
    <input
      type="text"
      className={styles.title}
      aria-label="Story title"
      autoComplete="off"
      autoFocus={autoFocus}
      maxLength={TITLE_LIMIT}
      value={draft ?? title}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={save}
      onKeyDown={handleKeyDown}
    />
  );
}
