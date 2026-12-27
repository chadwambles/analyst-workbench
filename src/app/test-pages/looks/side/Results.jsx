import { rankedRisks } from '../../../../tools/risk-log/logic.js';
import {
  leftOutLine,
  resultOf,
  verdictOf,
} from '../../../../tools/vendor-scorecard/points.js';
import { summaryOf } from '../../../../tools/vendor-scorecard/summary.js';
import { partsWithText } from '../../../../lib/textResult.js';
import Press from './Press.jsx';
import styles from './Results.module.css';

const NONE = 'None yet';

// Worked out by the tool, only to read. On a phone it is a list. head: the place of
// the cell each part of that list starts with. numbers: the place of a column that
// lines up on the right. Each cell: { words, isOwn, isNone }.
function ReadTable({ name, columns, rows, head = 0, numbers, isPhone }) {
  const look = ({ isNone }) => (isNone ? styles.none : undefined);
  if (isPhone) {
    return (
      <ul className={styles.list} aria-label={name}>
        {rows.map(({ id, cells }) => (
          <li key={id}>
            <p className={styles.head} data-own={cells[head].isOwn}>
              {cells[head].words}
            </p>
            {cells.map(
              (cell, place) =>
                place !== head &&
                cell.words && (
                  <p key={columns[place]}>
                    <span className={styles.label}>{columns[place]}:</span>{' '}
                    <span className={look(cell)} data-own={cell.isOwn}>
                      {cell.words}
                    </span>
                  </p>
                ),
            )}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <table className={styles.table} aria-label={name}>
      <thead>
        <tr>
          {columns.map((words, place) => (
            <th
              key={words}
              scope="col"
              className={place === numbers ? styles.number : undefined}
            >
              {words}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, cells }) => (
          <tr key={id}>
            {cells.map((cell, place) => (
              <td
                key={columns[place]}
                className={place === numbers ? styles.number : look(cell)}
                data-own={cell.isOwn}
              >
                {cell.words}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const own = (text, isNeeded = true) => {
  const words = text.trim();
  if (words) return { words, isOwn: true };
  return { words: isNeeded ? NONE : '', isNone: true };
};

// Rule R13 in specs/risk-log.md.
function Highest({ work, isPhone }) {
  const ranked = rankedRisks(work.item);
  const rated = new Set(ranked.map(({ number }) => number));
  const unrated = work.rows
    .map(({ number }) => number)
    .filter((number) => !rated.has(number));
  return (
    <div className={styles.result}>
      <div className={styles.top}>
        <p className={styles.note}>
          {unrated.length > 0 && `Not rated yet: ${unrated.join(', ')}.`}
        </p>
        <Press onClick={() => work.notHere('Copy table')}>Copy table</Press>
      </div>
      <ReadTable
        name="Highest risks first"
        columns={['Risk', 'Level', 'Sign to watch for', 'Owner', 'Next step']}
        isPhone={isPhone}
        rows={ranked.map(({ number, risk, level }) => ({
          id: risk.id,
          cells: [
            {
              words: `${number}. ${risk.event.trim() || NONE}`,
              isOwn: true,
              isNone: !risk.event.trim(),
            },
            { words: level },
            own(risk.trigger),
            own(risk.owner),
            own(risk.next, level === 'High'),
          ],
        }))}
      />
    </div>
  );
}

function mustWords({ failed, isOpen }, hasMusts) {
  if (!hasMusts) return 'None listed';
  if (failed.length > 0) return `Misses ${failed.length}: ${failed.join(', ')}`;
  return isOpen ? 'Not all scored yet' : 'Has them all';
}

// Rule R11 in specs/vendor-scorecard.md.
function Totals({ work, isPhone }) {
  const result = resultOf(work.item);
  const leftOut = leftOutLine(result);
  return (
    <div className={styles.result}>
      <p className={styles.verdict}>{verdictOf(result)}</p>
      {leftOut && <p>{leftOut}</p>}
      <ReadTable
        name="Totals"
        columns={['Place', 'Product', 'Total', 'Must-haves']}
        head={1}
        numbers={2}
        isPhone={isPhone}
        rows={result.rows.map((row) => ({
          id: row.number,
          cells: [
            { words: row.place ? `${row.place}` : 'Not in the ranking' },
            { words: row.name, isOwn: true },
            { words: `${row.total}` },
            { words: mustWords(row, result.hasMusts) },
          ],
        }))}
      />
      <p className={styles.note}>
        A total is a percentage of the most a product can get. &quot;Must
        have&quot; and &quot;A lot&quot; count three times, &quot;Some&quot;
        twice and &quot;A little&quot; once. Totals that are 5 or less apart
        count as a tie, which is a rule of thumb. If you can live without a
        must-have, choose &quot;A lot&quot; instead.
      </p>
    </div>
  );
}

// Rule R12 in specs/vendor-scorecard.md.
function Summary({ work }) {
  const summary = summaryOf(work.item);
  return (
    <div className={styles.result}>
      <div className={styles.top}>
        <h2 className={styles.head} data-own>
          {summary.title}
        </h2>
        <Press onClick={() => work.notHere('Copy summary')}>Copy summary</Press>
        <Press onClick={() => work.notHere('Copy as plain text')}>
          Copy as plain text
        </Press>
      </div>
      <div className={styles.text}>
        {partsWithText(summary).map(({ heading, text, items }, index) =>
          items ? (
            <div key={index}>
              <h3 className={styles.head}>{heading}</h3>
              <ul className={styles.points}>
                {items.map((words, place) => (
                  <li key={place}>{words}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p key={index}>
              {heading && <strong className={styles.head}>{heading}: </strong>}
              {text}
            </p>
          ),
        )}
      </div>
    </div>
  );
}

// The results there is something to show for, as tabs beside the table.
const RESULTS = {
  'risk-log': [
    {
      id: 'highest',
      name: 'Highest risks first',
      has: (item) => rankedRisks(item).length > 0,
      Show: Highest,
    },
  ],
  'vendor-scorecard': [
    { id: 'result', name: 'The result', has: resultOf, Show: Totals },
    { id: 'summary', name: 'The summary', has: summaryOf, Show: Summary },
  ],
  'process-map': [],
};

export default function Results({ toolId, tabId, ...props }) {
  const { Show } = RESULTS[toolId].find(({ id }) => id === tabId);
  return <Show {...props} />;
}

// eslint-disable-next-line react-refresh/only-export-components
export const resultTabs = (toolId, item) =>
  RESULTS[toolId].filter(({ has }) => has(item));
