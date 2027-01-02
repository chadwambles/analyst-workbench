// A risk and the topic that asks the same: R9 in specs/ai-requirements.md.
import { isFilled } from '../../lib/sheet/work.js';
import { riskWith } from './owasp.js';

// What a risk says is under "why" when it doesn't apply, and under "what" when it does. So
// another answer never puts a text out of sight.
export const withOneText = (row) => {
  const text = isFilled(row.what) ? row.what : row.why;
  return row.applies === 'no'
    ? { ...row, what: '', why: isFilled(row.why) ? row.why : text }
    : { ...row, what: text, why: '' };
};

// The item with this in a risk, which gets a row with its first answer.
export const withRisk = (item, code, part, value, id) => ({
  ...item,
  risks: item.risks.some(({ risk }) => risk === code)
    ? item.risks.map((row) => {
        if (row.risk !== code) return row;
        const next = { ...row, [part]: value };
        return part === 'applies' ? withOneText(next) : next;
      })
    : [
        ...item.risks,
        { id, risk: code, applies: '', what: '', why: '', [part]: value },
      ],
});

// The answer to a risk. When its topic is needed and has words, that is the answer.
export function riskOf({ topics }, { risk, applies, what }) {
  const own = riskWith(risk)?.topic;
  const topic =
    own &&
    topics.find(
      (row) => row.topic === own && row.needed === 'yes' && isFilled(row.what),
    );
  return topic
    ? { applies: 'yes', what: topic.what, isFromTopic: true }
    : { applies, what, isFromTopic: false };
}
