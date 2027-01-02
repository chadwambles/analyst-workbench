import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../ai-requirements/logic.js';
import { OLDER, OWASP } from '../ai-requirements/owasp.js';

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
    risks: item.risks.map((row, index) => ({
      ...row,
      risk: CODES[(index * 7 + item.topics.length) % CODES.length],
    })),
  };
};
// The Markdown has one column for what you do and for why not.
const inOneColumn = (item) => ({
  ...item,
  risks: item.risks.map((row) =>
    row.applies === 'no' ? { ...row, what: '' } : { ...row, why: '' },
  ),
});

const work = randomWork(sheet, nextStep, withRealRows);
export const {
  columns,
  csvRows,
  fromCsv,
  fromText,
  isSavedWork,
  item,
  keptInCsv,
  key,
  status,
  toMarkdown,
} = work;
export const keptInText = (own) => inOneColumn(work.keptInText(own));
export { nextStep };
