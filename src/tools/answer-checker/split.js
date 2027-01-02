// Cuts an answer of an AI in sentences, and finds those that have something to check. Rule
// R8 in specs/answer-checker.md. Nothing of the answer is lost: a piece that has nothing to
// check is still a piece.
import { cutText } from '../../lib/cutText.js';

const MOST = 200;
const LONGEST = 1000;

const FENCE = /^\s*(`{3,}|~{3,})/;
const HEADING = /^ {0,3}#{1,6}\s+/;
// A line that is only a bold text is a heading too.
const BOLD_LINE = /^\s*(?:\*\*[^*]+\*\*|__[^_]+__):?\s*$/;
const ITEM = /^[\s>]*(?:[-*+\u2022]|\d{1,3}[.)])\s+/;
const DIVIDER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
// "[2] Lee, A. Short forms win." in a list of sources.
const SOURCE_LINE = /^\s*\[\^?\d{1,3}\]:?\s+\S/;
// "Founded: 1998", with another such line above it.
const PAIR_LINE = /^\s*\p{Lu}[\p{L} ]{0,30}: \S.{0,80}$/u;
const isRow = (line) => /^\s*\|.*\|/.test(line) || / \| /.test(line);
const hasWords = (text) => /[\p{L}\p{N}]/u.test(text);

// The lines with their places, without the line break.
function linesOf(text) {
  const lines = [];
  for (let from = 0; from < text.length;) {
    const next = text.indexOf('\n', from);
    const end = next === -1 ? text.length : next;
    const to = text[end - 1] === '\r' && end > from ? end - 1 : end;
    lines.push({ from, to, text: text.slice(from, to) });
    from = end + 1;
  }
  return lines;
}

const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replaceAll('\\|', '|').trim());
// "Region: North. Stayed: 62%."
function rowText(headings, line) {
  return cellsOf(line)
    .map((cell, at) => {
      if (cell === '') return '';
      const name = headings[at];
      return `${name ? `${name}: ` : ''}${cell.replace(/\.$/, '')}.`;
    })
    .filter(Boolean)
    .join(' ');
}

const ABBREVIATION =
  /(?:^|[\s("'\u201c\u2018[*_])(?:dr|mr|mrs|ms|prof|st|jr|sr|e\.g|i\.e|approx|vs|inc|ltd|fig|vol|ca|cf|al|dept|est|gen|capt|sen|rep|gov|rev|lt|col|sgt|mt|ft|\p{L})$/iu;
// These end no sentence when a number comes: "Sept. 3", "ext. 12".
const BEFORE_NUMBER =
  /(?:^|[^\p{L}])(?:no|nos|sec|ext|incl|pp|ch|art|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)$/iu;
// "the U.S. Census Bureau". A new sentence starts with one of these.
const INITIALS = /(?:^|[^\p{L}])(?:\p{Lu}\.)+\p{Lu}$/u;
const STARTS_SENTENCE =
  /^["\u201c(]?(?:The|It|We|They|He|She|You|This|That|These|Those|There|In|On|At|As|By|For|From|If|When|While|But|And|So|Or|However|A|An|I|Its|Their|Our|His|Her|My|Your|Most|Many|Some|All|No|Not|After|Before|Since|With|What|Why|How)\b/;
// Where the sentences of a piece of text end: [to], the last one is the end of it.
function endsIn(text) {
  const quotes = [
    ...text.matchAll(/["\u201c][^"\u201c\u201d]{1,400}["\u201d]/g),
  ].map(({ 0: all, index }) => ({ from: index, to: index + all.length }));
  let quote = 0;
  const ends = [];
  for (const { 0: all, 1: stop, index } of text.matchAll(
    /([.!?\u2026]+)["'\u201d\u2019)\]*_]*(?=\s|$)/g,
  )) {
    const to = index + all.length;
    while (quotes[quote]?.to < to) quote += 1;
    const isInside = quotes[quote]?.from < index && to < quotes[quote].to;
    if (isInside) continue;
    const rest = text.slice(to, to + 40).trimStart();
    // "Yahoo! has 3 offices." and "He asked "Is it open?" and left." go on. After a question
    // without quotes an answer can come: "Is it open? yes."
    const canGoOn = !stop.includes('?') || /["\u201d]/.test(all);
    if (canGoOn && /^\p{Ll}/u.test(rest)) continue;
    if (stop === '.') {
      const before = text.slice(Math.max(0, index - 12), index);
      if (ABBREVIATION.test(before)) continue;
      if (BEFORE_NUMBER.test(before) && /^\d/.test(rest)) continue;
      // "At 5 p.m. John left."
      if (/\d ?[ap]\.m$/i.test(before) && !STARTS_SENTENCE.test(rest) && rest)
        continue;
      if (INITIALS.test(before) && !STARTS_SENTENCE.test(rest) && rest !== '')
        continue;
    }
    ends.push(to);
  }
  if (ends.at(-1) !== text.length) ends.push(text.length);
  return ends;
}

const GOODBYE =
  /^(?:(?:(?:kind|best|warm) )?(?:regards|wishes)|all the best|sincerely|cheers|good luck)\b[^.!?\d]{0,40}[.!,]?$/i;
const GREETING =
  /^(?:hi|hello|hey|dear|good (?:morning|afternoon|evening)|greetings|welcome|sure|certainly|absolutely|of course|great question|thanks|thank you)\b[^.!?\d]{0,40}[.!,:]?$/i;

// [{ kind, from, to, text }]
export function sentencesIn(answer) {
  const pieces = [];
  const add = (kind, from, to, text) => {
    if (!hasWords(text)) return;
    pieces.push({ kind, from, to, text });
  };
  // On one line, and without the marks of a quoted line.
  const clean = (text) => text.replace(/\s*\r?\n[ \t>]*/g, ' ').trim();
  function addSentences(from, to) {
    const text = answer.slice(from, to);
    let at = 0;
    for (const end of endsIn(text)) {
      const own = text.slice(at, end);
      const start = at + own.length - own.trimStart().length;
      const words = clean(own);
      let kind = 'sentence';
      if (/\?["'\u201d\u2019)\]*_]*$/.test(words)) kind = 'question';
      else if (GREETING.test(words) || GOODBYE.test(words)) kind = 'greeting';
      if (words !== '') add(kind, from + start, from + end, words);
      at = end;
    }
  }

  const lines = linesOf(answer);
  const nextFence = new Array(lines.length).fill(-1);
  for (let at = lines.length - 1, found = -1; at >= 0; at -= 1) {
    nextFence[at] = found;
    if (FENCE.test(lines[at].text)) found = at;
  }
  // Whether a line starts something else than a sentence that goes on.
  const startsNew = (at) => {
    const { text } = lines[at];
    return (
      text.trim() === '' ||
      HEADING.test(text) ||
      BOLD_LINE.test(text) ||
      ITEM.test(text) ||
      SOURCE_LINE.test(text) ||
      (PAIR_LINE.test(text) && PAIR_LINE.test(lines[at - 1]?.text ?? '')) ||
      (FENCE.test(text) && nextFence[at] !== -1) ||
      isTable(at)
    );
  };
  const isTable = (at) =>
    isRow(lines[at].text) &&
    at + 1 < lines.length &&
    lines[at + 1].text.includes('-') &&
    DIVIDER.test(lines[at + 1].text);

  for (let at = 0; at < lines.length; at += 1) {
    const { from, to, text } = lines[at];
    if (text.trim() === '') continue;
    if (FENCE.test(text) && nextFence[at] !== -1) {
      const end = nextFence[at];
      add('code', from, lines[end].to, answer.slice(from, lines[end].to));
      at = end;
      continue;
    }
    if (HEADING.test(text) || BOLD_LINE.test(text)) {
      const mark = HEADING.exec(text)?.[0].length ?? 0;
      add('heading', from + mark, to, text.slice(mark).trim());
      continue;
    }
    if (isTable(at)) {
      const headings = cellsOf(text);
      add('headings', from, to, headings.join(' | '));
      at += 1;
      while (at + 1 < lines.length && isRow(lines[at + 1].text)) {
        at += 1;
        const row = lines[at];
        add('row', row.from, row.to, rowText(headings, row.text));
      }
      continue;
    }
    if (SOURCE_LINE.test(text)) {
      add('item', from, to, text.trim());
      continue;
    }
    const mark = ITEM.exec(text);
    if (mark) {
      let last = at;
      while (
        last + 1 < lines.length &&
        /^\s{2,}\S/.test(lines[last + 1].text) &&
        !startsNew(last + 1)
      )
        last += 1;
      const start = from + mark[0].length;
      add(
        'item',
        start,
        lines[last].to,
        clean(answer.slice(start, lines[last].to)),
      );
      at = last;
      continue;
    }
    const quoted = /^[\s>]*/.exec(text)[0].length;
    let last = at;
    while (last + 1 < lines.length && !startsNew(last + 1)) last += 1;
    addSentences(from + quoted, lines[last].to);
    at = last;
  }
  return pieces;
}

const LINK = /\bhttps?:\/\/\S+|\bwww\.[^\s.]\S*|\]\([^)\s]+\)/gi;
const SOURCE =
  /\baccording to\b|\b(?:an?|one|another|this|new|recent|\d{4}) (?:[\w-]{1,30} )?stud(?:y|ies)\b|\bstudies (?:show|suggest|found|find|say)|\b(?:research|data|evidence|surveys?|reports?|polls?)(?: \w{1,30})? (?:shows?|showed|suggests?|finds?|found|says?|indicates?|confirms?)\b|\b(?:researchers|scientists|experts)\b|\bdoi\b|\b10\.\d{4,9}\/\S|\bisbn\b|\[\^?\d{1,3}\]|[\u00b9\u00b2\u00b3\u2070-\u2079]/iu;
// "Walker (2017)", "Walker and Lee (2017)", "(Walker, 2017)"
const AUTHOR =
  /(?<![\p{L}'\u2019-])\p{Lu}[\p{L}'\u2019-]+(?: (?:and|&) \p{Lu}[\p{L}'\u2019-]+| et al\.?)?,? \((?:1[5-9]|20)\d\d[a-z]?\)|\(\p{Lu}[\p{L}'\u2019-]+[^()]{0,40}, (?:1[5-9]|20)\d\d[a-z]?\)/u;
const DAY_OR_MONTH =
  'January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday';
const TWO_CAPITALS =
  /[\p{L}\p{N},;:)"\u201d] +["\u201c(]?\p{Lu}[\p{L}'\u2019-]+ +\p{Lu}[\p{L}'\u2019-]+/u;
const AFTER_WORD = new RegExp(
  `\\b(?:by|at|from|called|named) +(?:the )?(?!(?:${DAY_OR_MONTH})\\b)\\p{Lu}[\\p{L}'\\u2019-]+`,
  'u',
);
// "Two tablets", "half of them", "in March".
const NUMBER_WORDS = new RegExp(
  `\\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:-\\w+)?|hundreds?|thousands?|dozens?|half|a (?:third|quarter)|two thirds|percent|million|billion)\\b|\\b(?:January|February|April|June|July|August|September|October|November|December)\\b|\\b[Ii]n (?:March|May)\\b`,
  'i',
);
const ONLY_WORDS =
  /\b(?:must|safe|unsafe|causes?|cures?|prevents?|without|legal|illegal|always|never|all|none|every|everyone|everybody|everything|nobody|only(?! if\b)|first|last|largest|biggest|smallest|highest|lowest|oldest|newest|fastest|greatest|best|worst|most|proven|guaranteed)\b/i;
export const QUOTE = /["\u201c]([^"\u201c\u201d]{1,1000})["\u201d]/g;
export const hasQuote = (text) =>
  [...text.matchAll(QUOTE)].some(
    ({ 1: words }) => words.trim().split(/\s+/).length >= 4,
  );

// What comes after these in quote marks is a name, and not what somebody said.
const IS_TITLE =
  /\b(?:report|song|book|button|film|movie|article|paper|study|album|chapter|section|titled|called|named|entitled|press|click|menu|option|screen|page|course|podcast|show|series|poem|painting|game|policy|document|file|guide|heading|title|headline) ?$/i;
// A quote of four words or more with somebody who says it.
export const isQuotedIn = (text) =>
  isSaidBy(text) &&
  [...text.matchAll(QUOTE)].some(
    ({ 1: words, index }) =>
      words.trim().split(/\s+/).length >= 4 &&
      !IS_TITLE.test(text.slice(0, index)),
  );

const SAYS =
  /\b(?:said|says?|saying|wrote|writes?|written|states?|stated|told|tells|according to)\b/i;
// Whether a sentence with a quote has somebody or something that says it. It isn't looked
// for in the quote itself.
export function isSaidBy(text) {
  const around = text.replace(QUOTE, ' ');
  return (
    SAYS.test(around) ||
    SOURCE.test(around) ||
    AUTHOR.test(around) ||
    TWO_CAPITALS.test(around) ||
    AFTER_WORD.test(around) ||
    /^\p{Lu}[\p{L}'\u2019-]+ \p{Lu}[\p{L}'\u2019-]+/u.test(around)
  );
}

const onlyWordIn = (plain) =>
  ONLY_WORDS.exec(
    plain.replace(/^\W*(?:(?:first|last)(?: of all)?|next),/i, ''),
  )?.[0].toLowerCase() ?? '';
// The word of a sentence that says more than most can prove, such as "always", or ''.
export const strongWordIn = (text) => onlyWordIn(text.replace(LINK, ' '));

// Why a sentence has something to check, in the order that sayWhy has them.
export function whyOf(text) {
  const plain = text
    .replace(LINK, ' ')
    .replace(/\[\^?\d{1,3}\]/g, ' ')
    .replace(/\bdoi:?\s*\S+/gi, ' ');
  const isIn = {
    number: /\d/.test(plain) || NUMBER_WORDS.test(plain),
    name: TWO_CAPITALS.test(plain) || AFTER_WORD.test(plain),
    quote: hasQuote(text),
    source: SOURCE.test(text) || AUTHOR.test(text),
    link: new RegExp(LINK.source, 'i').test(text),
    word: onlyWordIn(plain) !== '',
  };
  return Object.keys(isIn).filter((why) => isIn[why]);
}

const SAID = {
  number: 'a number',
  name: 'a name',
  quote: 'a quote',
  source: 'a source',
  link: 'a link',
  word: 'a word such as always or best',
};
// word: the one it has, for "always" in place of "a word such as".
export function sayWhy(why, word = '') {
  const all = Object.keys(SAID)
    .filter((one) => why.includes(one))
    .map((one) => (one === 'word' && word ? `the word "${word}"` : SAID[one]));
  if (all.length === 0) return '';
  const last = all.pop();
  return `It has ${all.length > 0 ? `${all.join(', ')} and ${last}` : last}.`;
}

// A sentence in parts that fit, at a comma or else at a space.
function partsOf(text) {
  const parts = [];
  let rest = text;
  while (rest.length > LONGEST) {
    const start = cutText(rest, LONGEST);
    const comma = start.lastIndexOf(', ');
    const space = start.lastIndexOf(' ');
    const at = (comma > 0 && comma + 1) || (space > 0 && space) || start.length;
    parts.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest !== '') parts.push(rest);
  return parts;
}

const isClaim = ({ kind, text }, why) => {
  // The headings of a table stand in each of its rows.
  if (['code', 'greeting', 'headings'].includes(kind)) return false;
  if (kind === 'heading' || kind === 'question')
    return (
      /\d|\b(?:percent|million|billion)\b/i.test(text) && why.includes('number')
    );
  return why.length > 0;
};
export const firstWords = (text) => text.split(/\s+/).slice(0, 6).join(' ');
// Every claim, also more than an answer can hold: [{ text, from, why }]
export function allClaims(answer) {
  const claims = [];
  for (const piece of sentencesIn(answer)) {
    const why = whyOf(piece.text);
    if (!isClaim(piece, why)) continue;
    let { from } = piece;
    for (const text of partsOf(piece.text)) {
      claims.push({ text, from, why });
      from += text.length + 1;
    }
  }
  return claims;
}
export function claimsIn(answer) {
  const claims = allClaims(answer);
  const left = claims.slice(MOST);
  return {
    claims: claims.slice(0, MOST),
    more: left.length,
    moreFrom: left.length > 0 ? firstWords(left[0].text) : '',
  };
}
