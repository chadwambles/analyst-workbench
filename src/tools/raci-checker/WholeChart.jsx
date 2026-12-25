import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { toMarkdownTable } from '../../lib/sheet/out.js';
import { wholeChart } from './chart.js';

const NAME = 'The whole chart';

// Rule R11 in specs/raci-checker.md.
export default function WholeChart({ item, copy }) {
  const { columns, rows } = wholeChart(item);
  if (columns.length === 1 || rows.length === 0) return null;
  const table = rows.map(({ id, cells: [task, ...letters], warnings }) => ({
    id,
    cells: [[task, ...warnings].join('. '), ...letters],
    warnAt: warnings.length > 0 ? 0 : null,
  }));
  return (
    <ResultBox
      heading={NAME}
      hint={'R: does it. A: answers for it. C: asked first. I: told after.'}
      actions={
        <Button
          variant="quiet"
          onClick={() =>
            copy(
              toMarkdownTable(
                columns,
                table.map(({ cells }) => cells),
              ),
              'table',
            )
          }
        >
          Copy table
        </Button>
      }
    >
      <ResultTable name={NAME} columns={columns} rows={table} />
    </ResultBox>
  );
}
