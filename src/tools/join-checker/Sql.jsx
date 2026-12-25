import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { allSql, queriesOf } from './sql.js';

// The queries that prove it. Rule R15 in specs/join-checker.md.
export default function Sql({ item, copy }) {
  const queries = queriesOf(item);
  if (queries.length === 0) return null;
  return (
    <ResultBox
      heading="SQL to prove it"
      isBare
      actions={
        <Button variant="quiet" onClick={() => copy(allSql(item), 'queries')}>
          Copy all SQL
        </Button>
      }
      note={
        'Run these in your own database. The site never sees your data. The SQL for SQL Server and MySQL has not been tested on a real database.'
      }
    >
      {queries.map(({ name, gives, sql }) => (
        <CodeBox
          key={name}
          heading={name}
          about={gives}
          action="Copy"
          text={sql}
          onCopy={() => copy(sql, 'query')}
        />
      ))}
    </ResultBox>
  );
}
