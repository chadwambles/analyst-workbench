import FineBecause from '../../components/FineBecause.jsx';
import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { cutText } from '../../lib/cutText.js';
import styles from './AiTestSet.module.css';
import { findingsOf, isHidden, sheet } from './logic.js';

const LONGEST = 120;
const wordsOf = (question) => {
  if (isHidden(question)) return 'Closed until the end';
  const ask = question.ask.trim();
  return ask.length > LONGEST ? `${cutText(ask, LONGEST)}...` : ask;
};

// R8: first what is about the whole set, then a row for each question.
export default function Found({ item, change, goTo }) {
  const all = findingsOf(item);
  const forSet = all.filter(({ rows }) => rows.length === 0);
  const rows = item.questions.flatMap((question, index) => {
    const own = all.filter(({ rows: ids }) => ids.at(-1) === question.id);
    if (own.length === 0) return [];
    return [
      {
        id: question.id,
        number: index + 1,
        words: wordsOf(question),
        lines: own.map(({ words }) => words),
        keep: question.keep,
      },
    ];
  });
  if (forSet.length > 0)
    rows.unshift({
      id: 'set',
      words: 'The whole set',
      lines: forSet.map(({ words }) => words),
      isKept: forSet.every(({ isKept }) => isKept),
      under: (
        <div className={styles.fine}>
          <FineBecause
            about="the whole set"
            fieldId={`${item.id}-why`}
            value={item.why}
            example="such as: we only compare two prompts"
            limit={sheet.fields.why.limit}
            onStart={() => {}}
            onChange={(why) => change((own) => ({ ...own, why }))}
            onDone={() => {}}
          />
        </div>
      ),
    });
  return (
    <ResultBox
      heading="What was found"
      place="found"
      note="These are written rules, not AI. Nothing here is sent anywhere. It never sees your AI."
    >
      <p className={styles.hint}>
        It can&apos;t see names, addresses or most ID numbers. Look for those
        yourself.
      </p>
      {rows.length === 0 ? (
        <p>These rules found nothing.</p>
      ) : (
        <FoundList
          name="What to look at"
          rows={rows}
          // Its reason is in the open row, so the row opens too.
          onGoTo={(id) => {
            goTo({ row: id, part: 'keep' });
            goTo({ row: id, part: 'ask' });
          }}
        />
      )}
    </ResultBox>
  );
}
