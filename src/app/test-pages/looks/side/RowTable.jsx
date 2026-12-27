import { placeAfter } from './hooks.js';
import { Hollow } from './Status.jsx';
import { capital } from './words.js';
import styles from './RowTable.module.css';

const cellOf = (row, part) => row.cells.find((cell) => cell.part === part);

// Whether the next step is about this column of this row.
const isNext = (goTo, row, { part, score }) =>
  goTo?.row === row.id && [part, score].includes(goTo.part);

// The rows, only to read. layout: the columns of words.js. onChoose(id) shows a row in
// the panel, and onType(id, part) puts the cursor in one of its fields. onWalk(id) is
// for the arrow keys. onEnter(id) goes to its first field.
export default function RowTable({
  work,
  layout,
  chosenId,
  onChoose,
  onType,
  onWalk,
  onEnter,
}) {
  const { tool, rows, columns, next } = work;
  const labelOf = ({ part, label }) =>
    label ?? columns.find((column) => column.part === part).label;
  const goTo = next?.goTo;
  // One Tab stop for the whole table. The arrow keys do the rest.
  const stop = rows.some(({ id }) => id === chosenId) ? chosenId : rows[0]?.id;

  function press(event, row) {
    // Dragging over words to copy them is not a press.
    if (window.getSelection().toString()) return;
    if (event.target.closest('button')) return;
    const { part } = event.target.closest('[data-part]')?.dataset ?? {};
    const isField = part && cellOf(row, part)?.isShown;
    onType(row.id, isField ? part : columns[0].part);
  }

  function pressKey(event, row, index) {
    if (event.key === 'Enter') {
      event.preventDefault();
      return onEnter(row.id);
    }
    const place = placeAfter(event.key, index, rows.length, [
      'ArrowDown',
      'ArrowUp',
    ]);
    if (place === null) return undefined;
    event.preventDefault();
    return onWalk(rows[place].id);
  }

  return (
    <table className={styles.table} aria-label={tool.heading}>
      <colgroup>
        <col className={styles.numbers} />
        {layout.map(({ id, width }) => (
          // One column by itself takes all the room.
          <col key={id} style={layout.length > 1 ? { width } : undefined} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th scope="col">
            <span className={styles.unseen}>Number</span>
          </th>
          {layout.map((column) => (
            <th key={column.id} scope="col">
              {labelOf(column)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const isChosen = row.id === chosenId;
          const hasColumn = layout.some((column) => isNext(goTo, row, column));
          return (
            <tr
              key={row.id}
              data-row={row.id}
              className={isChosen ? styles.chosen : undefined}
              onClick={(event) => press(event, row)}
            >
              <td>
                <button
                  type="button"
                  className={styles.number}
                  data-row-button={row.id}
                  aria-label={`${capital(tool.words.row)} ${row.number}`}
                  aria-describedby="side-keys"
                  aria-current={isChosen ? 'true' : undefined}
                  tabIndex={row.id === stop ? 0 : -1}
                  onClick={() => onChoose(row.id)}
                  onKeyDown={(event) => pressKey(event, row, index)}
                >
                  {row.number}
                </button>
              </td>
              {layout.map((column, place) => {
                const { id, part, score, toWords } = column;
                const cell = cellOf(row, part);
                const words = toWords ? toWords(cell) : cell.words;
                // Beside the first words, when its own column is not in view.
                const isHere =
                  isNext(goTo, row, column) ||
                  (goTo?.row === row.id && !hasColumn && place === 0);
                const points = score && cellOf(row, score).value;
                return (
                  <td key={id} data-part={part}>
                    <span className={styles.cell}>
                      {isHere && (
                        <span className={styles.missing}>
                          <Hollow />
                          <span className={styles.unseen}>
                            What is missing:{' '}
                          </span>
                        </span>
                      )}
                      {score && (
                        <span
                          className={styles.score}
                          data-part={score}
                          data-own
                        >
                          {points}
                        </span>
                      )}
                      <span className={styles.words} data-own>
                        {words}
                      </span>
                    </span>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
