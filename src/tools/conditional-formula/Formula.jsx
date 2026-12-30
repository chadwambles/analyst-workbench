import CodeBox from '../../components/CodeBox.jsx';
import Folded from '../../components/Folded.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import styles from './ConditionalFormula.module.css';
import { formulasFor, rangesProblem, writeAll } from './formula.js';
import { notesFor } from './notes.js';
import {
  columnGap,
  conditionGap,
  isTotal,
  hasAnswer,
  leavesOutDay,
  otherwiseOf,
  readCell,
} from './parts.js';

const LANGUAGE =
  'An Excel in another language also has other names for its functions. This tool only knows the English ones.';
const TOO_LONG =
  'This formula is over 8,192 characters, the most Excel takes. Use fewer rules, or put them in a small table and look them up.';

// Why there is no formula yet.
function waitsFor(set) {
  if (set.rules.length === 0)
    return 'Fill in the first rule, and see the formula here.';
  const open =
    conditionGap(set)?.number ??
    (isTotal(set) ? 0 : set.rules.findIndex((rule) => !hasAnswer(rule)) + 1);
  if (open > 0) return `The formula comes once rule ${open} is finished.`;
  if (columnGap(set))
    return isTotal(set)
      ? 'The formula comes once every column has its cells, such as A2:A500.'
      : 'The formula comes once every column has a name and a cell, such as A2.';
  if (isTotal(set) && rangesProblem(set))
    return set.total === 'count' || isFilled(set.add)
      ? 'The formula comes once the ranges have the same size.'
      : 'The formula comes once it has the numbers.';
  if (set.total === 'average' && leavesOutDay(set))
    return 'There is no formula for an average that leaves out one day.';
  return null;
}

function Check({ part, words, live, set }) {
  return (
    <label className={styles.check}>
      <input
        type="checkbox"
        data-field-id={`${live.id}-${part}`}
        checked={live[part] === 'yes'}
        onChange={({ target }) => set({ [part]: target.checked ? 'yes' : '' })}
      />
      <span>{words}</span>
    </label>
  );
}

// R13. item: the rule set once the typing rests. live: as it is now.
export default function Formula({ item, live, set, copy }) {
  const waits = waitsFor(item);
  if (waits)
    return (
      <ResultBox heading="The formula">
        <p className={styles.quiet}>{waits}</p>
      </ResultBox>
    );
  const isSum = isTotal(item);
  const formulas = formulasFor(item);
  const isLeftOut = formulas.length < writeAll(item).length;
  const cell = isSum ? null : readCell(item.columns[0].cell);
  const hasCell = [...item.rules, otherwiseOf(item)].some(
    (one) => one?.answerKind === 'cell',
  );
  const box = ({ name, worksIn, formula }, more) => (
    <CodeBox
      heading={name}
      about={worksIn}
      action="Copy"
      actionName={`Copy the ${name} formula`}
      text={formula}
      wraps
      onCopy={() => copy(formula, 'formula')}
      {...more}
    />
  );
  const [first, ...others] = formulas;
  return (
    <ResultBox
      heading="The formula"
      hint={
        first && cell
          ? `Put it in row ${cell.row}, and copy it down.`
          : undefined
      }
    >
      {first && box(first)}
      {others.map((one) => (
        <Folded key={one.id} heading={one.name} summary={one.worksIn}>
          {box(one, { about: undefined })}
        </Folded>
      ))}
      {isLeftOut && <p className={styles.quiet}>{TOO_LONG}</p>}
      {notesFor(item).map(({ words, isWrong }) => (
        <p key={words} className={isWrong ? styles.problem : styles.small}>
          {words}
        </p>
      ))}
      <div className={styles.checks}>
        {isSum && (
          <Check part="copies" words="I will copy it" live={live} set={set} />
        )}
        {!isSum && hasCell && (
          <Check
            part="sameCell"
            words="Keep the same cell in every row"
            live={live}
            set={set}
          />
        )}
        <Check part="semicolon" words="My sheet uses ;" live={live} set={set} />
      </div>
      {live.semicolon === 'yes' && <p className={styles.small}>{LANGUAGE}</p>}
    </ResultBox>
  );
}
