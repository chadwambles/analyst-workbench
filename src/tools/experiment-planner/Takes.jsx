import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { COLUMNS, rowsInWords, toTable, whatItTakes } from './sample.js';

const NAME = 'What it takes';

// R9. The people and days for the change that was chosen, and for others.
export default function Takes({ item: plan, copy }) {
  const worked = whatItTakes(plan);
  if (!worked) return null;
  return (
    <ResultBox
      heading={NAME}
      note="Two groups of the same size. Full weeks, so that every day of the week counts the same. There is a 5 percent chance of seeing a difference that isn't there."
      actions={
        <Button variant="quiet" onClick={() => copy(toTable(plan), 'table')}>
          Copy table
        </Button>
      }
    >
      <ResultTable
        name={NAME}
        columns={COLUMNS}
        rows={rowsInWords(worked).map((cells, index) => ({
          id: index,
          cells,
          warnAt: worked.rows[index].isTooLong ? 3 : null,
        }))}
      />
      {worked.isFew && (
        <p>
          These are very few people. With fewer than 30 in each group, one
          person more or less can change the result.
        </p>
      )}
      {worked.isLong && (
        <p>
          Over more than 8 weeks, many people come back on another device and
          see both versions. Trust the result less.
        </p>
      )}
    </ResultBox>
  );
}
