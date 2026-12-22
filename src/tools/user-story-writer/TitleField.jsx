import { useState } from 'react';
import { TITLE_LIMIT } from './logic.js';
import styles from './TitleField.module.css';

// onRename gets every edit as it is typed. An empty name makes the title
// follow the sentence again.
export default function TitleField({ title, renamed, autoFocus, onRename }) {
  // While typing: the text, and the title and name from before it.
  const [draft, setDraft] = useState(null);

  function handleChange(text) {
    const before = draft?.before ?? { title, name: renamed ? title : '' };
    setDraft({ text, before });
    onRename(text === before.title ? before.name : text);
  }

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing || !draft) return;
    if (event.key === 'Escape') onRename(draft.before.name);
    if (event.key === 'Escape' || event.key === 'Enter') setDraft(null);
  }

  return (
    <input
      type="text"
      className={styles.title}
      aria-label="Story title"
      autoComplete="off"
      autoFocus={autoFocus}
      maxLength={TITLE_LIMIT}
      value={draft?.text ?? title}
      onChange={(event) => handleChange(event.target.value)}
      onBlur={() => setDraft(null)}
      onKeyDown={handleKeyDown}
    />
  );
}
