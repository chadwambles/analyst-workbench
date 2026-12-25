import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { linesOf } from './findings.js';

// What was found in each item. Rule R14 in specs/outcome-roadmap.md.
export default function Found({ item: { items } }) {
  if (!items.some(({ result, seen }) => isFilled(result) || isFilled(seen)))
    return null;
  const rows = items
    .map((item, index) => ({
      id: item.id,
      number: index + 1,
      words: item.text.trim(),
      lines: linesOf(item),
      keep: item.keep,
    }))
    .filter(({ lines }) => lines.length > 0);
  return (
    <ResultBox
      heading="What was found"
      note={`This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`}
    >
      {rows.length === 0 ? (
        <p>
          No problems found. Ask the people it is for whether they want these
          results.
        </p>
      ) : (
        <FoundList name="Items with something found" rows={rows} />
      )}
    </ResultBox>
  );
}
