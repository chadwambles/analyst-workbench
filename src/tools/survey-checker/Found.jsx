import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { linesOf } from './findings.js';
import { sheet } from './logic.js';

// What was found in each question. Rule R15 in specs/survey-checker.md.
export default function Found({ item }) {
  const { questions } = item;
  if (!questions.some(({ text }) => isFilled(text))) return null;
  const rows = questions
    .map((question, index) => ({
      id: question.id,
      number: index + 1,
      words: question.text.trim(),
      lines: linesOf(question),
      keep: question.keep,
    }))
    .filter(({ lines }) => lines.length > 0);
  // Something else is open, such as a question without answers.
  if (rows.length === 0 && sheet.status(item) !== sheet.ready) return null;
  return (
    <ResultBox
      heading="What was found"
      note={`This check looks for certain words and numbers. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`}
    >
      {rows.length === 0 ? (
        <p>No problems found. Try it on three people before you send it.</p>
      ) : (
        <FoundList name="Questions with something found" rows={rows} />
      )}
    </ResultBox>
  );
}
