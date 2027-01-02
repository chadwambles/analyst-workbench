// Pasted results and pasted answers: rule R10 in specs/ai-test-set.md. Nothing is added
// here, and no answer is judged.
import { rowsOf } from '../../lib/readCsv.js';

const separatorOf = (text) =>
  text.includes('\t') ? '\t' : (/^[^,;\n]*([,;])/m.exec(text)?.[1] ?? ',');
// "1 right", "2. wrong" or "Question 3: partly", as somebody types it.
const TYPED = /^[ ]*(?:question )?(\d+)[.):]? +(right|partly|wrong)[ .]*$/gim;

// [{ number, question, words, rest }], one for each row with something in it.
const ofQuestion = (words) =>
  /^(?:question |nr\.? ?|#) ?(\d+)\.?$/i.exec(words)?.[1] ??
  /^(\d+)\.?$/.exec(words)?.[1];
function readRows(text, { questions }) {
  const own = text.replace(/\r\n?/g, '\n');
  const separator = separatorOf(own);
  return [...rowsOf(own, separator)]
    .map(({ cells, isUnclosed }, index) => {
      const words = cells[0].trim();
      return {
        number: index + 1,
        words,
        isUnclosed,
        question: questions[Number(ofQuestion(words)) - 1]?.id,
        // An answer can have the separator in it.
        rest: cells.slice(1).join(separator),
      };
    })
    .filter(
      ({ number, words, rest }) =>
        (words !== '' || rest.trim() !== '') &&
        !(
          number === 1 &&
          // A row with a number in it is a question that isn't there.
          !/\d/.test(words) &&
          /^(?:question|number|nr\b|no\.?$|#)/i.test(words)
        ),
    );
}
// The rows after it are in the same cell.
const noEnd = ({ number }) =>
  `Row ${number} has a quotation mark that never closes. Take it out, or close it.`;
const noQuestion = ({ number, words }) =>
  words === ''
    ? `Row ${number} has no number of a question.`
    : `Row ${number}: there is no question ${words}.`;

const JUDGMENTS = ['right', 'partly', 'wrong'];
// { tries: [{ question, judgment }], problems: [text] }
export function readResults(text, item) {
  const all = { tries: [], problems: [] };
  for (const row of readRows(
    text
      .replace(/\r\n?/g, '\n')
      .replace(
        TYPED,
        (_, number, word) => `${number}${separatorOf(text)}${word}`,
      ),
    item,
  )) {
    const judgment = row.rest.trim().toLowerCase();
    if (row.isUnclosed) all.problems.push(noEnd(row));
    else if (row.question === undefined) all.problems.push(noQuestion(row));
    else if (!JUDGMENTS.includes(judgment))
      all.problems.push(
        judgment === ''
          ? `Row ${row.number} has no result.`
          : `Row ${row.number}: "${row.rest.trim()}" is no result. Write right, partly or wrong.`,
      );
    else all.tries.push({ question: row.question, judgment });
  }
  return all;
}
// { answers: [{ question, answer }], problems: [text] }
export function readAnswers(text, item) {
  const all = { answers: [], problems: [] };
  for (const row of readRows(text, item)) {
    if (row.isUnclosed) all.problems.push(noEnd(row));
    else if (row.question === undefined) all.problems.push(noQuestion(row));
    else if (row.rest.trim() === '')
      all.problems.push(`Row ${row.number} has no answer.`);
    else all.answers.push({ question: row.question, answer: row.rest });
  }
  return all;
}
