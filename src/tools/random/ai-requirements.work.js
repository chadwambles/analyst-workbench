import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../ai-requirements/logic.js';
import { OLDER, OWASP } from '../ai-requirements/owasp.js';
import { withOneText } from '../ai-requirements/risks.js';

const CODES = [...OWASP.risks, ...OLDER].map(({ code }) => code);

// A listed topic and a risk are there once, and a risk has a code of one of the lists.
// Only a topic of one's own has a name.
const withRealRows = (item) => {
  const seen = new Set();
  return {
    ...item,
    topics: item.topics.map((row, index) => {
      const isOwn = ['', 'own'].includes(row.topic) || seen.has(row.topic);
      seen.add(row.topic);
      return isOwn
        ? { ...row, topic: 'own', name: row.name.trim() || `Mine ${index}` }
        : { ...row, name: '' };
    }),
    risks: item.risks.map((row, index) =>
      withOneText({
        ...row,
        risk: CODES[(index * 7 + item.topics.length) % CODES.length],
      }),
    ),
  };
};
const work = randomWork(sheet, nextStep, withRealRows);
export const {
  columns,
  csvRows,
  fromCsv,
  fromText,
  isSavedWork,
  item,
  keptInCsv,
  keptInText,
  key,
  status,
  toMarkdown,
} = work;
export { nextStep };
