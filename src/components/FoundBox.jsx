import FoundList from './FoundList.jsx';
import ResultBox from './ResultBox.jsx';

const NOTE =
  'This check looks for certain words. It isn\'t AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".';

// "What was found" in the rows of a table. rows: all of them, [{ id, words, lines,
// keep, above }], see FoundList. A row without lines is left out, and the others
// keep their number. name: what the list is called. nothing: the text when nothing
// is found. note: for a check that does more than look for words. after: a line
// under them. While no row has words, there is nothing to show.
export default function FoundBox({ rows, name, nothing, note = NOTE, after }) {
  if (rows.every(({ words }) => words === '' || /^\s+$/.test(words)))
    return null;
  const found = rows
    .map((row, index) => ({ ...row, number: index + 1 }))
    .filter(({ lines }) => lines.length > 0);
  return (
    <ResultBox heading="What was found" note={note}>
      {found.length === 0 ? (
        <p>{nothing}</p>
      ) : (
        <FoundList name={name} rows={found} />
      )}
      {after && <p>{after}</p>}
    </ResultBox>
  );
}
