import { partsWithText } from '../../../../lib/textResult.js';
import { isFilled } from '../../../../lib/sheet/work.js';
import { findingOf, lineOf } from '../../../../tools/risk-log/findings.js';
import { rankedRisks } from '../../../../tools/risk-log/logic.js';
import {
  leftOutLine,
  resultOf,
  verdictOf,
} from '../../../../tools/vendor-scorecard/points.js';
import { summaryOf } from '../../../../tools/vendor-scorecard/summary.js';
import Press from './Press.jsx';
import styles from './Results.module.css';
import Section from './Section.jsx';

// The words are those of the tools' Found.jsx, Highest.jsx and index.jsx.

export function Found({ item: { risks } }) {
  if (!risks.some(({ event }) => isFilled(event))) return null;
  const rows = risks
    .map(({ id, event, keep }, index) => {
      const finding = findingOf(event);
      return {
        id,
        number: index + 1,
        event: event.trim(),
        line: finding && lineOf(finding),
        keep: keep.trim(),
      };
    })
    .filter(({ line }) => line);
  return (
    <Section
      heading="What was found"
      note={`This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`}
    >
      {rows.length === 0 ? (
        <p>
          Nothing vague, and nothing that has already happened. Now ask the
          person who would have to fix it what you missed.
        </p>
      ) : (
        <ul className={styles.found} aria-label="Risks with something found">
          {rows.map(({ id, number, event, line, keep }) => (
            <li key={id} className={styles.finding}>
              <span className={styles.number}>{number}</span>
              <div>
                <p data-own className={styles.own}>
                  {event}
                </p>
                <p className={keep ? styles.quiet : styles.strong}>{line}</p>
                {keep && (
                  <p>
                    Kept: <span data-own>{keep}</span>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

// A table to read. rows: [{ id, cells: [{ words, isOwn, isNumber }] }]. On a phone
// each row is a small list, with the names of the columns in it.
function Table({ name, columns, rows }) {
  return (
    <table className={styles.table} role="table" aria-label={name}>
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((words, index) => (
            <th
              key={words}
              role="columnheader"
              scope="col"
              className={rows[0].cells[index].isNumber ? styles.right : ''}
            >
              {words}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(({ id, cells }) => (
          <tr key={id} role="row">
            {cells.map(({ words, isOwn, isNumber }, index) => (
              <td
                key={columns[index]}
                role="cell"
                data-name={columns[index]}
                data-own={isOwn ? '' : undefined}
                className={`${isOwn ? styles.own : ''} ${isNumber ? styles.right : ''}`}
              >
                {words}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const HIGHEST = 'Highest risks first';
const NONE = 'None yet';
const own = (text) => {
  const words = text.trim();
  return { words: words || NONE, isOwn: words !== '' };
};

export function Highest({ item, work }) {
  const ranked = rankedRisks(item);
  if (ranked.length === 0) return null;
  const rated = new Set(ranked.map(({ number }) => number));
  const unrated = item.risks
    .map((_, index) => index + 1)
    .filter((number) => !rated.has(number));
  return (
    <Section
      heading={HIGHEST}
      actions={
        <Press onClick={() => work.notHere('Copy table')}>Copy table</Press>
      }
      note={
        unrated.length > 0 ? `Not rated yet: ${unrated.join(', ')}.` : undefined
      }
    >
      <Table
        name={HIGHEST}
        columns={['Risk', 'Level', 'Sign to watch for', 'Owner', 'Next step']}
        rows={ranked.map(({ number, risk, level }) => ({
          id: risk.id,
          cells: [
            {
              words: `${number}. ${risk.event.trim() || NONE}`,
              isOwn: isFilled(risk.event),
            },
            { words: level },
            own(risk.trigger),
            own(risk.owner),
            isFilled(risk.next) || level === 'High'
              ? own(risk.next)
              : { words: '' },
          ],
        }))}
      />
    </Section>
  );
}

function mustWords({ failed, isOpen }, hasMusts) {
  if (!hasMusts) return 'None listed';
  if (failed.length > 0) return `Misses ${failed.length}: ${failed.join(', ')}`;
  return isOpen ? 'Not all scored yet' : 'Has them all';
}

export function Result({ item }) {
  const result = resultOf(item);
  if (!result) return null;
  const leftOut = leftOutLine(result);
  return (
    <Section
      heading="The result"
      note={
        'A total is a percentage of the most a product can get. "Must have" and "A lot" count three times, "Some" twice and "A little" once. Totals that are 5 or less apart count as a tie, which is a rule of thumb. If you can live without a must-have, choose "A lot" instead.'
      }
    >
      <p className={styles.verdict}>{verdictOf(result)}</p>
      <Table
        name="Totals"
        columns={['Place', 'Product', 'Total', 'Must-haves']}
        rows={result.rows.map((row) => ({
          id: row.number,
          cells: [
            { words: row.place ? `${row.place}` : 'Not in the ranking' },
            { words: row.name, isOwn: true },
            { words: `${row.total}`, isNumber: true },
            { words: mustWords(row, result.hasMusts) },
          ],
        }))}
      />
      {leftOut && <p>{leftOut}</p>}
    </Section>
  );
}

export function Summary({ item, work }) {
  const summary = summaryOf(item);
  if (!summary) return null;
  return (
    <Section
      heading="The summary"
      actions={['Copy summary', 'Copy as plain text'].map((words) => (
        <Press key={words} onClick={() => work.notHere(words)}>
          {words}
        </Press>
      ))}
    >
      <div className={styles.summary}>
        <p data-own className={styles.own}>
          {summary.title}
        </p>
        {partsWithText(summary).map(({ heading, text, items }, index) => (
          <div key={index}>
            {heading && <h3 className={styles.strong}>{heading}</h3>}
            {text && <p className={styles.own}>{text}</p>}
            {items && (
              <ul className={styles.items}>
                {items.map((words) => (
                  <li key={words}>{words}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </Section>
  );
}
