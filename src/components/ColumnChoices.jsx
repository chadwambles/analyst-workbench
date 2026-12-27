import styles from './ColumnChoices.module.css';
import { ChoiceField } from './FormField.jsx';

const headingWords = (heading, index) =>
  heading.trim() || `Column ${index + 1}`;

// Which column of a file is which. parts: { [part]: label }. chosen: { [part]: the
// place of a heading, or null }. More fields can follow as children.
export default function ColumnChoices({
  parts,
  headings,
  chosen,
  onChoose,
  children,
}) {
  const choices = Object.fromEntries(
    headings.map((heading, index) => [index, headingWords(heading, index)]),
  );
  return (
    <div className={styles.columns}>
      {Object.entries(parts).map(([part, label]) => (
        <ChoiceField
          key={part}
          label={label}
          choices={choices}
          empty="Not in this file"
          canEmpty
          value={chosen[part] === null ? '' : String(chosen[part])}
          onChange={(value) =>
            onChoose({ ...chosen, [part]: value === '' ? null : Number(value) })
          }
        />
      ))}
      {children}
    </div>
  );
}
