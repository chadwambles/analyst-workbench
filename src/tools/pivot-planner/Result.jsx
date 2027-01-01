import { useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { isOrderOpen, isPeriodOpen } from './logic.js';
import { BLANK } from './pivot.js';
import { decimalsIn, showCell } from './numbers.js';
import styles from './PivotPlanner.module.css';
import { isOverTime, missingIn, rowsBy } from './question.js';
import { dateOrder } from './rows.js';
import { moreWords, shownOf } from './shown.js';
import { planOf } from './steps.js';
import { hasSides, linesUnder, NO_SHARES, resultCells } from './words.js';

const SPACE = 'data-result';

function waitFor(item, table, result) {
  if (item.columns.length === 0)
    return 'Open your rows, choose a question, and see the pivot table here.';
  if (!item.kind) return 'Choose a question, and see the pivot table here.';
  if (missingIn(item)) return 'It comes once the question is finished.';
  if (isOrderOpen(item))
    return table
      ? 'The numbers come once you say which comes first.'
      : 'Say which comes first and open the rows again, to see the numbers.';
  if (isPeriodOpen(item))
    return table
      ? 'The numbers come once you say what the period means.'
      : 'Say what the period means and open the rows again, to see the numbers.';
  if (!table)
    return Number(item.size) > 0
      ? 'The numbers are gone, because your rows are never saved. Open them again to see the numbers.'
      : 'Open your rows to see the numbers.';
  if (!result && dateOrder(table, item.date).openYear)
    return `The year isn't clear in some dates in ${item.date}, so there are no numbers yet.`;
  if (!result)
    return `The dates in ${item.date} can't be put in order, because some have the day first and others the month.`;
  return result.notes.includes('no-share') ? NO_SHARES : null;
}

function Table({ item, result, headings }) {
  const [times, setTimes] = useState(0);
  const { rows, columns } = shownOf(result, times);
  const more = moreWords(result, times);
  const decimals = useMemo(() => decimalsIn(result), [result]);
  const cells = (values, total) => [
    ...values
      .slice(0, columns)
      .map((number) => showCell(number, item, decimals)),
    showCell(total, item, decimals),
  ];
  return (
    <>
      <div {...{ [SPACE]: true }}>
        <ResultTable
          name="The result"
          totals
          columns={[
            headings[0],
            ...result.across.slice(0, columns),
            headings.at(-1),
          ]}
          rows={[
            ...result.rows
              .slice(0, rows)
              .map(({ label, values, total }, index) => ({
                id: `${index} ${label}`,
                cells: [label, ...cells(values, total)],
                quietAt: label === BLANK ? 0 : null,
              })),
            {
              id: 'total',
              cells: ['Total', ...cells(result.totals, result.total)],
            },
          ]}
        />
      </div>
      {more && (
        <div className={styles.press}>
          <Button
            variant="small"
            onClick={() => {
              flushSync(() => setTimes(times + 1));
              document.querySelector(`[${SPACE}] [tabindex]`).focus();
            }}
          >
            {more}
          </Button>
        </div>
      )}
    </>
  );
}

// R10. canSort: a total that means nothing has no order to look at.
export default function Result({ item, table, result, canSort, set, copy }) {
  const wait = waitFor(item, table, result);
  const hasTable = !wait && result;
  const plan = item.kind && !missingIn(item) ? planOf(item) : null;
  const headings = hasTable && [
    rowsBy(item),
    ...result.across,
    hasSides(item)
      ? 'Total'
      : plan[2].words.replace(', as % of the total', ', % of the total'),
  ];
  // A question of its own has a table of its own, and starts with 50 rows again.
  const { kind, by, across, date, step, filter, keepOnly } = item;
  const about = [kind, by, across, date, step, filter, keepOnly].join('\n');
  return (
    <ResultBox
      heading="The result"
      actions={
        hasTable && (
          <Button
            variant="quiet"
            onClick={() => copy(resultCells(item, result, headings), 'result')}
          >
            Copy the result
          </Button>
        )
      }
    >
      {plan && (
        <dl className={styles.plan} aria-label="What goes where">
          {plan.map(({ place, words }) => (
            <div key={place}>
              <dt>{place}</dt>
              <dd className={words ? '' : styles.none}>{words || 'Nothing'}</dd>
            </div>
          ))}
        </dl>
      )}
      {wait && <p className={styles.quiet}>{wait}</p>}
      {hasTable && (
        <>
          <Table key={about} item={item} result={result} headings={headings} />
          {canSort && !isOverTime(item) && (
            <label className={styles.check}>
              <input
                type="checkbox"
                data-field-id={`${item.id}-largest`}
                checked={item.largest === 'yes'}
                onChange={({ target }) =>
                  set({ largest: target.checked ? 'yes' : '' })
                }
              />
              <span>Largest first</span>
            </label>
          )}
          <div className={styles.lines}>
            {linesUnder(item, result).map((line) => (
              <p key={line} className={styles.small}>
                {line}
              </p>
            ))}
          </div>
        </>
      )}
    </ResultBox>
  );
}
