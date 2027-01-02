import { useLayoutEffect, useRef, useState } from 'react';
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
// keepsWhole: no value breaks in two, apart from the first column.
// totals: a pivot table. The first cell names its row, the last row is the total, and so is
// the last column when there are more than two. They stay in view while the rest scrolls.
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
  keepsWhole,
  textAt,
  totals = false,
}) {
  const boxRef = useRef(null);
  // Whether the table is wider than its box, so what stays needs an edge.
  const [isCut, setIsCut] = useState(false);
  useLayoutEffect(() => {
    if (!totals) return undefined;
    const box = boxRef.current;
    const look = () => setIsCut(box.scrollWidth > box.clientWidth);
    look();
    const watch = new ResizeObserver(look);
    watch.observe(box);
    watch.observe(box.firstElementChild);
    return () => watch.disconnect();
  }, [totals]);
  const isIn = (places, index) => [places].flat().includes(index);
  const isWide = totals && columns.length > 2;
  const isAligned = (words) => isNumber(words) || (isData && isDate(words));
  // The word on top is level with what is under it.
  const alignedAt = columns.map((_, index) => {
    const filled = rows
      .filter(({ quietAt }) => !isIn(quietAt, index))
      .map(({ cells }) => cells[index])
      .filter(Boolean);
    if (isIn(textAt, index) || (totals && index === 0)) return false;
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
    !(totals && index === 0) &&
    (!(isTight || totals) || alignedAt[index]) &&
    (isAligned(words) || (alignedAt[index] && isIn(quietAt, index)));

  return (
    // Nothing in here takes focus, so the box does, to scroll by keyboard.
    <div
      ref={boxRef}
      className={`${styles.scroll} ${isData ? styles.data : ''} ${isLong || totals ? styles.long : ''} ${totals ? styles.totals : ''} ${isWide ? styles.wide : ''} ${isCut ? styles.cut : ''}`}
      role="group"
      aria-label={`${name}, scrolls`}
      tabIndex={0}
    >
      <table
        className={`${styles.table} ${isTight || totals ? styles.tight : ''} ${keepsWhole ? styles.whole : ''}`}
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
                {isLong || totals ? (
                  <span className={styles.top}>{words}</span>
                ) : (
                  words
                )}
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
                  role={totals && index === 0 ? 'rowheader' : undefined}
                  className={`${isIn(warnAt, index) ? styles.warn : ''} ${isIn(quietAt, index) ? styles.quiet : ''} ${isOnRight(words, index, quietAt) ? styles.number : ''} ${index === narrowAt ? styles.narrow : ''}`}
                >
                  {totals && index === 0 ? (
                    <span className={styles.name}>{words}</span>
                  ) : (
                    words
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
