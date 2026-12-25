import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { boardOf, boardText } from './board.js';
import styles from './Board.module.css';

// The roadmap in three columns. Rule R13 in specs/outcome-roadmap.md.
export default function Board({ item, copy }) {
  const board = boardOf(item);
  if (!board) return null;
  const { columns, missing } = board;
  return (
    <ResultBox
      heading="The roadmap"
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(boardText(item), 'roadmap')}
        >
          Copy roadmap
        </Button>
      }
      note={
        missing.length > 0 &&
        `Items not on it yet: ${missing.join(', ')}. Say what you will do and when.`
      }
    >
      <div className={styles.columns}>
        {columns.map(({ name, items }) => (
          <div
            key={name}
            role="group"
            aria-label={name}
            className={styles.column}
          >
            <h3 className={styles.name}>{name}</h3>
            {items.length === 0 && <p className={styles.empty}>Nothing yet</p>}
            {items.map(({ id, text, lines }) => (
              <div key={id} className={styles.item}>
                <p className={styles.text}>{text}</p>
                {lines.map((line, index) => (
                  <p key={index}>{line}</p>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </ResultBox>
  );
}
