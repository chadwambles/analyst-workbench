import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { waysOf } from './slices.js';

const NAME = 'Five ways to cut';
const COLUMNS = ['Way', 'Ask yourself', 'Slices'];

// R8. A question for each way, and the slices that were cut that way.
export default function Ways({ item: story }) {
  return (
    <ResultBox heading={NAME}>
      <ResultTable
        name={NAME}
        columns={COLUMNS}
        rows={waysOf(story).map(({ id, name, question, numbers }) => ({
          id,
          cells: [name, question, numbers.join(', ') || 'None yet'],
          warnAt: null,
        }))}
      />
    </ResultBox>
  );
}
