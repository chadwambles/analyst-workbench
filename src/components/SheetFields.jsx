import { useState } from 'react';
import { ChoiceField, TextField } from './FormField.jsx';
import styles from './SheetTool.module.css';

// A group of fields of an item. view: { heading, hint, rows: [[part, ...]] }, where
// a row of two sits side by side when there is room. parts: { [part]: { label,
// hint, prompt, problem(item), settle(text), isShown(item) } }. A choice can have
// empty, the words for nothing chosen, canEmpty to go back to that, and choices, for
// longer words than the files have. A field that is being typed in stays, also when it
// would not show any more, and a row of two stays a row. The field goes at the first change
// after that, and not at once, because then a press would miss the button that moves.
export default function SheetFields({ sheet, item, view, parts, onChange }) {
  // The field that had the focus last: { id, item }, with item as it was when the
  // focus left, or null while it is there.
  const [last, setLast] = useState(null);
  const show = (part) => {
    const { choices, start, limit } = sheet.fields[part];
    const { problem, settle, hint, label, prompt, empty, canEmpty } =
      parts[part];
    const shared = {
      label,
      value: item[part],
      fieldId: `${item.id}-${part}`,
      onChange: (value) => onChange(part, value),
    };
    if (choices)
      return (
        <ChoiceField
          key={part}
          {...shared}
          choices={parts[part].choices ?? choices}
          // One that starts with a choice is never empty.
          empty={start ? null : empty}
          canEmpty={canEmpty}
          hint={hint}
        />
      );
    return (
      <TextField
        key={part}
        {...shared}
        limit={limit}
        prompt={prompt}
        hint={typeof hint === 'function' ? hint(item) : hint}
        problem={problem?.(item)}
        lineBreak=" "
        onSettle={() => {
          const settled = settle?.(item[part]) ?? item[part];
          if (settled !== item[part]) onChange(part, settled);
        }}
      />
    );
  };
  const rows = view.rows
    .map((row) => ({
      isPair: row.length > 1,
      row: row.filter(
        (part) =>
          (last?.id === `${item.id}-${part}` &&
            [null, item].includes(last.item)) ||
          (parts[part].isShown?.(item) ?? true),
      ),
      key: row.join(),
    }))
    .filter(({ row }) => row.length > 0);
  if (rows.length === 0) return null;
  return (
    <section
      className={styles.section}
      aria-label={view.heading}
      data-fields
      onFocus={({ target }) =>
        setLast({ id: target.dataset.fieldId, item: null })
      }
      onBlur={() => setLast((left) => left && { ...left, item })}
    >
      <h2 className={styles.heading}>{view.heading}</h2>
      {view.hint && <p className={styles.hint}>{view.hint}</p>}
      {rows.map(({ row, isPair, key }) =>
        isPair ? (
          <div key={key} className={styles.pair}>
            {row.map(show)}
          </div>
        ) : (
          show(row[0])
        ),
      )}
    </section>
  );
}
