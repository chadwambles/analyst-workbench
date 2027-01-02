import SheetTool from '../../components/SheetTool.jsx';
import { isOverZero } from './guesses.js';
import Guesses from './Guesses.jsx';
import {
  counts,
  isOld,
  nextStep,
  problemOf,
  problemOfDay,
  sheet,
} from './logic.js';
import { dayOfToday } from './days.js';
import { isCacheUsed } from './prices.js';
import Result from './Result.jsx';
import { newAmounts } from './sheet.js';
import skill from './SKILL.md?raw';

let nr = 0;
// Ids only have to be different within one estimate.
const AMOUNTS = newAmounts(() => `guess-${(nr += 1)}`);

const isForTokens = ({ pay }) => pay === 'tokens';
const isForPerson = ({ pay }) => pay === 'person';
const isSaid = ({ pay }) => pay !== '';
const number = (part, more) => ({
  problem: (item) => problemOf(item[part], more),
});
const price = (part, label, applies, more) => ({
  label,
  applies,
  ...number(part),
  ...more,
});
const hasCheck = (item) =>
  isOverZero(item, 'minutes') ||
  item.hour.trim() !== '' ||
  item.checked !== '100';

const VIEW = {
  name: 'AI cost estimator',
  titleLabel: 'Name of the estimate',
  csvName: 'ai-costs.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What will the AI cost?',
    text: 'Type your guesses and the prices that you found. You get the cost of a month as low, likely and high, with every sum. The tool knows no prices. These are written rules, not AI. Nothing here is sent anywhere.',
  },
  skill: {
    text: skill,
    task: 'work out what an AI costs in a month',
    item: 'an estimate of what AI will cost',
  },
  starts: [{ words: 'Start your first estimate', parts: { amounts: AMOUNTS } }],
  nextStep,
  counts,
  parts: {
    what: {
      label: 'What it is for',
      prompt: 'such as: answers about returns',
    },
    pay: { label: 'How do you pay?', empty: 'Choose', canEmpty: true },
    unit: { label: 'Counted in', isShown: isForTokens },
    several: {
      label: 'Does one use have several steps?',
      empty: 'Choose',
      canEmpty: true,
      applies: isForTokens,
      choices: {
        no: 'No, one question and one answer',
        yes: 'Yes, a conversation or an agent',
      },
    },
    checked: {
      label: 'Answers that somebody checks',
      hint: 'In percent.',
      isShown: hasCheck,
      ...number('checked', { isPercent: true }),
    },
    hour: {
      label: 'Cost of an hour',
      prompt: 'such as 40',
      isShown: hasCheck,
      ...number('hour'),
    },
    currency: { label: 'Currency', prompt: 'such as USD', isShown: isSaid },
    priceIn: price('priceIn', 'Going in', isForTokens),
    priceOut: price('priceOut', 'Coming out', isForTokens),
    priceCached: price('priceCached', 'Read from a cache', isCacheUsed),
    priceWrite: price('priceWrite', 'Written to a cache', isCacheUsed, {
      hint: "Empty means the same as going in. Everything that isn't read from the cache counts at this price, so the cost can come out too high.",
    }),
    pricePerson: price(
      'pricePerson',
      'Price for one person in a month',
      isForPerson,
    ),
    source: {
      label: 'Found at',
      prompt: 'such as: the price page of our supplier',
      isShown: isSaid,
    },
    day: {
      label: 'On',
      prompt: 'such as 2027-01-02',
      isShown: isSaid,
      problem: problemOfDay,
    },
    keep: {
      label: "Why it's still right",
      prompt: 'such as: a contract with a fixed price',
      applies: (item) => isSaid(item) && isOld(item, dayOfToday()),
    },
  },
  layout: [
    {
      heading: 'What it is',
      rows: [['what'], ['pay'], ['several', 'unit']],
    },
    { Show: Guesses },
    { heading: 'The time to check', rows: [['checked', 'hour']] },
    {
      heading: 'The prices',
      hint: 'Each price is for a million tokens. Can it wait a day? Many suppliers have a lower price for that. Type that price here.',
      isShown: isForTokens,
      rows: [
        ['currency'],
        ['priceIn', 'priceOut'],
        ['priceCached', 'priceWrite'],
        ['pricePerson'],
        ['source', 'day'],
        ['keep'],
      ],
    },
    {
      heading: 'The prices',
      hint: "Count everybody who has an account, also those who don't use it. Some plans have a smallest number of accounts, or bill the use on top. For that, make a second estimate.",
      isShown: (item) => !isForTokens(item),
      rows: [
        ['currency', 'pricePerson'],
        ['priceIn', 'priceOut'],
        ['priceCached', 'priceWrite'],
        ['source', 'day'],
        ['keep'],
      ],
    },
    { Show: Result },
  ],
};

export default function AiCost(props) {
  return <SheetTool toolId="ai-cost" sheet={sheet} view={VIEW} {...props} />;
}
