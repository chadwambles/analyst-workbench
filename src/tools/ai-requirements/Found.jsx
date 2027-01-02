import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { findingsOf } from './logic.js';
import { nameOfTopic } from './topics.js';

const PART = { 4: 'who', 6: 'test' };

// R8.
export default function Found({ item, goTo }) {
  const all = findingsOf(item);
  const rows = item.topics.flatMap((row, index) => {
    const own = all.filter((one) => one.row === row.id);
    return own.length === 0
      ? []
      : [
          {
            id: row.id,
            number: index + 1,
            above: nameOfTopic(row),
            words: row.what,
            lines: own.map(({ words }) => words),
            keep: own.every(({ isKept }) => isKept) ? row.why : '',
          },
        ];
  });
  return (
    <ResultBox
      heading="What was found"
      place="found"
      hint={
        rows.length > 0 &&
        'Change the words. Or open the topic and say under "Why" why they are fine.'
      }
      note="These are written rules, not AI. Nothing here is sent anywhere."
    >
      {rows.length === 0 ? (
        <p>
          These rules only know some words, and found nothing. Check yourself
          that each answer says what somebody sees, with a number where it can
          have one. Then go through it with somebody who has to support it.
        </p>
      ) : (
        <FoundList
          name="Answers to look at"
          rows={rows}
          onGoTo={(id) => {
            const { nr } = all.find(({ row }) => row === id);
            goTo({ row: id, part: PART[nr] ?? 'what' });
          }}
        />
      )}
    </ResultBox>
  );
}
