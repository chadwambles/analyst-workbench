// What the tool finds in the words of a claim. Rules R8 to R11 and R13 in
// specs/finding-writer.md.
import { isFilled } from '../../lib/sheet/work.js';
import { oneOf, onlyWords, tidy, whole, wordFinder } from '../../lib/words.js';

const saysWhy = wordFinder([
  'cause',
  'causes',
  'caused',
  'causing',
  'because',
  'because of',
  'due to',
  'thanks to',
  'as a result of',
  'resulted in',
  'results in',
  'result in',
  'led to',
  'leads to',
  'lead to',
  'leading to',
  'makes people',
  'made people',
  'makes them',
  'made them',
  'increases',
  'increased by the',
  'reduces',
  'improves',
  'boosts',
  'drives',
  'drove',
  'triggers',
  'triggered',
  'the reason',
  'is why',
  "that's why",
  'impact of',
  'effect of',
  'effects of',
  'affects',
  'affected',
]);

const saysTooSure = wordFinder([
  'prove',
  'proves',
  'proved',
  'proven',
  'proof',
  'definitely',
  'certainly',
  'clearly',
  'obviously',
  'undoubtedly',
  'without a doubt',
  'no doubt',
  'always',
  'never',
  'everyone',
  'everybody',
  'nobody',
  'no one',
  'guaranteed',
  'guarantees',
  'impossible',
  '100 percent of',
  '100% of',
]);
const isAlways = wordFinder(['always', 'never']);
// "40 percent of them never come back" is a count, and not a promise.
const share = wordFinder([
  'percent',
  'out of',
  'one in',
  'half',
  'most',
  'some',
]);
export const tooSureWords = (claim) => {
  const isShare = claim.includes('%') || share(claim) !== '';
  const words = saysTooSure(claim);
  return isShare && isAlways(words) !== '' ? '' : words;
};

const aNumber = wordFinder([
  'half',
  'third',
  'thirds',
  'quarter',
  'quarters',
  'fifth',
  'fifths',
  'tenth',
  'twice',
  'double',
  'doubled',
  'triple',
  'tripled',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
  'hundred',
  'thousand',
  'million',
  'billion',
  'dozen',
  'percent',
  'one in',
]);
const hasNumber = (text) => /\p{N}/u.test(text) || aNumber(text) !== '';

export const isNoLimit = onlyWords([
  'none',
  'no',
  'nothing',
  'no limits',
  'no limitations',
  'there are none',
]);
// Not filled in yet, whatever it says.
export const isBlankLimit = (text) =>
  isEmptyWord(text) || !/[\p{L}\p{N}]/u.test(text);
const isEmptyWord = onlyWords([
  'n/a',
  'na',
  'not applicable',
  'unknown',
  'tbd',
]);

// "The new page increased sales" says why. "Sales increased last month", "sales
// increased 5 percent" and "the improved page" don't.
const CHANGED =
  'increase,increased,reduce,reduced,improve,improved,boost,boosted';
const WHEN_OR_HOW_MUCH =
  "by,from,to,in,on,at,over,after,before,during,since,until,when,while,as,than,and,but,or,with,within,for,every,each,again,last,this,next,only,also,more,most,less,much,somewhat,slightly,sharply,quickly,slowly,steadily,almost,nearly,about,around,roughly,a,an,one,two,three,four,five,six,seven,eight,nine,ten,twice,half,didn't".split(
    ',',
  );
const CHANGED_SOMETHING = new RegExp(
  `(?<=[\\p{L}\\p{N}]\\s)(?<!(?:^|\\s)(?:the|an?|of|our|their|were|was|is|are|be|been|with)\\s)${whole(`(${oneOf(CHANGED.split(','))})`).source}(?=\\s\\p{L})(?!\\s${whole(oneOf(WHEN_OR_HOW_MUCH)).source})`,
  'iu',
);
const saysItChanged = (text) => tidy(text).match(CHANGED_SOMETHING)?.[1] ?? '';

// "6 in 10 said they left because of the price" is what people told us.
const whatTheySay = wordFinder([
  'say',
  'says',
  'said',
  'tell',
  'told',
  'think',
  'thought',
  'believe',
  'name',
  'named',
  'mentioned',
  'gave',
]);

// R8. After a controlled test it may say so.
export const whyWords = ({ claim, how }) =>
  how === 'test' || (how === 'asked' && whatTheySay(claim) !== '')
    ? ''
    : saysWhy(claim) || saysItChanged(claim);

// Each thing found in the claim, in the order of R13: { kind, words }.
export function findingsOf(finding) {
  const { claim } = finding;
  if (!isFilled(claim)) return [];
  return [
    { kind: 'why', words: whyWords(finding) },
    { kind: 'sure', words: tooSureWords(claim) },
    { kind: 'number', words: hasNumber(claim) ? '' : 'none' },
  ].filter(({ words }) => words !== '');
}

const LINES = {
  why: (words) =>
    `Says why it happened: "${words}". Without a controlled test, you only know that the two things happened together.`,
  sure: (words) => `Too sure: "${words}". One exception would prove you wrong.`,
  number: () => 'No number. How much, how many, or how often?',
};
const SHORT = {
  why: (words) => `Says why: "${words}"`,
  sure: (words) => `Too sure: "${words}"`,
  number: () => 'No number',
};

export const linesOf = (finding) =>
  findingsOf(finding).map(({ kind, words }) => LINES[kind](words));

// For the exports.
export const foundWords = (finding) =>
  findingsOf(finding)
    .map(({ kind, words }) => SHORT[kind](words))
    .join('; ');
