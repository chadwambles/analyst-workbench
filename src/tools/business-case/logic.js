// The rules from specs/business-case.md. money.js works out the result.
// src/lib/sheet/ holds, saves, exports and imports the cases.
import { isFilled } from '../../lib/sheet/work.js';
import {
  GUESSES,
  monthsAhead,
  paysWords,
  readAmount,
  readMonths,
  resultOf,
  withoutCommas,
  yearsWords,
} from './money.js';

export const STATUS = {
  noWhat: 'Say what you want to do',
  noNothing: 'Say what doing nothing means',
  noAmounts: 'Add an amount',
  noName: 'Name every amount',
  noCost: 'Add a cost',
  noGain: 'Add a benefit',
  badNumber: 'Fix a number',
  badOrder: 'Put them in order',
  noRange: 'Give a range',
  noSource: 'Say where it comes from',
  neverPays: 'It does not pay back',
  ready: 'Ready',
};

const inField = (status, part, message, action) => ({
  status,
  message,
  action,
  goTo: { part },
});

const inAmount = (amounts, index, status, part, message) => ({
  status,
  message,
  action: `Go to amount ${index + 1}`,
  goTo: { row: amounts[index].id, part },
});

// R7. What is wrong with the months, or ''. Empty is not wrong yet.
export function problemOf(plan) {
  const { months, years } = plan;
  if (!isFilled(months) || readMonths(plan) !== null) return '';
  const digits = months.trim();
  return /^\d+$/.test(digits) && Number(digits) >= monthsAhead(plan)
    ? `It works after ${Number(digits)} months, but you only look ${yearsWords(years)} ahead. You would get nothing back.`
    : `"${digits}" isn't a number of months. Write it like 6.`;
}

const MISSING = {
  low: ['no low number', 'What is the least it could be?'],
  likely: ['no likely number', 'What do you expect?'],
  high: ['no high number', 'What is the most it could be?'],
};

function noAmount(text) {
  const digits = withoutCommas(text);
  if (/^\d{10,}(\.\d{1,2})?$/.test(digits)) {
    return `"${text}" is too large. Leave out three zeros in every amount.`;
  }
  return /^\d+\.\d{3,}$/.test(digits)
    ? `"${text}" has too many digits. Use up to two after the decimal point, such as 12.50.`
    : `"${text}" isn't an amount. Write it like 1500 or 12.50.`;
}

function badNumber(plan) {
  const { amounts, months } = plan;
  const problem = isFilled(months)
    ? problemOf(plan)
    : 'How many months until it works? Write 0 if it works right away.';
  if (problem) {
    return inField(STATUS.badNumber, 'months', problem, 'Go to the months');
  }
  for (const [index, amount] of amounts.entries()) {
    const part = GUESSES.find((guess) => readAmount(amount[guess]) === null);
    if (part) {
      const [what, ask] = MISSING[part];
      return inAmount(
        amounts,
        index,
        STATUS.badNumber,
        part,
        isFilled(amount[part])
          ? noAmount(amount[part].trim())
          : `"${amount.name.trim()}" has ${what}. ${ask}`,
      );
    }
  }
  return null;
}

function badOrder({ amounts }) {
  for (const [index, amount] of amounts.entries()) {
    const [low, likely, high] = GUESSES.map((part) => readAmount(amount[part]));
    const say = (part, words) =>
      inAmount(
        amounts,
        index,
        STATUS.badOrder,
        part,
        `In "${amount.name.trim()}", the ${words}.`,
      );
    if (low > likely) {
      return say('low', 'low number is higher than the likely one');
    }
    if (likely > high) {
      return say('likely', 'likely number is higher than the high one');
    }
  }
  return null;
}

function firstGap(plan) {
  const { amounts, nothing, reason, what, years } = plan;
  if (!isFilled(what)) {
    return inField(
      STATUS.noWhat,
      'what',
      'What do you want to do? One line is enough.',
      'Go to what you want',
    );
  }
  if (!isFilled(nothing)) {
    return inField(
      STATUS.noNothing,
      'nothing',
      'What happens if nobody does anything?',
      'Go to doing nothing',
    );
  }
  const add = (status, message, kind) => ({
    status,
    message,
    action: 'Add an amount',
    goTo: { add: 'amounts', parts: { kind } },
  });
  if (amounts.length === 0) {
    return add(STATUS.noAmounts, 'What will it cost?', 'cost');
  }
  const noName = amounts.findIndex(({ name }) => !isFilled(name));
  if (noName !== -1) {
    return inAmount(
      amounts,
      noName,
      STATUS.noName,
      'name',
      `Amount ${noName + 1} has no name. What is it for?`,
    );
  }
  if (!amounts.some(({ kind }) => kind === 'cost')) {
    return add(
      STATUS.noCost,
      'Nothing costs money yet. What will it cost?',
      'cost',
    );
  }
  if (amounts.every(({ kind }) => kind === 'cost')) {
    return add(
      STATUS.noGain,
      'What does it bring in, or what does doing nothing cost?',
      'gain',
    );
  }
  const wrong = badNumber(plan) ?? badOrder(plan);
  if (wrong) return wrong;
  if (amounts.every(({ low, high }) => readAmount(low) === readAmount(high))) {
    return inAmount(
      amounts,
      0,
      STATUS.noRange,
      'low',
      'Every amount is exact. Which one are you least sure of?',
    );
  }
  const noSource = amounts.findIndex(({ source }) => !isFilled(source));
  if (noSource !== -1) {
    return inAmount(
      amounts,
      noSource,
      STATUS.noSource,
      'source',
      `Where does "${amounts[noSource].name.trim()}" come from? A guess is fine, as long as you say whose it is.`,
    );
  }
  const [, likely] = resultOf(plan);
  if (likely.paysAfter === null && !isFilled(reason)) {
    return inField(
      STATUS.neverPays,
      'reason',
      `In the likely case, it doesn't pay back in ${yearsWords(years)}. Is there another reason to do it?`,
      'Go to the reason',
    );
  }
  return null;
}

// R1.
export const caseStatus = (plan) => firstGap(plan)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(plan) {
  const gap = firstGap(plan);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export function counts({ amounts }) {
  const of = (kind) => amounts.filter((amount) => amount.kind === kind).length;
  const [costs, gains] = [of('cost'), of('gain')];
  return [
    { id: 'costs', count: costs, words: costs === 1 ? 'cost' : 'costs' },
    { id: 'gains', count: gains, words: gains === 1 ? 'benefit' : 'benefits' },
    { id: 'nothing', count: of('nothing'), words: 'of doing nothing' },
  ];
}

const inResult = (index, wordsOf) => (plan) => {
  const result = resultOf(plan);
  return result ? wordsOf(result[index], plan) : '';
};
const difference = (one) => String(one.difference);

export const sheet = {
  key: 'cases',
  item: 'case',
  items: 'cases',
  untitled: 'Untitled case',
  column: 'case',
  example: 'Online booking for the clinic',
  fields: {
    what: { name: 'what you want', limit: 200 },
    nothing: { name: 'if you do nothing', limit: 200 },
    years: {
      name: 'look ahead',
      choices: { 1: '1 year', 2: '2 years', 3: '3 years', 5: '5 years' },
      start: '3',
      also: { 1: '1', 2: '2', 3: '3', 5: '5' },
    },
    months: { name: 'months until it works', limit: 10, isNumber: true },
    reason: { name: 'another reason', limit: 200 },
  },
  tables: {
    amounts: {
      item: 'amount',
      items: 'amounts',
      limit: 50,
      parts: {
        name: { name: 'amount', limit: 80 },
        kind: {
          name: 'kind',
          choices: {
            cost: 'Cost',
            gain: 'Benefit',
            nothing: 'Cost of doing nothing',
          },
          start: 'cost',
        },
        when: {
          name: 'when',
          choices: { once: 'Once', month: 'Each month', year: 'Each year' },
          start: 'once',
          also: {
            monthly: 'month',
            'per month': 'month',
            yearly: 'year',
            'per year': 'year',
          },
        },
        low: { name: 'low', limit: 15, isNumber: true },
        likely: { name: 'likely', limit: 15, isNumber: true },
        high: { name: 'high', limit: 15, isNumber: true },
        source: { name: 'source', limit: 200 },
      },
    },
  },
  worked: {
    fields: {
      'worst difference': inResult(0, difference),
      'likely difference': inResult(1, difference),
      'best difference': inResult(2, difference),
      'pays back after': inResult(1, ({ paysAfter }, { years }) =>
        paysWords(paysAfter, years),
      ),
    },
  },
  ready: STATUS.ready,
  status: caseStatus,
};
