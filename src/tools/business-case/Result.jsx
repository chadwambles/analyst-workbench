import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import {
  COLUMNS,
  GUESS_COLUMNS,
  guessesInWords,
  guessesOf,
  resultInWords,
  resultOf,
  toTable,
  yearsWords,
} from './money.js';

const NAME = 'Does it pay back?';
const GUESSES = 'Which guess matters most?';

function Guesses({ plan }) {
  const guesses = guessesOf(plan);
  if (guesses.length === 0) return null;
  const [{ name, decides }] = guesses;
  return (
    <ResultBox heading={GUESSES}>
      <p>
        {decides
          ? `"${name}" alone decides if this pays back. Look into that one first.`
          : `Look into "${name}" first. It changes the answer most.`}
      </p>
      <ResultTable
        name={GUESSES}
        columns={GUESS_COLUMNS}
        rows={guessesInWords(guesses).map((cells, index) => ({
          id: guesses[index].id,
          cells,
          warnAt: null,
        }))}
      />
    </ResultBox>
  );
}

// R10 and R11.
export default function Result({ item: plan, copy }) {
  const result = resultOf(plan);
  if (!result) return null;
  return (
    <>
      <ResultBox
        heading={NAME}
        note={`Compared with doing nothing, over ${yearsWords(plan.years)}. Money later counts the same as money now.`}
        actions={
          <Button variant="quiet" onClick={() => copy(toTable(plan), 'table')}>
            Copy table
          </Button>
        }
      >
        <ResultTable
          name={NAME}
          columns={COLUMNS}
          rows={resultInWords(result, plan).map((cells, index) => ({
            id: index,
            cells,
            warnAt: result[index].difference < 0 ? 3 : null,
          }))}
        />
      </ResultBox>
      <Guesses plan={plan} />
    </>
  );
}
