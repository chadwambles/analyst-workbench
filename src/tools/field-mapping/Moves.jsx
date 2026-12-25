import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { HEADINGS, stayBehind, toTable, whatMoves } from './fields.js';

const NAME = 'What moves';

// R11. Where each new field comes from, and what is still to decide.
export default function Moves({ item: mapping, copy }) {
  const rows = whatMoves(mapping);
  if (rows.length === 0) return null;
  const behind = stayBehind(mapping);
  return (
    <ResultBox
      heading={NAME}
      note={
        behind.length > 0 ? `Stay behind: ${behind.join(', ')}.` : undefined
      }
      actions={
        <Button variant="quiet" onClick={() => copy(toTable(mapping), 'table')}>
          Copy table
        </Button>
      }
    >
      <ResultTable
        name={NAME}
        columns={HEADINGS}
        rows={rows.map(({ id, name, from, what, todo }) => ({
          id,
          cells: [name, from, what, todo],
          warnAt: todo ? 3 : null,
        }))}
      />
    </ResultBox>
  );
}
