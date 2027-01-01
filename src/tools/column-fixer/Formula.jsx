import CodeBox from '../../components/CodeBox.jsx';
import { ChoiceField, TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import styles from './ColumnFixer.module.css';
import {
  cellIn,
  coveredIn,
  formulaOf,
  isCell,
  needsValues,
  sheet,
} from './logic.js';
import { count } from './words.js';

const { program, cell } = sheet.fields;
const LANGUAGE =
  'An Excel in another language also has other names for its functions. This tool only knows the English ones.';

// How many of the values it does. Without a paste, nobody counted them.
function lineFor(item) {
  const total = Number(item.total);
  if (total === 0) return 'What it can\'t do says "check", so you can find it.';
  const covered = coveredIn(item);
  const rest = total - covered;
  if (rest === 0) return null;
  const says = `The formula does ${count(covered)} of the ${count(total)} values. The other ${rest === 1 ? 'one says' : `${count(rest)} say`} "check", so you can find ${rest === 1 ? 'it' : 'them'}.`;
  return item.kind === 'date' && item.serial === 'no'
    ? `${says} A number such as 45000 stays a number in it.`
    : says;
}

// R12. rested: the item once the typing rests.
// What a new list has to have in common with this one.
const inShort = 'in short dates such as 27-03-14';
function still({ kind, order, forms }) {
  if (kind !== 'date') return 'it is written the same way';
  const first = { mdy: 'month', dmy: 'day', ymd: 'year' }[order];
  // 85-03-14 next to 14/3/2027: only the short ones have the year in front.
  const isAlso = order !== 'ymd' && forms.includes('yf.');
  if (!first)
    return isAlso
      ? `it is written the same way, with the year first ${inShort}`
      : 'it is written the same way';
  return `the ${first} still comes first${isAlso ? `, and the year ${inShort}` : ''}`;
}

export default function Formula({ item, rested, found, question, set, copy }) {
  const waits = question
    ? 'The formula comes once the question is answered.'
    : needsValues(item)
      ? 'The formula comes once you paste the column again.'
      : null;
  if (waits)
    return (
      <ResultBox heading="The formula">
        <p className={styles.quiet}>{waits}</p>
      </ResultBox>
    );
  const isDate = item.kind === 'date';
  const hasTime = /\.h(12|24)/.test(item.forms);
  const formula = formulaOf(rested);
  const at = cellIn(rested);
  const isWrong = !isCell(item.cell);
  const line = formula && lineFor(item);
  const isEmpty = isCell(rested.cell) && !formula;
  return (
    <ResultBox
      heading="The formula"
      hint={
        formula
          ? `Put it in row ${/\d+$/.exec(at)[0]} of an empty column, and copy it down. You can use it for a new list too, as long as ${still(rested)}.`
          : undefined
      }
    >
      <div className={styles.two} data-fields>
        <ChoiceField
          label="For"
          fieldId={`${item.id}-program`}
          empty={null}
          choices={program.choices}
          value={item.program}
          onChange={(value) => set('program', value)}
        />
        <TextField
          label="First cell"
          fieldId={`${item.id}-cell`}
          prompt="such as A2"
          limit={cell.limit}
          value={item.cell}
          problem={isWrong ? 'Write one cell, such as A2.' : null}
          onChange={(value) => set('cell', value)}
        />
      </div>
      {line && <p className={styles.small}>{line}</p>}
      {isEmpty && (
        <p className={styles.quiet}>
          {found?.isMixedMark
            ? 'The comma is for decimals in some and for thousands in others, so no formula can do them all. Copy the clean values.'
            : 'There is nothing in this column that a formula can clean.'}
        </p>
      )}
      {!formula && !isEmpty && (
        <p className={styles.quiet}>
          The formula comes once it has the first cell, such as A2.
        </p>
      )}
      {formula && (
        <>
          <CodeBox
            heading={
              item.program === 'excel' ? 'Excel 2013 or newer' : 'Google Sheets'
            }
            action="Copy"
            actionName="Copy the formula"
            text={formula}
            wraps
            // For the cell in the field, also right after typing it.
            onCopy={() => copy(formulaOf(item) || formula, 'formula')}
          />
          <div className={styles.lines}>
            {isDate && (
              <p className={styles.small}>
                {hasTime
                  ? 'Set the cells to a date with a time, or 46450.6 shows. Date alone hides the time.'
                  : 'Set the cells to Date, or 46450 shows.'}
              </p>
            )}
            <p className={styles.small}>
              It only fixes a cell that is still text. =ISTEXT({at}) says TRUE
              for those. A real number or date stays as it is, also an ID that
              your sheet already changed.
              {found?.finds.includes('changed') &&
                ' Your sheet may already have turned some into dates, and the formula leaves these.'}
            </p>
          </div>
          <div>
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
            {item.semicolon === 'yes' && (
              <p className={styles.small}>{LANGUAGE}</p>
            )}
          </div>
        </>
      )}
    </ResultBox>
  );
}
