import Button from '../../components/Button.jsx';
import Folded from '../../components/Folded.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import styles from './AiCost.module.css';
import { costOf, workedOut } from './cost.js';
import {
  aboutCost,
  COST_COLUMNS,
  costRows,
  matterLines,
  NOT_IN_IT,
  toTable,
} from './says.js';

const COST = 'What it costs';
const MATTERS = 'Which guess matters most';
const SUMS = 'How this was worked out';

// R9 and R10. Nothing is there until all of it can be worked out.
export default function Result({ item, copy }) {
  const cost = costOf(item);
  if (!cost) return null;
  const { lines, under } = matterLines(item);
  const named = (cells, index) => ({ id: index, cells, warnAt: null });
  return (
    <>
      <ResultBox
        heading={COST}
        note="These are written rules, not AI. Nothing here is sent anywhere. It is an estimate, and not an offer. Set a limit at your supplier, and check that it stops the use and doesn't only send a message."
        actions={
          <Button variant="quiet" onClick={() => copy(toTable(item), 'table')}>
            Copy table
          </Button>
        }
      >
        <ResultTable
          name={COST}
          isTight
          columns={[item.currency.trim(), ...COST_COLUMNS]}
          rows={costRows(item).map(named)}
        />
        <p className={styles.hint}>
          Low has every guess at its cheapest, and high every guess at its
          dearest. A month can still fall outside, when a guess is wrong.
        </p>
        {aboutCost(item).map((words) => (
          <p key={words} className={styles.read}>
            {words}
          </p>
        ))}
      </ResultBox>
      <Folded heading="What isn't in it">
        <ul className={styles.list}>
          {NOT_IN_IT.map((words) => (
            <li key={words}>{words}</li>
          ))}
        </ul>
      </Folded>
      <ResultBox heading={MATTERS} note={under}>
        {lines.length > 0 && (
          <ol className={styles.list}>
            {lines.map((words) => (
              <li key={words}>{words}</li>
            ))}
          </ol>
        )}
      </ResultBox>
      <Folded heading={SUMS}>
        <p className={styles.hint}>
          For the likely numbers. Nothing is rounded before the end.
        </p>
        <ResultTable
          name={SUMS}
          columns={['What', 'Sum', 'Result']}
          textAt={[0, 1]}
          rows={workedOut(item).map(({ words, sum, result }, index) =>
            named([words, sum, result], index),
          )}
        />
      </Folded>
    </>
  );
}
