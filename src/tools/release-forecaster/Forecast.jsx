import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { COLUMNS, forecastOf, tableRows, toTable } from './forecast.js';
import { RUNS } from './runs.js';

const count = (number) => number.toLocaleString('en-US');

// R10 and R11. The dates, how sure they are, and what to know about them.
export default function Forecast({ item: forecast, copy }) {
  const worked = forecastOf(forecast);
  if (!worked) return null;
  const { isSame, isLittle, target } = worked;
  return (
    <ResultBox
      heading="Forecast"
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(toTable(forecast), 'table')}
        >
          Copy table
        </Button>
      }
      note={`Drawn ${count(RUNS)} times from your own history. Only whole periods count, so a date can be surer than its row says. It only holds if the next periods look like the last ones.`}
    >
      <ResultTable
        name="Forecast"
        columns={COLUMNS}
        rows={tableRows(worked).map((cells, index) => ({
          id: index,
          cells,
          warnAt: null,
        }))}
      />
      {target && (
        <p>{`Done by ${target.date}: ${target.words}, or ${count(target.runs)} of ${count(RUNS)} runs.`}</p>
      )}
      {isSame && (
        <p>
          All four dates are the same, because little is left or your periods
          hardly differ. Real life differs more.
        </p>
      )}
      {isLittle && (
        <p>
          This is little history. With 10 periods or more the dates are safer to
          use.
        </p>
      )}
    </ResultBox>
  );
}
