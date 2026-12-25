import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { findingOf, lineOf } from './findings.js';

// What was found in the words of each risk. Rule R12 in specs/risk-log.md.
export default function Found({ item: { risks } }) {
  if (!risks.some(({ event }) => isFilled(event))) return null;
  const rows = risks
    .map(({ id, event, keep }, index) => {
      const finding = findingOf(event);
      return {
        id,
        number: index + 1,
        words: event.trim(),
        lines: finding ? [lineOf(finding)] : [],
        keep,
      };
    })
    .filter(({ lines }) => lines.length > 0);
  return (
    <ResultBox
      heading="What was found"
      note={`This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`}
    >
      {rows.length === 0 ? (
        <p>
          Nothing vague, and nothing that has already happened. Now ask the
          person who would have to fix it what you missed.
        </p>
      ) : (
        <FoundList name="Risks with something found" rows={rows} />
      )}
    </ResultBox>
  );
}
