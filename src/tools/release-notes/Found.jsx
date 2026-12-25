import FoundList, { FoundMark } from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { linesOf, piecesOf } from './findings.js';
import { sheet } from './logic.js';

// What was found in the words of each change. Rule R12 in specs/release-notes.md.
export default function Found({ item }) {
  const { changes } = item;
  if (!changes.some(({ text, kind }) => kind !== 'inside' && isFilled(text)))
    return null;
  const rows = changes
    .map((change, index) => ({
      id: change.id,
      number: index + 1,
      words: piecesOf(change).map(({ text, isFound }, place) =>
        isFound ? <FoundMark key={place}>{text}</FoundMark> : text,
      ),
      lines: linesOf(change),
      keep: change.keep,
    }))
    .filter(({ lines }) => lines.length > 0);
  // Something else is open, such as a change that is there twice.
  if (rows.length === 0 && sheet.status(item) !== sheet.ready) return null;
  return (
    <ResultBox
      heading="What was found"
      note={`This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`}
    >
      {rows.length === 0 ? (
        <p>No problems found. Read it out loud to someone outside your team.</p>
      ) : (
        <FoundList name="Changes with something found" rows={rows} />
      )}
    </ResultBox>
  );
}
