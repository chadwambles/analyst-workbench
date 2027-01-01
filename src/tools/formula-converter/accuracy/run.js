// The questions of formula-checker: what the converter makes of each, and whether that is
// right. R14 in specs/formula-converter.md.
import { convert } from '../convert.js';
import { isSame, runAll } from './engines.js';

// Lines that no question knows, because they came later.
const LATER = [
  'blankanswer',
  ...['truth', 'moving', 'version', 'signsbetween', 'texts', 'slow'],
  'likehidden',
  // Found by checking the finished converter.
  ...['codes', 'nodate', 'heading', 'root', 'onlyempty'],
];
const bare = (text) => text.replace(/\s+/g, '');

const madeOf = ({ from, to, formula, table, refs }) =>
  convert({ from, to, formula, table, refs });

// What is wrong with an answer, without running it. An empty list is right.
export function checkWords(question) {
  const {
    expected,
    differs,
    maybe,
    refused,
    refusedAlso = [],
    shape,
  } = question;
  const made = madeOf(question);
  const wrong = [];
  if (made.problem) return [`It can't be read: ${made.problem.message}`];
  if (refused) {
    if (!made.refused)
      return [`It has to be refused, and gives ${made.result}`];
    return [refused, ...refusedAlso].includes(made.refused.part)
      ? []
      : [`It marks ${made.refused.part}, and not ${refused}`];
  }
  if (made.refused)
    return [`It is refused: ${made.refused.part}, ${made.refused.why}`];
  if (made.missing) return [`It misses ${made.missing}`];
  if (made.shape !== shape) wrong.push(`It is a ${made.shape}, not a ${shape}`);
  if (expected && !expected.map(bare).includes(bare(made.text)))
    wrong.push(`It gives ${made.text}, and not ${expected.join(' or ')}`);
  const ids = made.differs.map(({ id }) => id);
  // MySQL gives an empty value for a root of less than 0, and doesn't stop.
  if (ids.includes('root')) ids.push('badrow');
  const unsaid = differs.filter((id) => !ids.includes(id));
  if (unsaid.length > 0) wrong.push(`It doesn't say ${unsaid.join(', ')}`);
  const known = [...differs, ...maybe, ...LATER];
  if (ids.includes('root')) known.push('badrow');
  const extra = ids.filter((id) => !known.includes(id));
  if (extra.length > 0) wrong.push(`It says ${extra.join(', ')} too`);
  return wrong;
}

// The rows of a question as the tables of a database.
function tablesOf({ data, tables, refs }) {
  const kinds = new Map(
    refs.map(({ table, column, kind }) => [`${table}|${column}`, kind]),
  );
  return Object.fromEntries(
    Object.entries(tables).map(
      ([name, { sheet = 'Sheet1', rows, columns }]) => [
        name,
        Object.fromEntries(
          Object.entries(columns).map(([column, letter]) => {
            const values = [];
            for (let row = rows[0]; row <= rows[1]; row += 1)
              values.push(data[sheet][`${letter}${row}`] ?? null);
            return [column, { kind: kinds.get(`${name}|${column}`), values }];
          }),
        ),
      ],
    ),
  );
}

const plainly = (value) => {
  if (value === null || typeof value !== 'object') return value;
  return value.date ?? { error: value.error };
};
const show = (value) => JSON.stringify(value);

// Runs the questions of one database. Gives [{ id, wrong }] with what is wrong.
export async function checkRuns(database, questions) {
  const own = questions.filter(
    ({ to, refused }) => to === database && !refused,
  );
  const jobs = own.map((question) => {
    const { result, shape } = madeOf(question);
    // null is an answer too: an average without rows, which a database leaves empty.
    const all = 'sqlGives' in question ? question.sqlGives : question.gives;
    const gives = (Array.isArray(all) ? all : [all]).map(plainly);
    return {
      query: result,
      table: question.table,
      tables: tablesOf(question),
      isTotal: shape === 'total',
      isText: gives.some(
        (value) => typeof value === 'string' && !/^\d{4}-/.test(value),
      ),
      gives,
    };
  });
  const found = await runAll(database, jobs);
  return own.map(({ id }, at) => {
    const rows = found[at];
    const { gives } = jobs[at];
    const isRight =
      Array.isArray(rows) &&
      rows.length === gives.length &&
      rows.every((value, row) => isSame(gives[row], value));
    return {
      id,
      wrong: isRight ? '' : `${show(rows)}, and not ${show(gives)}`,
    };
  });
}
