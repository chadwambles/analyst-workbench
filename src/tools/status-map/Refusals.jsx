import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { COLUMNS, refusalRows, showsRefusals, toTable } from './moves.js';

// R10. The moves that are not on the map.
export default function Refusals({ item: map, copy }) {
  if (!showsRefusals(map)) return null;
  return (
    <ResultBox
      heading="What to refuse"
      actions={
        <Button variant="quiet" onClick={() => copy(toTable(map), 'table')}>
          Copy table
        </Button>
      }
      note="Test the ones to refuse too. They are the moves nobody tries until a customer does."
    >
      <ResultTable
        name="What to refuse"
        columns={COLUMNS}
        rows={refusalRows(map).map((cells, index) => ({
          id: index,
          cells,
          warnAt: null,
        }))}
      />
    </ResultBox>
  );
}
