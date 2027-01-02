// A risk and the topic that asks the same: R9 in specs/ai-requirements.md.
import { isFilled } from '../../lib/sheet/work.js';
import { riskWith } from './owasp.js';

// The item with this in a risk, which gets a row with its first answer.
export const withRisk = (item, code, part, value, id) => ({
  ...item,
  risks: item.risks.some(({ risk }) => risk === code)
    ? item.risks.map((row) =>
        row.risk === code ? { ...row, [part]: value } : row,
      )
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
