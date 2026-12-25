import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { rowsOf, summaryOf } from './rows.js';

const NAME = 'What happens to the rows';
const COLUMNS = ['Rows', 'What happens'];

// Rule R13 in specs/join-checker.md.
export default function Rows({ item }) {
  const rows = rowsOf(item);
  if (rows.length === 0) return null;
  return (
    <ResultBox heading={NAME}>
      <p>{summaryOf(item)}</p>
      <ResultTable
        name={NAME}
        columns={COLUMNS}
        rows={rows.map((cells) => ({ id: cells[0], cells }))}
      />
    </ResultBox>
  );
}
