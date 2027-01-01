import { useState } from 'react';
import { TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import {
  dateProblem,
  daysOf,
  dayWords,
  digitsOf,
  isDate,
  isNumber,
  numberProblem,
} from './conditions.js';
import styles from './ConditionalFormula.module.css';
import { sayGives } from './notes.js';
import { conditionAt, isTotal, numberOf, rulesOf } from './parts.js';
import { readsAs } from './readsAs.js';
import { answerFor, counts, tryRows } from './result.js';

const LONG = 7;
const PROMPTS = {
  number: 'such as 100',
  date: 'such as 2027-03-04',
  text: 'such as: North',
};
const short = (text) => (text.length > 40 ? `${text.slice(0, 40)}...` : text);

// A cell of the table in words: { words, isQuiet }.
function sayCell(cell, kind, named) {
  if (cell === null) return { words: 'empty', isQuiet: true };
  if (typeof cell === 'object')
    return { words: dayWords(Math.floor(cell.date)) };
  if (typeof cell === 'number') return { words: digitsOf(cell) };
  if (kind !== 'text')
    return {
      words: cell === 'n/a' ? 'a text' : `"${cell}" as a text`,
      isQuiet: true,
    };
  return named.includes(cell.toLowerCase())
    ? { words: cell === cell.trim() ? cell : `"${cell}"` }
    : { words: 'another text', isQuiet: true };
}
const namedAt = (set, at) =>
  rulesOf(set).map((rule) => conditionAt(rule, at).a.toLowerCase());

// What somebody typed in a row of their own, as a cell.
function toCell(text, kind) {
  if (!isFilled(text)) return null;
  if (kind === 'number' && isNumber(text)) return Number(text);
  if (kind === 'date' && isDate(text)) return { date: daysOf(text) };
  return text;
}
const fitsWords = (set, rule) =>
  rule === null
    ? 'No rule'
    : rule === 'otherwise'
      ? 'Otherwise'
      : `Rule ${numberOf(set, rule - 1)}`;

// "1,200" can be a number in the sheet, and isn't one here.
const problemIn = (text, kind) => {
  if (kind === 'text' || !/\d/.test(text)) return null;
  return kind === 'date' ? dateProblem(text) : numberProblem(text);
};
function sentence(set, typed) {
  if (typed.every((text) => !isFilled(text))) return null;
  const problem = set.columns
    .map(({ kind }, at) => problemIn(typed[at] ?? '', kind))
    .find(Boolean);
  if (problem) return problem;
  const cells = set.columns.map(({ kind }, at) =>
    toCell(typed[at] ?? '', kind),
  );
  if (isTotal(set))
    return counts(set, cells)
      ? 'It fits, so it counts.'
      : "It doesn't fit, so it doesn't count.";
  const { rule, gives } = answerFor(set, cells);
  const fits =
    rule === null || rule === 'otherwise'
      ? 'No rule fits'
      : `It fits rule ${numberOf(set, rule - 1)}`;
  return `${fits}, so it gets ${sayGives(gives)}.`;
}

// R12.
export default function TryIt({ done }) {
  const [own, setOwn] = useState(['', '', '']);
  const isSum = isTotal(done);
  const names = done.columns.map(({ name }, at) =>
    short(name.trim() || `Column ${at + 1}`),
  );
  const rows = tryRows(done).map(({ cells, rule, gives, ...more }, id) => {
    const said = cells.map((cell, at) =>
      sayCell(cell, done.columns[at].kind, namedAt(done, at)),
    );
    const isNone = rule === null;
    const last = isSum
      ? [more.counts ? 'Counts' : "Doesn't count"]
      : [
          fitsWords(done, rule),
          typeof gives === 'string' ? gives : sayGives(gives),
        ];
    return {
      id,
      cells: [...said.map(({ words }) => words), ...last],
      quietAt: [
        ...said.flatMap(({ isQuiet }, at) => (isQuiet ? [at] : [])),
        ...(isNone && !isSum ? [cells.length, cells.length + 1] : []),
        ...(isSum && !more.counts ? [cells.length] : []),
      ],
    };
  });
  const text = done.columns.findIndex(
    ({ kind }, at) =>
      kind === 'text' &&
      rulesOf(done).some((rule) =>
        ['is', 'not'].includes(conditionAt(rule, at).op),
      ),
  );
  const named =
    text === -1
      ? null
      : rulesOf(done)
          .map((rule) => conditionAt(rule, text))
          .find(({ op }) => ['is', 'not'].includes(op))
          .a.trim();
  // In a total, 007 with a space behind it is still the number 7.
  const isOther = named && !(isSum && readsAs(named));
  const said = sentence(done, own);
  return (
    <ResultBox
      heading="Try it"
      hint={isSum ? 'These rows are invented.' : undefined}
    >
      <ResultTable
        name="Try it"
        columns={[...names, ...(isSum ? ['Counts?'] : ['Fits', 'Gets'])]}
        rows={rows}
        isLong={rows.length > LONG}
        isTight
      />
      {isOther && (
        <p className={styles.small}>
          A space at the end makes it another text: &quot;{short(named)}
          &nbsp;&quot; isn&apos;t {short(named)}
          {named.length > 40 ? '' : '.'}
        </p>
      )}
      <div className={styles.own} data-fields>
        <p className={styles.small}>A row of your own</p>
        <div className={styles.ownFields}>
          {done.columns.map(({ id, kind }, at) => (
            <TextField
              key={id}
              label={names[at]}
              name={`${names[at]}, in a row of your own`}
              prompt={PROMPTS[kind]}
              limit={80}
              value={own[at]}
              onChange={(value) => setOwn((all) => all.with(at, value))}
            />
          ))}
        </div>
        <p aria-live="polite">{said}</p>
      </div>
    </ResultBox>
  );
}
