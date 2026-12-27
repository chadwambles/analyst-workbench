import { useState } from 'react';
import styles from './Title.module.css';

// The title, edited in place, by the rules of components/TitleField.jsx. A long
// one wraps, so it is never cut.
export default function Title({ label, title, untitled, limit, onRename }) {
  const [draft, setDraft] = useState(null);
  const shown = draft?.text ?? title;

  function change(text) {
    const before = draft?.before ?? {
      title,
      name: title === untitled ? '' : title,
    };
    setDraft({ text, before });
    onRename(text === before.title ? before.name : text);
  }

  return (
    <h1 className={styles.title}>
      <span className={styles.size} aria-hidden="true">
        {shown || ' '}
      </span>
      <textarea
        className={styles.field}
        data-title
        aria-label={label}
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
    </h1>
  );
}
