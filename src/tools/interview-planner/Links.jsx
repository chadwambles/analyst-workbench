import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { forNothing, questionsFor } from './ask.js';

const NAME = 'What each question is for';
const COLUMNS = ['What you need to learn', 'Questions'];

// R12. The questions for each goal.
export default function Links({ item: interview }) {
  const rows = questionsFor(interview);
  if (rows.length === 0) return null;
  const loose = forNothing(interview);
  return (
    <ResultBox
      heading={NAME}
      note={
        loose.length > 0
          ? `Not for a goal yet: ${loose.join(', ')}.`
          : undefined
      }
    >
      <ResultTable
        name={NAME}
        columns={COLUMNS}
        rows={rows.map(({ id, text, numbers }) => ({
          id,
          cells: [text, numbers.join(', ') || 'None yet'],
          warnAt: numbers.length === 0 ? 1 : null,
        }))}
      />
    </ResultBox>
  );
}
