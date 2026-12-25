import { useState } from 'react';
import styles from './TitleField.module.css';

// The title of an item, edited in place. onRename gets every edit as it is
// typed. An empty name makes the title follow the work again.
export default function TitleField({
  label,
  title,
  renamed,
  limit,
  autoFocus,
  onRename,
}) {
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
      aria-label={label}
      autoComplete="off"
      autoFocus={autoFocus}
      maxLength={limit}
      value={draft?.text ?? title}
      onChange={(event) => handleChange(event.target.value)}
      // The name that a new item starts with is there to type over.
      onFocus={(event) => {
        if (autoFocus && !renamed) event.target.select();
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={handleKeyDown}
    />
  );
}
