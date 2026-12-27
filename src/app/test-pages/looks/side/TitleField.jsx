import { useState } from 'react';
import styles from './TitleField.module.css';

// The title, which wraps and is never cut. An empty name makes it follow the work
// again, as the title field of the site does.
export default function TitleField({
  label,
  title,
  isRenamed,
  limit,
  onRename,
}) {
  // While typing: the text, and the title and name from before it.
  const [draft, setDraft] = useState(null);
  const shown = draft?.text ?? title;

  function change(text) {
    const before = draft?.before ?? { title, name: isRenamed ? title : '' };
    setDraft({ text, before });
    onRename(text === before.title ? before.name : text);
  }

  return (
    <span className={styles.box}>
      {/* The same text behind the field, so that it grows to fit. */}
      <span className={styles.size} aria-hidden="true">
        {shown || ' '}
      </span>
      <textarea
        className={styles.field}
        aria-label={label}
        data-title
        rows={1}
        autoComplete="off"
        enterKeyHint="done"
        maxLength={limit}
        value={shown}
        onChange={(event) =>
          change(event.target.value.replace(/\s*[\r\n]+\s*/g, ' '))
        }
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') event.preventDefault();
          if (!draft) return;
          if (event.key === 'Escape') onRename(draft.before.name);
          if (event.key === 'Escape' || event.key === 'Enter') setDraft(null);
        }}
      />
    </span>
  );
}
