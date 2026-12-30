import styles from './ResultTable.module.css';

// A table that a tool worked out, to read and not to type in. It scrolls in its
// own box. columns: the words on top. rows: [{ id, cells: [text], warnAt }], where
// warnAt is the place of a cell that says what is missing, a list of them, or null.
// isData: for rows of a file or a query. The box is never taller than the window,
// and a date stays on one line, as a number always does. isLong: the box shows about six
// rows, and the headings and the first column stay in view. narrowAt: the
// place of a column that is only as wide as its words. isTight: values
// of a few characters stay beside their answer. quietAt, of a row: the
// places of cells that aren't the visitor's own words, such as "empty". textAt: the
// places of columns that always start at the left, such as values as they were pasted.
const isDate = (words) => /^\d{4}-\d\d-\d\d$/.test(words);
// Broken in two, a number reads as a smaller one.
const isNumber = (words) => /^-?\d[\d,.]*%?$/.test(words);
// Numbers of rows, such as "2, 3, 7". One of them alone starts where the others do.
const isList = (words) => /^\d+(, \d+)+$/.test(words);

export default function ResultTable({
  name,
  columns,
  rows,
  isData,
  isLong,
  narrowAt,
  isTight,
  textAt,
}) {
  const isIn = (places, index) => [places].flat().includes(index);
  const isAligned = (words) => isNumber(words) || (isData && isDate(words));
  // The word on top is level with what is under it.
  const alignedAt = columns.map((_, index) => {
    const filled = rows
      .filter(({ quietAt }) => !isIn(quietAt, index))
      .map(({ cells }) => cells[index])
      .filter(Boolean);
    if (isIn(textAt, index)) return false;
    return filled.length > 0 && filled.every(isAligned);
  });

  const hasList = columns.map((_, index) =>
    rows.some(({ cells }) => isList(cells[index])),
  );
  // A quiet cell, such as "not found", goes with the column that it is in.
  // In a tight table, the whole column is on one side.
  const isOnRight = (words, index, quietAt) =>
    !hasList[index] &&
    !isIn(textAt, index) &&
    (!isTight || alignedAt[index]) &&
    (isAligned(words) || (alignedAt[index] && isIn(quietAt, index)));

  return (
    // Nothing in here takes focus, so the box does, to scroll by keyboard.
    <div
      className={`${styles.scroll} ${isData ? styles.data : ''} ${isLong ? styles.long : ''}`}
      role="group"
      aria-label={`${name}, scrolls`}
      tabIndex={0}
    >
      <table
        className={`${styles.table} ${isTight ? styles.tight : ''}`}
        aria-label={name}
      >
        <thead>
          <tr>
            {columns.map((words, index) => (
              <th
                key={index}
                scope="col"
                className={`${alignedAt[index] ? styles.number : ''} ${index === narrowAt ? styles.narrow : ''}`}
              >
                {isLong ? <span className={styles.top}>{words}</span> : words}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, cells, warnAt, quietAt }) => (
            <tr key={id}>
              {cells.map((words, index) => (
                <td
                  key={index}
                  className={`${isIn(warnAt, index) ? styles.warn : ''} ${isIn(quietAt, index) ? styles.quiet : ''} ${isOnRight(words, index, quietAt) ? styles.number : ''} ${index === narrowAt ? styles.narrow : ''}`}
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
