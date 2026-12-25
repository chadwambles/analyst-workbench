import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { fullRows, missingRows, OPEN, toTable, wholeMatrix } from './matrix.js';

// R11. A column for each role and a row for each thing.
export default function WholeMatrix({ item: matrix, copy, addRows }) {
  if (fullRows(matrix).length === 0) return null;
  const { columns, rows } = wholeMatrix(matrix);
  const missing = missingRows(matrix);
  return (
    <ResultBox
      heading="The whole matrix"
      actions={
        <>
          {missing.length > 0 && (
            <Button variant="quiet" onClick={() => addRows('rows', missing)}>
              Add the missing rows
            </Button>
          )}
          <Button
            variant="quiet"
            onClick={() => copy(toTable(matrix), 'table')}
          >
            Copy table
          </Button>
        </>
      }
      note="The tool can't see if an answer is right. Ask the person who owns the data."
    >
      <ResultTable
        name="The whole matrix"
        columns={columns}
        rows={rows.map((cells, index) => ({
          id: index,
          cells,
          warnAt: cells.flatMap((words, place) =>
            place > 0 && words === OPEN ? [place] : [],
          ),
        }))}
      />
    </ResultBox>
  );
}
