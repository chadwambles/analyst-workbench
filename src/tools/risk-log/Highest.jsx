import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { toMarkdownTable } from '../../lib/sheet/out.js';
import { rankedRisks } from './logic.js';

const NAME = 'Highest risks first';
const COLUMNS = ['Risk', 'Level', 'Sign to watch for', 'Owner', 'Next step'];
const NONE = 'None yet';

const toCells = ({ number, risk, level }) => [
  `${number}. ${risk.event.trim() || NONE}`,
  level,
  risk.trigger.trim() || NONE,
  risk.owner.trim() || NONE,
  risk.next.trim() || (level === 'High' ? NONE : ''),
];

// Rule R13 in specs/risk-log.md.
export default function Highest({ item, copy }) {
  const ranked = rankedRisks(item);
  if (ranked.length === 0) return null;
  const table = ranked.map(toCells);
  const rated = new Set(ranked.map(({ number }) => number));
  const unrated = item.risks
    .map((risk, index) => index + 1)
    .filter((number) => !rated.has(number));
  return (
    <ResultBox
      heading={NAME}
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(toMarkdownTable(COLUMNS, table), 'table')}
        >
          Copy table
        </Button>
      }
      note={
        unrated.length > 0 ? `Not rated yet: ${unrated.join(', ')}.` : undefined
      }
    >
      <ResultTable
        name={NAME}
        columns={COLUMNS}
        rows={table.map((cells, index) => ({
          id: ranked[index].risk.id,
          cells,
          warnAt: cells.flatMap((words, place) =>
            words === NONE || words === `${ranked[index].number}. ${NONE}`
              ? [place]
              : [],
          ),
        }))}
      />
    </ResultBox>
  );
}
