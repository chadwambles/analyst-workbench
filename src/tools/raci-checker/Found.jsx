import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { problemsOf } from './chart.js';
import { sheet } from './logic.js';

// Rule R12 in specs/raci-checker.md.
export default function Found({ item }) {
  const { roles, tasks } = item;
  const hasNames =
    roles.some(({ name }) => isFilled(name)) &&
    tasks.some(({ text }) => isFilled(text));
  if (!hasNames) return null;
  const problems = problemsOf(item);
  const rowsOf = (table, part, above) =>
    item[table]
      .map((row, index) => {
        const { lines, isOpen } = problems[table][index];
        // With nothing open, the last line is the reason. The list shows that.
        const isKept = !isOpen && lines.length > 0;
        return {
          id: row.id,
          number: index + 1,
          above,
          words: row[part].trim(),
          lines: isKept ? lines.slice(0, -1) : lines,
          keep: isKept ? row.keep : '',
        };
      })
      .filter(({ words, lines }) => words && lines.length > 0);
  const rows = [
    ...rowsOf('tasks', 'text', 'Task'),
    ...rowsOf('roles', 'name', 'Role'),
  ];
  // Something else is open, such as a role that is there twice.
  if (rows.length === 0 && sheet.status(item) !== sheet.ready) return null;
  return (
    <ResultBox heading="What was found">
      {rows.length === 0 ? (
        <p>
          No problems found. Now show the chart to everyone in it and ask if
          they agree.
        </p>
      ) : (
        <FoundList name="Tasks and roles with problems" rows={rows} />
      )}
    </ResultBox>
  );
}
