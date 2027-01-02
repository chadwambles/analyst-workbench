import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../ai-test-set/logic.js';

// A press makes a result, so it always has a question, a version and whole numbers, and
// no two are about the same.
const tries = (text) => String(text.length % 7);
const withRealResults = (item) => {
  const seen = new Set();
  return {
    ...item,
    results: item.results
      .filter(({ question, version }) => {
        const key = `${question} ${version}`;
        if (question === '' || version === '' || seen.has(key)) return false;
        return seen.add(key);
      })
      .map((one) => ({
        ...one,
        right: tries(one.right),
        partly: tries(one.partly),
        wrong: tries(one.wrong),
      })),
  };
};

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
} = randomWork(sheet, nextStep, withRealResults);
export { nextStep };
