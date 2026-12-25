import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import {
  cellCount,
  fullRows,
  missingRows,
  MOST_CELLS,
  OPEN,
  rolesOf,
  thingsOf,
  toTable,
  wholeMatrix,
} from './matrix.js';

// R11. A column for each role and a row for each thing.
export default function WholeMatrix({ item: matrix, copy, addRows }) {
  if (fullRows(matrix).length === 0) return null;
  const isLarge = cellCount(matrix) > MOST_CELLS;
  const { columns, rows } = isLarge ? {} : wholeMatrix(matrix);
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
          {!isLarge && (
            <Button
              variant="quiet"
              onClick={() => copy(toTable(matrix), 'table')}
            >
              Copy table
            </Button>
          )}
        </>
      }
      note="The tool can't tell if an answer is right. Ask the person who owns the data."
    >
      {isLarge ? (
        <p>
          {`${rolesOf(matrix).length} roles and ${thingsOf(matrix).length} things are too many to show in one table. Can you put some of them together?`}
        </p>
      ) : (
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
      )}
    </ResultBox>
  );
}
