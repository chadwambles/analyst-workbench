import GrowingField from '../../components/GrowingField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { cutText } from '../../lib/cutText.js';
import { isFilled } from '../../lib/sheet/work.js';
import { findingsOf } from './check.js';
import { sheet } from './logic.js';
import styles from './QueryChecker.module.css';
import { TRAPS } from './traps.js';

const WHY = "Why that's fine";
const NOTE = `These are written rules, not AI. They look for ${TRAPS.length} traps and nothing else. They can miss one, and they can be wrong. If a finding is wrong, say why under "${WHY}".`;
const ABOUT_JOINS = ['leftjoin', 'nolink', 'distinct'];
const MOST_SHOWN = 200;
const { limit } = sheet.tables.lines.parts.why;

// One line of the query with what was found on it.
function Line({ line, number, findings, onChange }) {
  const { id, text, why } = line;
  return (
    <li className={styles.line}>
      <span className={styles.number}>{number}</span>
      <div className={styles.about}>
        <code className={styles.words}>
          {text.length > MOST_SHOWN ? `${cutText(text, MOST_SHOWN)}...` : text}
        </code>
        {findings.map((one) => (
          <div key={one.id} className={isFilled(why) ? styles.kept : undefined}>
            <h3 className={styles.name}>{one.name}</h3>
            <p>{one.why}</p>
            <p>{one.check}</p>
          </div>
        ))}
        <label className={styles.field} data-fields>
          <span className={styles.label}>{WHY}</span>
          <GrowingField
            fieldId={`${id}-why`}
            label={`${WHY}, line ${number}`}
            className={styles.text}
            prompt="such as: the column has no time in it"
            limit={limit}
            value={why}
            onChange={onChange}
          />
        </label>
      </div>
    </li>
  );
}

// R11.
export default function Found({ item: query, change }) {
  if (!query.lines.some(({ text }) => isFilled(text))) return null;
  const findings = findingsOf(query);
  const setWhy = (id) => (why) =>
    change((own) => ({
      ...own,
      lines: own.lines.map((line) =>
        line.id === id ? { ...line, why } : line,
      ),
    }));
  return (
    <ResultBox heading="What was found" note={NOTE}>
      {findings.length === 0 ? (
        <p>
          None of the {TRAPS.length} traps are in it. That doesn&apos;t mean the
          query is correct. It only means that these rules found nothing.
        </p>
      ) : (
        <ul className={styles.list} aria-label="Lines to look at">
          {query.lines.map((line, index) => {
            const mine = findings.filter((one) => one.line === index + 1);
            return (
              mine.length > 0 && (
                <Line
                  key={line.id}
                  line={line}
                  number={index + 1}
                  findings={mine}
                  onChange={setWhy(line.id)}
                />
              )
            );
          })}
        </ul>
      )}
      {findings.some(({ id }) => ABOUT_JOINS.includes(id)) && (
        <p className={styles.joins}>
          For joins that repeat or lose rows, there is the join checker.
        </p>
      )}
    </ResultBox>
  );
}
