// The scores and the order. Rules R4 to R7 in specs/prioritization-scorer.md.

import {
  choiceWords,
  CHOICES,
  isFilled,
  METHODS,
  PART_WORDS,
  readNumber,
} from './values.js';

const isTyped = (part) => !(part in CHOICES);

export const labelOf = (option, index) =>
  option.name.trim() || `Option ${index + 1}`;

// What is wrong with the scores of one option, as [{ part, message }], in the
// order on screen. message is null for a score that is not there yet.
export function scoreProblems(option, method) {
  if (method === 'moscow' && option.group === 'wont') return [];
  return METHODS[method].parts.flatMap((part) => {
    if (!isFilled(option[part])) return [{ part, message: null }];
    const problem = isTyped(part) && readNumber(part, option[part]).problem;
    return problem ? [{ part, message: problem }] : [];
  });
}

// The score as a whole number over another, so that two can be compared without
// rounding. null without every part of it.
export function scoreOf(option, method) {
  if (method === 'moscow' || scoreProblems(option, method).length > 0) {
    return null;
  }
  if (method === 'wsjf') {
    const { value, urgency, risk, size } = option;
    return {
      over: Number(value) + Number(urgency) + Number(risk),
      under: Number(size),
    };
  }
  const reach = readNumber('reach', option.reach).hundredths;
  const effort = readNumber('effort', option.effort).hundredths;
  // Impact in quarters and confidence in percents are whole numbers too.
  return {
    over: reach * Number(option.impact) * 4 * Number(option.confidence),
    under: effort * 400,
  };
}

// Above 0 when a is the higher score. BigInt, because these get very long.
export function compareScores(a, b) {
  const difference =
    BigInt(a.over) * BigInt(b.under) - BigInt(b.over) * BigInt(a.under);
  return difference > 0n ? 1 : difference < 0n ? -1 : 0;
}

// Rounded from the whole numbers, so that exactly half always goes up.
function round({ over, under }, decimals) {
  const scale = 10n ** BigInt(decimals);
  const digits = String(
    (2n * BigInt(over) * scale + BigInt(under)) / (2n * BigInt(under)),
  ).padStart(decimals + 1, '0');
  return `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
}

export function showScore(score) {
  if (score.over === 0) return '0';
  if (score.over >= score.under) return round(score, 1);
  const shown = round(score, 2);
  return shown === '0.00' ? 'under 0.01' : shown;
}

// For the CSV.
export const fullScore = (score) =>
  round(score, 6).replace(/0+$/, '').replace(/\.$/, '');

function howOf(option, method) {
  if (method === 'wsjf') {
    const { value, urgency, risk, size } = option;
    return `(${value} + ${urgency} + ${risk}) / ${size}`;
  }
  const { reach, impact, confidence, effort } = option;
  return `${reach.trim()} x ${impact} x ${confidence}% / ${effort.trim()}`;
}

const list = (words) =>
  words.length === 1
    ? words[0]
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
const upperFirst = (text) => text[0].toUpperCase() + text.slice(1);

// Such as "Impact and effort are missing". Empty when nothing is wrong.
export function problemWords(problems) {
  const names = (isMissing) =>
    problems
      .filter(({ message }) => (message === null) === isMissing)
      .map(({ part }) => PART_WORDS[part]);
  const missing = names(true);
  const broken = names(false);
  return [
    missing.length > 0 &&
      `${list(missing)} ${missing.length === 1 ? 'is' : 'are'} missing`,
    broken.length > 0 && `${list(broken)} can't be used`,
  ]
    .filter(Boolean)
    .map(upperFirst)
    .join('. ');
}

// R6. Highest first, and those without a score at the end:
// [{ option, label, rank, score, how }]. rank is null without a score.
export function rankOptions({ options, method }) {
  const rows = options.map((option, index) => {
    const score = scoreOf(option, method);
    return {
      option,
      label: labelOf(option, index),
      rank: null,
      score,
      how: score
        ? howOf(option, method)
        : problemWords(scoreProblems(option, method)),
    };
  });
  const scored = rows
    .filter(({ score }) => score)
    .sort((a, b) => compareScores(b.score, a.score));
  scored.forEach((row, index) => {
    const above = scored[index - 1];
    const isEqual = above && compareScores(above.score, row.score) === 0;
    row.rank = isEqual ? above.rank : index + 1;
  });
  return [...scored, ...rows.filter(({ score }) => !score)];
}

const GROUPS = CHOICES.group.map(([group]) => group);
const COUNTED = GROUPS.filter((group) => group !== 'wont');

const isTooMuch = (effort, total) => effort * 100 > total * 60;

// In whole percents. Musts over the limit are rounded up, so that it never says
// 60% when it is more.
const percentOf = (group, effort, total) =>
  group === 'must' && isTooMuch(effort, total)
    ? Math.floor((effort * 100 + total - 1) / total)
    : Math.round((effort * 100) / total);

// R7. How the effort is divided, as { total, shares, isOver }, in
// whole percents. null until every option has a group and an effort that can be
// used, and when every option is left out.
export function divideEffort(options) {
  const counted = options.filter(({ group }) => group !== 'wont');
  if (counted.length === 0) return null;
  if (options.some((option) => scoreProblems(option, 'moscow').length > 0)) {
    return null;
  }
  const efforts = Object.fromEntries(COUNTED.map((group) => [group, 0]));
  for (const { group, work } of counted) {
    efforts[group] += readNumber('work', work).hundredths;
  }
  const total = COUNTED.reduce((sum, group) => sum + efforts[group], 0);
  const shares = Object.fromEntries(
    COUNTED.map((group) => [group, percentOf(group, efforts[group], total)]),
  );
  return { total, shares, isOver: isTooMuch(efforts.must, total) };
}

export const sharesLine = ({ shares }) =>
  `${COUNTED.map((group) => `${choiceWords('group', group)} ${shares[group]}%`).join(', ')}.`;

// R7. By group, in the order of the list inside each:
// [{ option, label, group, effort, share }]. share is '' until it is known.
export function groupOptions({ options }) {
  const divided = divideEffort(options);
  const rows = options.map((option, index) => {
    const isLeftOut = option.group === 'wont';
    const effort = option.work.trim();
    return {
      option,
      label: labelOf(option, index),
      group: choiceWords('group', option.group) || 'No group yet',
      effort: effort || (isLeftOut ? '' : 'No effort yet'),
      share:
        divided && !isLeftOut
          ? `${percentOf(option.group, readNumber('work', effort).hundredths, divided.total)}%`
          : '',
    };
  });
  return [...GROUPS, ''].flatMap((group) =>
    rows.filter(({ option }) => option.group === group),
  );
}
