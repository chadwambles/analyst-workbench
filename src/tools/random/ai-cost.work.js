import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../ai-cost/logic.js';
import { GUESSES, WHATS } from '../ai-cost/guesses.js';

// An estimate always has the 11 guesses, each once. One that doesn't count is as in a new
// estimate, or somebody wrote in it.
const withAllGuesses = (item) => ({
  ...item,
  amounts: WHATS.map((what, index) => ({
    id: `amounts-${index + 1}`,
    low: '',
    likely: '',
    high: '',
    from: '',
    ...GUESSES[what].starts,
    ...item.amounts[index],
    what,
  })),
});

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
} = randomWork(sheet, nextStep, withAllGuesses);
export { nextStep };
