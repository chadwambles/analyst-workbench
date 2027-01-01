// The findings of a lookup in words. R11 in specs/lookup-builder.md. match.js finds them.
import { cutText } from '../../lib/cutText.js';
import { LEFT } from './formulas.js';

const MOST = 5;
const SHOWN = 40;
const HARD = /[\u00a0\u2007\u202f]/;
const number = (count) => count.toLocaleString('en-US');
const and = (words) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
const short = (value) =>
  value.trim().length > SHOWN
    ? `${cutText(value.trim(), SHOWN)}...`
    : value.trim();

// Up to five of them, "and 12 more".
export function named(values) {
  const words = values.slice(0, MOST).map(short);
  const more = values.length - words.length;
  return more > 0 ? `${words.join(', ')} and ${number(more)} more` : and(words);
}
const finding = (id, words, values = [], needsReason = true) => ({
  id,
  words,
  values,
  needsReason,
});

export const noMatch = (values) =>
  finding(
    'noMatch',
    `${values.length === 1 ? '1 value has' : `${number(values.length)} values have`} no match: ${named(values)}.`,
    values,
  );

// all: [{ value, times, isSame }]. isSame: its rows give the same.
export function twice(all) {
  const say = (some, isSame) => {
    const values = some.map(({ value }) => value);
    const [first] = some;
    const there =
      some.length === 1
        ? `${named(values)} is there ${number(first.times)} times`
        : `${named(values)} are there more than once`;
    const words = isSame
      ? `${there}. It makes no difference here, because they say the same.`
      : `${there}, and the rows differ. Only the first one is found.`;
    return finding('twice', words, values, !isSame);
  };
  return [false, true].flatMap((isSame) => {
    const some = all.filter((one) => one.isSame === isSame);
    return some.length > 0 ? [say(some, isSame)] : [];
  });
}

// Where the space is that a value has, in words.
function whereIn(text) {
  const [, before] = /^(\s*)/.exec(text);
  const after = /(\s*)$/.exec(text)[1];
  const isHidden = HARD.test(text);
  if (after && !before) return `a ${isHidden ? 'hidden ' : ''}space at the end`;
  if (before && !after) return `a ${isHidden ? 'hidden ' : ''}space in front`;
  if (before) return 'spaces around it';
  return 'a hidden space';
}
// all: [{ value, other }], as they are in the two tables. loose: without the spaces.
export function spaces(all, loose) {
  const groups = new Map();
  for (const { value, other } of all) {
    const [isFirst, isSecond] = [value, other].map((one) => one !== loose(one));
    const words =
      isFirst && isSecond
        ? 'other spaces in the first table than in the second'
        : `${whereIn(isFirst ? value : other)} in the ${isFirst ? 'first' : 'second'} table`;
    groups.set(words, [...(groups.get(words) ?? []), loose(value)]);
  }
  return [...groups].map(([words, values]) =>
    finding(
      'space',
      values.length === 1
        ? `${named(values)} has ${words}. Without it, it matches.`
        : `${named(values)} have ${words}. Without it, they match.`,
      values,
    ),
  );
}

const KIND = { number: 'a number', text: 'text', date: 'a real date' };
export const kindsDiffer = ({ find, match }, first, second) =>
  finding(
    'kinds',
    `${find} is ${KIND[first]} in the first table and ${find === match ? '' : `${match} is `}${KIND[second]} in the second, so nothing matches. Make them the same.`,
  );
export const pointOrThousand = (value) =>
  finding(
    'point',
    `${short(value)} is read with a point before the decimals. Is it a thousand in your sheet? Then choose "My sheet uses ;".`,
    [value],
    false,
  );
// kind: what the others in that column are.
export const bothKinds = (name, texts, count, kind) =>
  finding(
    'kinds',
    `${number(texts)} of the ${number(count)} values in ${name} ${texts === 1 ? 'is' : 'are'} text. ${texts === 1 ? "That one doesn't" : "Those don't"} match ${KIND[kind]}.`,
  );

// what: 'down', 'twice' or 'other'.
export const outOfOrder = (what, value, before) =>
  finding(
    'order',
    {
      down: () =>
        `The steps have to go up. ${short(value)} comes after ${short(before)}.`,
      twice: () =>
        `The steps have to go up. ${short(value)} is there twice. XLOOKUP takes the first one, and VLOOKUP and MATCH the last one.`,
      other: () =>
        `The steps have to be numbers that go up, and "${short(value)}" isn't one.`,
    }[what](),
    [value],
  );

export function belowFirst(values, hasText) {
  const isOne = values.length === 1;
  return finding(
    'below',
    `${isOne ? '1 value is' : `${number(values.length)} values are`} below the first step, so ${isOne ? 'it' : 'they'} ${hasText ? `${isOne ? 'shows' : 'show'} that text` : `${isOne ? 'gives' : 'give'} #N/A`}.`,
    values,
  );
}

const REST =
  'XLOOKUP looks for the sign itself. In the other two, ~ in front of a sign means the sign itself, so use XLOOKUP or write';
export function signs(values) {
  const [value] = values;
  const [sign] = /[*?~]/.exec(value);
  const start = /^([^*?~]+)\*$/.exec(value)?.[1];
  const words =
    values.length > 1
      ? `${named(values)} have a sign with a meaning in VLOOKUP and MATCH, and can find another value.`
      : start
        ? `${short(value)} finds the first value that starts with ${short(start)} in VLOOKUP and MATCH.`
        : `${short(value)} has a sign with a meaning in VLOOKUP and MATCH, and can find another value.`;
  return finding('sign', `${words} ${REST} ~${sign}.`, values);
}

export const tooLong = (values) =>
  finding(
    'long',
    `${values.length === 1 ? '1 value has' : `${number(values.length)} values have`} more than 255 characters: ${named(values)}. In Excel, VLOOKUP and MATCH give #VALUE! for it, and IFNA doesn't hide that. XLOOKUP can do it.`,
    values,
  );

export const shortened = (values) =>
  finding(
    'short',
    `${values.length === 1 ? '1 value is' : `${number(values.length)} values are`} shortened: ${named(values)}. Two long numbers can look the same like that, and match here and not in your sheet. Show all their digits in your sheet, and paste the rows again.`,
    values,
  );

export const toTheLeft = () => finding('left', LEFT, [], false);
