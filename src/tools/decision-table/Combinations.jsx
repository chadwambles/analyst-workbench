import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import {
  columnNames,
  combinationsOf,
  missingRows,
  tableRows,
  toTable,
} from './combinations.js';

// Every combination with its outcome. Rule R11 in specs/decision-table.md.
export default function Combinations({ item, copy, addRows }) {
  const combinations = combinationsOf(item);
  if (combinations.length === 0) return null;
  const missing = missingRows(item);
  return (
    <ResultBox
      heading="Every combination"
      actions={
        <>
          {missing.length > 0 && (
            <Button variant="quiet" onClick={() => addRows('rows', missing)}>
              Add the missing ones
            </Button>
          )}
          <Button variant="quiet" onClick={() => copy(toTable(item), 'table')}>
            Copy table
          </Button>
        </>
      }
      note="The tool can't tell if an outcome is right. Ask the person who owns the rule."
    >
      <ResultTable
        name="Every combination"
        columns={columnNames(item)}
        rows={tableRows(item).map((cells, index) => {
          const { answers, outcomes } = combinations[index];
          return {
            id: index,
            cells,
            warnAt: outcomes.length === 1 ? null : answers.length,
          };
        })}
      />
    </ResultBox>
  );
}
