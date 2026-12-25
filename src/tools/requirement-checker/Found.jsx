import FoundList, { FoundMark } from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { findingsOf, lineOf, markedPieces } from './findings.js';

// What was found in each requirement, with its words marked. Rule R13 in
// specs/requirement-checker.md. It never suggests other words.
export default function Found({ item }) {
  const { requirements } = item;
  if (!requirements.some(({ text }) => isFilled(text))) return null;
  const found = requirements
    .map(({ id, ref, text, keep }, index) => ({
      id,
      number: index + 1,
      above: ref.trim(),
      words: markedPieces(text).map((piece, place) =>
        piece.isFound ? (
          <FoundMark key={place}>{piece.text}</FoundMark>
        ) : (
          piece.text
        ),
      ),
      lines: findingsOf(text).map(lineOf),
      keep,
    }))
    .filter(({ lines }) => lines.length > 0);
  return (
    <ResultBox
      heading="What was found"
      note="This is a list of words and rules, not AI. It can miss things, and it can be wrong. When it is, say why the requirement can stay."
    >
      {found.length === 0 ? (
        <p>
          Nothing was found. Ask the person who has to test it how they would do
          that.
        </p>
      ) : (
        <FoundList
          name="Requirements with something found"
          rows={found}
          kept="Stays"
        />
      )}
    </ResultBox>
  );
}
