import { useState } from 'react';
import { TitleCell } from './Cell.jsx';
import styles from './Title.module.css';

// The title, edited in place. An empty name makes it follow the work again.
export default function Title({ item, tool, onRename }) {
  const { title } = item;
  // While typing: the text, and the title and name from before it.
  const [draft, setDraft] = useState(null);

  function change(text) {
    const before = draft?.before ?? {
      title,
      name: title === tool.untitled ? '' : title,
    };
    setDraft({ text, before });
    onRename(text === before.title ? before.name : text);
  }

  return (
    <div
      className={styles.title}
      data-fields
      onBlur={() => setDraft(null)}
      onKeyDown={({ key }) => {
        if (key === 'Enter') setDraft(null);
      }}
    >
      <TitleCell
        fieldId={`${item.id}-title`}
        label={tool.titleLabel}
        limit={tool.titleLimit}
        value={draft?.text ?? title}
        onChange={change}
      />
    </div>
  );
}
