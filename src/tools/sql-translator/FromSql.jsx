import Button from '../../components/Button.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import QueryBox from '../../components/QueryBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import Explanation from './Explanation.jsx';
import { explanationOf, sheet } from './logic.js';
import { linesWords } from './shown.js';
import styles from './SqlTranslator.module.css';
import { useMark } from './useMark.js';
import { useRest } from '../../lib/useRest.js';

const EXAMPLE = `SELECT region, SUM(amount) AS total
FROM orders
WHERE status = 'paid'
GROUP BY region`;
const NOTE =
  'This says what the query does. The query checker, another tool here, looks for common mistakes in it.';
const REST = 400;

// The query on the left, and what it does on the right.
export default function FromSql({ item, change, went }) {
  const { marked, onMark, clear, boxRef, backRef, goBack } = useMark(went);
  const found = explanationOf(useRest(item, REST));
  const { open, statements } = found;
  return (
    <div className={styles.frame}>
      <div className={styles.sides}>
        <div className={`${styles.side} ${styles.stays}`}>
          <QueryBox
            item={item}
            change={(own) => {
              clear();
              change(own);
            }}
            example={EXAMPLE}
            advice="Translate one query at a time."
            isNumbered
            marked={marked}
            warn={open[0]?.line}
            boxRef={boxRef}
            foot={
              goBack && (
                <div className={styles.back}>
                  <Button ref={backRef} variant="quiet" onClick={goBack}>
                    Back to where you were
                  </Button>
                </div>
              )
            }
          />
          <div className={styles.database}>
            <ChoiceField
              label="Database"
              fieldId={`${item.id}-database`}
              choices={sheet.fields.database.choices}
              value={item.database}
              onChange={(database) => {
                clear();
                change((own) => ({ ...own, database }));
              }}
            />
          </div>
        </div>
        <div className={styles.side}>
          <ResultBox
            heading="In plain words"
            note={statements.length > 0 ? NOTE : undefined}
          >
            <Explanation of={found} mark={{ marked, onMark }} />
          </ResultBox>
          <p aria-live="polite" className={styles.unseen}>
            {marked?.id &&
              `${linesWords(marked)} ${marked.from === marked.to ? 'is' : 'are'} marked in the query.`}
          </p>
        </div>
      </div>
    </div>
  );
}
