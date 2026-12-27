import { Fragment } from 'react';
import { Link } from 'react-router';
import Field from './Field.jsx';
import Press from './Press.jsx';
import { capital } from './words.js';
import styles from './Panels.module.css';

const guideOf = (toolId) => `/tools/${toolId}/guide`;

// How wide a field is, in a panel of six parts. The process map has a wide panel.
function spanOf(part, isWide) {
  if (/^(chance|impact|score\d|proof\d)$/.test(part)) return 'half';
  if (!isWide) return undefined;
  return { name: 'most', who: 'third', next: 'half', ifNo: 'half' }[part];
}

// Everything about one row.
export function RowFields({ work, row, isWide, onDelete }) {
  const { tool, rows, changeRow, moveRow } = work;
  const shown = row.cells.filter(({ isShown }) => isShown);
  const change = (part, value) => changeRow(row.id, part, value);
  return (
    <div className={styles.fields} data-fields>
      {shown.map((cell, index) => {
        const { part, label, product } = cell;
        const isFirst = product && shown[index - 1]?.product !== product;
        return (
          <Fragment key={part}>
            {isFirst && (
              <h3 className={styles.product} data-own>
                {product}
              </h3>
            )}
            <Field
              owner={row.id}
              field={cell}
              // Under the name of the product, one word is enough.
              name={product && capital(label.slice(product.length + 2))}
              empty={
                part === 'ifNo' && !row.cells[0].words.trim().endsWith('?')
                  ? 'Not a question'
                  : undefined
              }
              span={spanOf(part, isWide)}
              onChange={change}
            >
              {part === 'event' && row.findings.length > 0 && (
                <p className={styles.finding}>{row.findings.join(' ')}</p>
              )}
            </Field>
          </Fragment>
        );
      })}
      <div className={styles.end}>
        {moveRow && (
          <label className={styles.place}>
            <span className={styles.quiet}>Place</span>
            <select
              className={styles.choice}
              data-field-id={`${row.id}-place`}
              value={row.number}
              onChange={(event) => moveRow(row.id, event.target.value)}
            >
              {rows.map(({ number }) => (
                <option key={number}>{number}</option>
              ))}
            </select>
          </label>
        )}
        <Press
          once
          aria-label={`Delete ${tool.words.row} ${row.number}`}
          onClick={() => onDelete(row.id)}
        >
          Delete
        </Press>
      </div>
    </div>
  );
}

// What was found in the words of each risk. Rule R12 in specs/risk-log.md.
function Found({ rows }) {
  const cellOf = (row, part) => row.cells.find((cell) => cell.part === part);
  if (!rows.some((row) => cellOf(row, 'event').value.trim())) return null;
  const found = rows.filter(({ findings }) => findings.length > 0);
  return (
    <section className={styles.part}>
      <h3 className={styles.heading}>What was found</h3>
      {found.length === 0 ? (
        <p>
          Nothing vague, and nothing that has already happened. Now ask the
          person who would have to fix it what you missed.
        </p>
      ) : (
        <ul className={styles.found} aria-label="Risks with something found">
          {found.map((row) => {
            const reason = cellOf(row, 'keep').value.trim();
            return (
              <li key={row.id}>
                <span className={styles.quiet}>{row.number}</span>
                <div>
                  <p data-own>{cellOf(row, 'event').value.trim()}</p>
                  {row.findings.map((line) => (
                    <p key={line} className={styles.finding}>
                      {line}
                    </p>
                  ))}
                  {reason && <p>Kept: {reason}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className={styles.quiet}>
        This check looks for certain words. It isn&apos;t AI. It can miss
        things, and it can be wrong. If a finding is wrong, write why under
        &quot;Keep it because&quot;.
      </p>
    </section>
  );
}

// Everything about the whole item: its own fields, what was found, and the counts.
export function AboutItem({ toolId, work, hideCounts }) {
  const { tool, item, fields, offered, rows, counts } = work;
  return (
    <div className={styles.about}>
      {(fields.length > 0 || offered) && (
        <div className={styles.fields} data-fields>
          {fields.map((field) => (
            <Field
              key={field.part}
              owner={item.id}
              field={field}
              onChange={work.changeField}
            />
          ))}
          {offered && (
            <div className={styles.end}>
              <Press onClick={() => work.openField(offered.part)}>
                {offered.words}
              </Press>
            </div>
          )}
        </div>
      )}
      {toolId === 'risk-log' && <Found rows={rows} />}
      <section className={styles.part}>
        {/* The process map has them under its table. */}
        {!hideCounts && (
          <ul className={styles.counts} aria-label="Counts">
            {counts.map(({ id, count, words }) => (
              <li key={id}>
                {count} {words}
              </li>
            ))}
          </ul>
        )}
        {/* An empty table shows them itself. */}
        {rows.length > 0 &&
          tool.hints.map((hint) => (
            <p key={hint} className={styles.quiet}>
              {hint}
            </p>
          ))}
        <p>
          <Link to={guideOf(toolId)} className={styles.link}>
            Read the guide
          </Link>
        </p>
      </section>
    </div>
  );
}

// The same words as AgentInstructions in components/, without the long text.
export function AgentPart({ toolId, work, item }) {
  return (
    <div className={styles.about}>
      <p>
        Teach your own AI agent to {work.tool.skillTask} the way this tool does.
      </p>
      <div>
        <Press
          className={styles.first}
          onClick={() => work.notHere('Copy instructions')}
        >
          Copy instructions
        </Press>
        <p className={styles.quiet}>Use it once. Paste it into any AI chat.</p>
      </div>
      <div>
        <Press
          className={styles.first}
          onClick={() => work.notHere('Download skill')}
        >
          Download skill
        </Press>
        <p className={styles.quiet}>
          Keep it. Add it to an agent that supports skills, and it is there
          whenever you ask for {item}.
        </p>
      </div>
      <p>
        <Link
          to={`${guideOf(toolId)}#how-to-add-a-skill`}
          className={styles.link}
        >
          How to add a skill
        </Link>
      </p>
    </div>
  );
}
