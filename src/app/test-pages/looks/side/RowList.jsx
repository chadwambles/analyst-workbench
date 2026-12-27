import { Hollow } from './Status.jsx';
import styles from './RowList.module.css';

// The rows on a phone. A press opens one on a screen of its own.
export default function RowList({ work, inShort, onChoose }) {
  const { tool, rows, columns, next } = work;
  return (
    <ol className={styles.list} aria-label={tool.heading}>
      {rows.map((row) => {
        const cellOf = (part) => row.cells.find((cell) => cell.part === part);
        const { head, line, more } = inShort(cellOf, columns);
        const { words, prompt } = cellOf(head);
        const isNext = next?.goTo.row === row.id;
        return (
          <li key={row.id}>
            <button
              type="button"
              className={styles.row}
              data-row-button={row.id}
              onClick={() => onChoose(row.id)}
            >
              <span className={styles.number}>{row.number}</span>
              <span className={styles.about}>
                {words.trim() ? (
                  <span data-own>{words}</span>
                ) : (
                  <span className={styles.prompt}>{prompt}</span>
                )}
                {line && (
                  <span className={styles.line} data-own>
                    {line}
                  </span>
                )}
                {more && (
                  <span className={styles.line} data-own>
                    {more}
                  </span>
                )}
              </span>
              {isNext && (
                <span className={styles.missing}>
                  <Hollow />
                  <span className={styles.unseen}>What is missing</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
