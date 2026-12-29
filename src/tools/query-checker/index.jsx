import QueryBox from '../../components/QueryBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import Found from './Found.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const EXAMPLE = `SELECT city, COUNT(*)
FROM customers
WHERE joined_on BETWEEN '2027-05-01' AND '2027-05-31'
GROUP BY city`;

// R7.
const Query = (props) => (
  <QueryBox
    {...props}
    example={EXAMPLE}
    advice="Check one query at a time."
    hasReasons
  />
);

const VIEW = {
  name: 'Query checker',
  titleLabel: 'Name of the query',
  csvName: 'queries.csv',
  pasteHint:
    'Import is for queries you saved from this tool. To check other SQL, make a new query and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'It ran. But is the number right?',
    text: "Paste a query. The tool looks for 13 common traps, such as a date range that misses its last day, and shows the line, why it matters and what to check. It never runs the query, and it isn't AI.",
  },
  skill: {
    text: skill,
    task: 'check a query',
    item: 'a query with its lines',
  },
  nextStep,
  counts,
  parts: { database: { label: 'Database' } },
  layout: [
    { Show: Query },
    { heading: 'The database', rows: [['database']] },
    { Show: Found },
  ],
};

export default function QueryChecker(props) {
  return (
    <SheetTool toolId="query-checker" sheet={sheet} view={VIEW} {...props} />
  );
}
