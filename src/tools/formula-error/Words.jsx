import styles from './FormulaErrors.module.css';

// A text of causes.js, in which a formula to type is between backticks. One backtick by
// itself is the key of that name.
export default function Words({ children: text }) {
  return text.split(/`([^`]+)`/).map((part, index) =>
    index % 2 ? (
      <code key={index} className={styles.code}>
        {part}
      </code>
    ) : (
      part
    ),
  );
}
