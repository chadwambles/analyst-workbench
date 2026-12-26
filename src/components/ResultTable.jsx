import styles from './ResultTable.module.css';

// A table that a tool worked out, to read and not to type in. It scrolls in its
// own box. columns: the words on top. rows: [{ id, cells: [text], warnAt }], where
// warnAt is the place of a cell that says what is missing, a list of them, or null.
// keepDates: a date stays on one line, as a number always does.
const isDate = (words) => /^\d{4}-\d\d-\d\d$/.test(words);
// Broken in two, a number reads as a smaller one.
const isNumber = (words) => /^-?\d[\d,.]*%?$/.test(words);

export default function ResultTable({ name, columns, rows, keepDates }) {
  return (
    // Nothing in here takes focus, so the box does, to scroll by keyboard.
    <div
      className={styles.scroll}
      role="group"
      aria-label={`${name}, scrolls`}
      tabIndex={0}
    >
      <table className={styles.table} aria-label={name}>
        <thead>
          <tr>
            {columns.map((words, index) => (
              <th key={index} scope="col">
                {words}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, cells, warnAt }) => (
            <tr key={id}>
              {cells.map((words, index) => (
                <td
                  key={index}
                  className={`${[warnAt].flat().includes(index) ? styles.warn : ''} ${isNumber(words) || (keepDates && isDate(words)) ? styles.number : ''}`}
                >
                  {words}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
