import { useState } from 'react';
import Drawing from '../../../../components/Drawing.jsx';
import { measureText, useFont } from '../../../../lib/drawing.js';
import { isFilled } from '../../../../lib/sheet/work.js';
import { partsWithText } from '../../../../lib/textResult.js';
import { layOut, toShapes } from '../../../../tools/process-map/diagram.js';
import { rankedRisks } from '../../../../tools/risk-log/logic.js';
import {
  leftOutLine,
  resultOf,
  verdictOf,
} from '../../../../tools/vendor-scorecard/points.js';
import { summaryOf } from '../../../../tools/vendor-scorecard/summary.js';
import parts from './parts.module.css';
import styles from './Results.module.css';
import Section from './Section.jsx';

const Press = ({ children, onClick }) => (
  <button type="button" className={parts.button} onClick={onClick}>
    {children}
  </button>
);

// A table to read. columns: [{ words, isNumber }]. rows: [{ id, cells: [text] }].
// quiet: the words that say something isn't there yet. On a phone each row is a
// short list. isNarrow: only as wide as its words.
function ReadTable({ name, columns, rows, quiet = [], isNarrow }) {
  return (
    <table
      className={`${styles.table} ${isNarrow ? styles.narrow : ''}`}
      aria-label={name}
    >
      <thead>
        <tr>
          {columns.map(({ words, isNumber }) => (
            <th
              key={words}
              scope="col"
              className={isNumber ? styles.number : undefined}
            >
              {words}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, cells }) => (
          <tr key={id}>
            {cells.map((words, index) => (
              <td
                key={index}
                data-label={columns[index].words}
                className={`${columns[index].isNumber ? styles.number : ''} ${quiet.some((one) => words.endsWith(one)) ? styles.quiet : ''} ${words === '' ? styles.nothing : ''}`}
              >
                <span
                  data-own={
                    quiet.some((one) => words.endsWith(one)) ? undefined : true
                  }
                >
                  {words}
                </span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// R12 of the risk log, as in Found.jsx.
function Found({ item: { risks }, rows }) {
  if (!risks.some(({ event }) => isFilled(event))) return null;
  const found = rows.filter(({ findings }) => findings.length > 0);
  return (
    <Section
      heading="What was found"
      note={`This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`}
    >
      {found.length === 0 ? (
        <p>
          Nothing vague, and nothing that has already happened. Now ask the
          person who would have to fix it what you missed.
        </p>
      ) : (
        <ul aria-label="Risks with something found" className={styles.found}>
          {found.map(({ id, number, findings }) => {
            const risk = risks.find((one) => one.id === id);
            return (
              <li key={id}>
                <p data-own>
                  {number}. {risk.event.trim()}
                </p>
                {findings.map((line) => (
                  <p key={line} className={styles.quiet}>
                    {line}
                  </p>
                ))}
                {isFilled(risk.keep) && (
                  <p>
                    Kept: <span data-own>{risk.keep.trim()}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

const NONE = 'None yet';

// R13 of the risk log, as in Highest.jsx.
function Highest({ item, notHere }) {
  const ranked = rankedRisks(item);
  if (ranked.length === 0) return null;
  const rated = new Set(ranked.map(({ number }) => number));
  const unrated = item.risks
    .map((_, index) => index + 1)
    .filter((number) => !rated.has(number));
  return (
    <Section
      heading="Highest risks first"
      actions={<Press onClick={() => notHere('Copy table')}>Copy table</Press>}
      note={
        unrated.length > 0 ? `Not rated yet: ${unrated.join(', ')}.` : undefined
      }
    >
      <ReadTable
        name="Highest risks first"
        quiet={[NONE]}
        columns={[
          { words: 'Risk' },
          { words: 'Level' },
          { words: 'Sign to watch for' },
          { words: 'Owner' },
          { words: 'Next step' },
        ]}
        rows={ranked.map(({ number, risk, level }) => ({
          id: risk.id,
          cells: [
            `${number}. ${risk.event.trim() || NONE}`,
            level,
            risk.trigger.trim() || NONE,
            risk.owner.trim() || NONE,
            risk.next.trim() || (level === 'High' ? NONE : ''),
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

// R11 of the vendor scorecard.
function Result({ item }) {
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
      <p>{verdictOf(result)}</p>
      <ReadTable
        name="Totals"
        isNarrow
        columns={[
          { words: 'Place' },
          { words: 'Product' },
          { words: 'Total', isNumber: true },
          { words: 'Must-haves' },
        ]}
        rows={result.rows.map((row) => ({
          id: row.number,
          cells: [
            row.place ? `${row.place}` : 'Not in the ranking',
            row.name,
            `${row.total}`,
            mustWords(row, result.hasMusts),
          ],
        }))}
      />
      {leftOut && <p>{leftOut}</p>}
    </Section>
  );
}

// R12 of the vendor scorecard.
function Summary({ item, notHere }) {
  const summary = summaryOf(item);
  if (!summary) return null;
  return (
    <Section
      heading="The summary"
      actions={
        <span className={styles.actions}>
          <Press onClick={() => notHere('Copy summary')}>Copy summary</Press>
          <Press onClick={() => notHere('Copy as plain text')}>
            Copy as plain text
          </Press>
        </span>
      }
    >
      <h3 className={styles.name} data-own>
        {summary.title}
      </h3>
      {partsWithText(summary).map(({ heading, text, items }, index) =>
        items ? (
          <div key={index}>
            <h4 className={styles.name}>{heading}</h4>
            <ul className={styles.points}>
              {items.map((words) => (
                <li key={words}>{words}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p key={index}>
            {heading && <span className={styles.name}>{heading}: </span>}
            {text}
          </p>
        ),
      )}
    </Section>
  );
}

// R5 of the process map. typing: { id, who }, who did a step before the visitor
// started to type there. The lanes would jump with every letter.
function Diagram({ item, typing, notHere }) {
  useFont();
  if (!item.steps.some(({ name }) => isFilled(name))) return null;
  const steps = item.steps.map((step) =>
    step.id === typing?.id ? { ...step, who: typing.who } : step,
  );
  const drawing = layOut(steps, measureText);
  return (
    <Section
      heading="Diagram"
      actions={
        <Press onClick={() => notHere('Download picture')}>
          Download picture
        </Press>
      }
    >
      <Drawing
        name="Diagram"
        label={`Diagram of ${item.title}. The table of steps above says the same in words.`}
        width={drawing.width}
        height={drawing.height}
        shapes={toShapes(drawing)}
      />
    </Section>
  );
}

// What the agent instructions are, in the words of AgentInstructions.
export function Instructions({ task, item, notHere }) {
  const [id] = useState('unfold-instructions');
  return (
    <section id={id} tabIndex={-1} className={styles.instructions}>
      <h2 className={styles.heading}>
        Like this tool? Here are the agentic instructions.
      </h2>
      <p>Teach your own AI agent to {task} the way this tool does.</p>
      <div className={styles.ways}>
        <div>
          <Press onClick={() => notHere('Copy instructions')}>
            Copy instructions
          </Press>
          <p className={parts.small}>Use it once. Paste it into any AI chat.</p>
        </div>
        <div>
          <Press onClick={() => notHere('Download skill')}>
            Download skill
          </Press>
          <p className={parts.small}>
            Keep it. Add it to an agent that supports skills, and it is there
            whenever you ask for {item}.
          </p>
        </div>
      </div>
    </section>
  );
}

// What each tool works out, under its rows.
export default function Results({ work, toolId, typing }) {
  const { item, rows, notHere } = work;
  if (toolId === 'risk-log')
    return (
      <>
        <Found item={item} rows={rows} />
        <Highest item={item} notHere={notHere} />
      </>
    );
  if (toolId === 'vendor-scorecard')
    return (
      <>
        <Result item={item} />
        <Summary item={item} notHere={notHere} />
      </>
    );
  return <Diagram item={item} typing={typing} notHere={notHere} />;
}
