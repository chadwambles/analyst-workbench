import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { findingsOf, lineOf } from './findings.js';

// What was found about each term. Rule R13 in specs/data-dictionary.md. It never
// suggests a meaning.
export default function Found({ item: { terms } }) {
  if (!terms.some(({ term, meaning }) => isFilled(term) && isFilled(meaning)))
    return null;
  const found = findingsOf(terms);
  const rows = terms
    .map(({ id, term, keep }, index) => ({
      id,
      number: index + 1,
      words: term.trim(),
      lines: found[index].map((one) => lineOf(one, terms)),
      keep,
    }))
    .filter(({ lines }) => lines.length > 0);
  return (
    <ResultBox
      heading="What was found"
      note={`The tool compares words. It isn't AI, and it doesn't know what your terms mean. If a finding is wrong, write why under "Keep it because".`}
    >
      {rows.length === 0 ? (
        <p>
          No problems found. Ask someone new on the team to read the dictionary.
        </p>
      ) : (
        <FoundList name="Terms with something found" rows={rows} />
      )}
    </ResultBox>
  );
}
