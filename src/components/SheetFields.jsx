import { ChoiceField, TextField } from './FormField.jsx';
import styles from './SheetTool.module.css';

// A group of fields of an item. view: { heading, hint, rows: [[part, ...]] }, where
// a row of two sits side by side when there is room. parts: { [part]: { label,
// hint, prompt, problem(item), settle(text), isShown(item) } }.
export default function SheetFields({ sheet, item, view, parts, onChange }) {
  const show = (part) => {
    const { choices, limit } = sheet.fields[part];
    const { problem, settle, hint, label, prompt } = parts[part];
    const shared = {
      label,
      value: item[part],
      fieldId: `${item.id}-${part}`,
      onChange: (value) => onChange(part, value),
    };
    if (choices)
      return <ChoiceField key={part} {...shared} choices={choices} />;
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
    .map((row) => row.filter((part) => parts[part].isShown?.(item) ?? true))
    .filter((row) => row.length > 0);
  if (rows.length === 0) return null;
  return (
    <section className={styles.section} aria-label={view.heading} data-fields>
      <h2 className={styles.heading}>{view.heading}</h2>
      {view.hint && <p className={styles.hint}>{view.hint}</p>}
      {rows.map((row) =>
        row.length > 1 ? (
          <div key={row.join()} className={styles.pair}>
            {row.map(show)}
          </div>
        ) : (
          show(row[0])
        ),
      )}
    </section>
  );
}
