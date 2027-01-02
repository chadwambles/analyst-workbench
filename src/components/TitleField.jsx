import { useState } from 'react';
import styles from './TitleField.module.css';

// The title of an item, edited in place. onRename gets every edit as it is
// typed. An empty name makes the title follow the work again. isPrivate: the browser
// doesn't check its spelling, as it can send the words away for that.
export default function TitleField({
  label,
  title,
  renamed,
  limit,
  autoFocus,
  isPrivate,
  onRename,
}) {
  // While typing: the text, and the title and name from before it.
  const [draft, setDraft] = useState(null);
  const shown = draft?.text ?? title;

  function handleChange(typed) {
    const text = typed.replace(/\s*[\r\n]+\s*/g, ' ');
    const before = draft?.before ?? { title, name: renamed ? title : '' };
    setDraft({ text, before });
    onRename(text === before.title ? before.name : text);
  }

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing) return;
    // A title is one line, however it wraps.
    if (event.key === 'Enter') event.preventDefault();
    if (!draft) return;
    if (event.key === 'Escape') onRename(draft.before.name);
    if (event.key === 'Escape' || event.key === 'Enter') setDraft(null);
  }

  return (
    <span className={styles.box}>
      {/* Same text behind the field, so the box grows to fit it. */}
      <span className={styles.size} aria-hidden="true">
        {shown || ' '}
      </span>
      <textarea
        className={styles.title}
        data-title
        aria-label={label}
        autoComplete="off"
        spellCheck={isPrivate ? false : undefined}
        autoFocus={autoFocus}
        enterKeyHint="done"
        maxLength={limit}
        rows={1}
        value={shown}
        onChange={(event) => handleChange(event.target.value)}
        // The name that a new item starts with is there to type over.
        onFocus={(event) => {
          if (autoFocus && !renamed) event.target.select();
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={handleKeyDown}
      />
    </span>
  );
}
