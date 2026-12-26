// R13 in specs/category-cleaner.md: the lookup table in SQL, and how to join it.
import { isFilled } from '../../lib/sheet/work.js';
import { DATABASES, nameWriter, readName } from '../../lib/sqlNames.js';
import { lookupOf } from './groups.js';

const quoted = (text) => `'${text.replaceAll("'", "''")}'`;

// text: how a text is written. types: of the two columns. value(column): the
// column as it is compared. Without the rules for comparing, SQL Server and MySQL
// can see "ny" and "NY" as the same. plain(column): the column next to a group,
// which has to compare in the same way.
const BINARY = 'COLLATE Latin1_General_100_BIN2';
const DIALECTS = {
  postgresql: {
    text: quoted,
    types: ['VARCHAR(200)', 'VARCHAR(200)'],
    value: (column) => `TRIM(${column})`,
    plain: (column) => column,
  },
  sqlserver: {
    text: (text) => `N${quoted(text)}`,
    types: Array(2).fill(`NVARCHAR(200) ${BINARY}`),
    value: (column) => `TRIM(${column}) ${BINARY}`,
    plain: (column) => `${column} ${BINARY}`,
  },
  mysql: {
    text: (text) => quoted(text.replaceAll('\\', '\\\\')),
    types: Array(2).fill(
      'VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin',
    ),
    value: (column) =>
      `CONVERT(TRIM(${column}) USING utf8mb4) COLLATE utf8mb4_bin`,
    plain: (column) => `CONVERT(${column} USING utf8mb4) COLLATE utf8mb4_bin`,
  },
};

// What is wrong with a name, or null. An empty one is fine.
const problemIn = (text, most) =>
  isFilled(text) ? (readName(text, most).problem ?? null) : null;
export const tableProblem = ({ table, database }) =>
  problemIn(table, DATABASES[database].parts);
export const columnProblem = ({ column }) => problemIn(column, 1);

const isUsable = (text, problem) => isFilled(text) && problem === null;
export const hasNames = (cleanup) =>
  isUsable(cleanup.table, tableProblem(cleanup)) &&
  isUsable(cleanup.column, columnProblem(cleanup));

export function sqlFor(cleanup) {
  const rows = lookupOf(cleanup);
  if (rows.length === 0) return '';
  const { table, column, database } = cleanup;
  const { text, types, value, plain } = DIALECTS[database];
  const write = nameWriter(database);
  const readOr = (typed, problem, other) =>
    readName(isUsable(typed, problem) ? typed : other, 3).parts;
  const from = readOr(table, tableProblem(cleanup), 'your_table')
    .map(write)
    .join('.');
  const [one] = readOr(column, columnProblem(cleanup), 'your_column');
  const named = (end) => write({ ...one, name: `${one.name}${end}` });
  const [lookup, cell] = [named('_groups'), `t.${write(one)}`];
  const values = rows.map(
    ({ spelling, group }) => `  (${text(spelling)}, ${text(group)})`,
  );
  return `CREATE TABLE ${lookup} (
  spelling ${types[0]} PRIMARY KEY,
  group_name ${types[1]} NOT NULL
);

INSERT INTO ${lookup} (spelling, group_name) VALUES
${values.join(',\n')};

SELECT
  t.*,
  COALESCE(g.group_name, ${plain(cell)}) AS ${named('_group')}
FROM ${from} AS t
LEFT JOIN ${lookup} AS g
  ON g.spelling = ${value(cell)};
`;
}

const NOT_TRIED = {
  sqlserver: "We haven't tested this SQL on a real SQL Server database.",
  mysql: "We haven't tested this SQL on a real MySQL database.",
};
export const sqlNote = (cleanup) =>
  [
    !hasNames(cleanup) &&
      'Fill in "Table" and "Column" above, and the SQL will use your names.',
    "Try it on a copy first. Values with a tab, a line break or an unusual space in them won't match, so they stay as they are.",
    NOT_TRIED[cleanup.database],
  ]
    .filter(Boolean)
    .join(' ');
