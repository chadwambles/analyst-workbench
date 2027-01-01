import { cutText } from '../../lib/cutText.js';
import CodeBox from '../../components/CodeBox.jsx';
import Folded from '../../components/Folded.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import {
  areOnTop,
  findCell,
  formulasFor,
  KINDS,
  LEFT,
  startOf,
} from './formulas.js';
import { cellProblem, hasPlaces, isNoSheet, tooFar } from './logic.js';
import styles from './LookupBuilder.module.css';

const OLDER =
  'In Excel 2019 or older this shows #NAME?. Do others open your file? Then INDEX with MATCH is safer.';
const UNORDERED =
  'The steps are out of order, so it can give something else than the result above.';
const LANGUAGE =
  'An Excel in another language also has other names for its functions. This tool only knows the English ones.';

// What a formula does, in one line, with the first column as the example.
function doesWords(id, item, name) {
  const cell = findCell(item);
  const isSteps = item.mode === 'steps';
  const which = isSteps
    ? `the largest step in ${item.match} that isn't above ${cell}`
    : `the first row where ${item.match} is the same as ${cell}`;
  const gives =
    id === 'index'
      ? `MATCH finds ${which}, and INDEX gives ${name} from that row.`
      : `It finds ${which}, and gives ${name} from that row.`;
  const exact = { index: 'The 0 at the end', vlookup: 'FALSE' }[id];
  return !isSteps && exact
    ? `${gives} ${exact} asks for an exact match.`
    : gives;
}

const same = (one, other) => one.toLowerCase() === other.toLowerCase();

const short = (text) => (text.length > 40 ? `${cutText(text, 40)}...` : text);
// R12.
export default function Formulas({ item, result, set, copy }) {
  const all = formulasFor(item);
  if (all.length === 0) return null;
  if (isNoSheet(item))
    return (
      <ResultBox heading="The formula">
        <p className={styles.quiet}>
          The formula comes once "Name of its sheet" has the name of a sheet.
        </p>
      </ResultBox>
    );
  if (!hasPlaces(item))
    return (
      <ResultBox heading="The formula">
        <p className={styles.quiet}>
          {cellProblem(item.firstCell) || cellProblem(item.secondCell)
            ? 'The formula comes once both tables have a first cell, such as A2.'
            : tooFar(item)
              ? `${tooFar(item)} The formula comes once it does.`
              : 'The formula comes once the list has a last row. Paste the second table, or fill in "Last row of the list".'}
        </p>
      </ResultBox>
    );
  const others = result?.others ?? [];
  const isUnordered = result?.findings.some(
    ({ id, words }) => id === 'order' && !words.includes('there twice'),
  );
  const rows = (result?.rows ?? []).filter(({ value }) =>
    others.some((one) => same(one.value, value)),
  ).length;
  const [{ name: firstName }] = all;
  const told = others
    .slice(0, 3)
    .map(({ value, back }) => {
      const own = result.rows.find((row) => same(row.value, value)).back;
      const place = back ? back.findIndex((one, at) => one !== own[at]) : 0;
      return `For ${short(value)} it gives something else: ${back ? short(back[place]) || 'empty' : '#VALUE!'} in place of ${short(own[place]) || 'empty'}.`;
    })
    .join(' ');

  return (
    <ResultBox
      heading="The formula"
      hint={`Put it in row ${startOf(item.firstCell).row} of the first table, and copy it down.`}
    >
      {areOnTop(item) && (
        <p className={styles.problem}>
          Both tables would be on the same cells. If the second one is on
          another sheet, type the name of that sheet first.
        </p>
      )}
      <div className={styles.kinds}>
        {Object.entries(KINDS).map(([id, called]) => {
          const mine = all.flatMap(({ name, formulas }) => {
            const own = formulas.find((one) => one.id === id);
            return own ? [{ name, ...own }] : [];
          });
          if (mine.length === 0)
            return (
              <p key={id} className={styles.no}>
                <strong>{called}</strong>{' '}
                <span className={styles.small}>{LEFT}</span>
              </p>
            );
          const isOther = id !== 'xlookup' && rows > 0;
          const left = all.filter(
            ({ formulas }) => !formulas.some((one) => one.id === id),
          );
          return (
            <Folded
              key={id}
              heading={called}
              startsOpen={id === 'xlookup'}
              summary={
                <>
                  {mine[0].worksIn}
                  {isOther && (
                    <span className={styles.problem}>
                      . It gives something else in {rows}{' '}
                      {rows === 1 ? 'row' : 'rows'}
                    </span>
                  )}
                </>
              }
            >
              {mine.map(({ name, formula }) => (
                <CodeBox
                  key={name}
                  heading={name}
                  action="Copy"
                  actionName={`Copy the ${called} formula for ${name}`}
                  text={formula}
                  wraps
                  isRepeated
                  onCopy={() => copy(formula, 'formula')}
                />
              ))}
              <p className={styles.small}>
                {doesWords(id, item, mine[0]?.name ?? firstName)}
                {id === 'xlookup' && ` ${OLDER}`}
              </p>
              {isOther && <p className={styles.problem}>{told}</p>}
              {id !== 'xlookup' && isUnordered && (
                <p className={styles.problem}>{UNORDERED}</p>
              )}
              {left.length > 0 && (
                <p className={styles.small}>
                  {left.map(({ name }) => name).join(', ')}{' '}
                  {left.length === 1 ? 'is' : 'are'} to the left of {item.match}
                  . {LEFT}
                </p>
              )}
            </Folded>
          );
        })}
      </div>
      <label className={styles.check}>
        <input
          type="checkbox"
          data-field-id={`${item.id}-semicolon`}
          checked={item.semicolon === 'yes'}
          onChange={({ target }) =>
            set('semicolon', target.checked ? 'yes' : '')
          }
        />
        <span>My sheet uses ;</span>
      </label>
      {item.semicolon === 'yes' && <p className={styles.small}>{LANGUAGE}</p>}
    </ResultBox>
  );
}
