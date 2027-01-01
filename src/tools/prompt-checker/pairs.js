// Two instructions that don't go together, and the rules that can be counted. Rules R9 (8
// and 10) and R10 in specs/prompt-checker.md. Only what is surely an order about the whole
// answer counts.

import { NO, startsWithVerb, wordCount } from './words.js';

const COUNTS = {
  a: 1,
  one: 1,
  single: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  twenty: 20,
  fifty: 50,
};
const LIMIT =
  /\b(?:(at most|no more than|up to|maximum of|max\.?|under|below|fewer than|less than|at least|no fewer than|minimum of|more than|over)\s+)?(\d[\d,]*|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|fifty|(?<=\bin )a(?: single)?|a single)\s+(words?|sentences?|characters?|bullets?|paragraphs?|lines?)\b(?:\s+(?:at most|or fewer|or less|max))?/gi;
const IS_LEAST = /^(?:at least|no fewer|minimum|more than|over)/i;
const IS_MOST = /^(?:at most|no more|up to|max|under|below|fewer|less)/i;

const IS_RULE = /\b(?:must|should|has to|have to|need|needs|you|answers?)\b/i;

// An instruction about a part, in a case, or for each of something.
const IS_PART =
  /\b(?:each|per|every|if|when|whenever|unless|otherwise|then)\b|^\s*(?:begin|start|end|finish|open|close)\b/i;
// A limit for a piece of the answer: "The title has at most 10 words".
const OF_A_PIECE =
  /\b(title|subject|headline|heading|intro|introduction|opening|closing|conclusion|caption|reason|label|first (?:line|sentence|paragraph)|last (?:line|sentence|paragraph))s?\b[^.;]{0,30}$/i;
// Not when that piece is all that is asked for: "Make a title".
const isWholeAnswer = (sentences, piece) =>
  sentences.some(({ text }) =>
    new RegExp(
      `^\\W*(?:make|write|give|create|suggest|draft)\\s+(?:[\\w-]+\\s+){0,3}${piece}`,
      'i',
    ).test(text),
  );
const isDenied = (text, at) =>
  /\b(?:don't|don\u2019t|do not|never|no|not|without|avoid|instead of)\s+(?:\w+\s+){0,2}$/i.test(
    text.slice(Math.max(0, at - 32), at),
  );

const IS_NUMBER = /^\W*\d{1,2}[.)]$/;
const STEP =
  /^(?:\d{1,2}[.)]\s+)?(?:say|give|list|explain|tell|name|describe|add|state|ask|show)\b/i;
// The limits about the whole answer: [{ isMost, isLeast, count, unit, from, to }].
export function limitsIn(sentences) {
  const found = [];
  for (const [at, { text, from }] of sentences.entries()) {
    if (IS_PART.test(text)) continue;
    // "1. Say in one sentence how you read it" is one step of several.
    if (IS_NUMBER.test(sentences[at - 1]?.text ?? '') && STEP.test(text))
      continue;
    const isOrder = startsWithVerb(text) || IS_RULE.test(text);
    for (const match of text.matchAll(LIMIT)) {
      const { 0: words, 1: sign = '', 2: number, 3: unit, index } = match;
      if (!isOrder && !sign && text.length > 50) continue;
      // "a summary of one sentence" and "15 words in a step" are about a part.
      const before = text.slice(0, index);
      if (/\bof\s+$/i.test(before) && !/\banswer of\s+$/i.test(before))
        continue;
      const piece = OF_A_PIECE.exec(before)?.[1];
      if (piece && !isWholeAnswer(sentences, piece)) continue;
      if (/^\s+(?:in|for) (?:a|an)\b/i.test(text.slice(index + words.length)))
        continue;
      // "Start with one sentence that sums it up."
      if (/\b(?:start|begin|open|end|finish|close)s? with\s+$/i.test(before))
        continue;
      if (isDenied(text, index) && !sign) continue;
      found.push({
        isLeast: IS_LEAST.test(sign),
        isMost:
          IS_MOST.test(sign) || /(?:at most|fewer|less|max)$/i.test(words),
        isBelow: /^(?:under|below|fewer|less)/i.test(sign),
        count:
          COUNTS[number.toLowerCase().replace(/^a single$/, 'one')] ??
          Number(number.replaceAll(',', '')),
        unit: unit.toLowerCase().replace(/s$/, ''),
        from: from + index,
        to: from + index + words.length,
      });
    }
  }
  return found;
}

// The places of a pattern in the sentences, without those that are denied or about a part.
function placesOf(sentences, pattern, { isInAnyCase = false, skip } = {}) {
  const found = [];
  for (const { text, from } of sentences) {
    if (!isInAnyCase && IS_PART.test(text)) continue;
    if (skip?.test(text)) continue;
    for (const { 0: words, index } of text.matchAll(pattern))
      if (!isDenied(text, index))
        found.push({ from: from + index, to: from + index + words.length });
  }
  return found;
}

const DETAIL =
  /\bin (?:great |full |more )?detail\b|\b(?:comprehensive|thorough|extensive|exhaustive)\b(?=[^.]*\b(?:answer|reply|update|summary|report|text|explanation|overview)\b)|(?<=\b(?:answer|reply|update|summary|report|text|explanation|overview)\b[^.]{0,40})\b(?:comprehensive|thorough|extensive|exhaustive)\b/gi;
const DETAIL_BUT_SHORT =
  /\b(in (?:great |full |more )?detail)\b[^.]{0,20}\bbut (?:keep|use|write|limit) [^.]{0,16}\b((?:one|a single|1) sentence)\b/i;
const HOW_TO_READ =
  /^\W*(?:read|think|check|look|study|go through|consider|analy[sz]e)\b/i;
const ONLY_FORM =
  /\b(?:only|just|nothing but)\s+(?:with\s+)?(?:valid\s+|the\s+|a\s+|an\s+)?(?:JSON|table|one word|single word)\b|\b(?:one|a single) word only\b|\bJSON only\b/gi;
// JSON or a table can have a place for the reason itself.
const IN_A_FIELD =
  /\bin (?:the|a) (?:[\w"'`]+ )?(?:field|key|column|property)\b|^\W*in (?!(?:the|your) (?:answer|reply))[^,]{1,30},/i;
const HAS_A_FIELD =
  /\b(?:JSON|table) with\b[^.]*\b(?:reasons?|explanation|why|notes?|comments?|rationale)\b/i;
const AND_MORE =
  /\bexplain (?:your|why|how you|the (?:choice|reason))[\w ]{0,20}|\badd a (?:short )?(?:note|comment|explanation)\b|\bsay why\b|\bgive (?:a|your) reasons?\b|\bjustify\b/gi;
const NO_LIST = new RegExp(
  `\\b${NO}\\s+(?:any\\s+)?(?:bullet(?:ed)?\\s+(?:points?|lists?)|bullets?|lists?)\\b`,
  'gi',
);
const A_LIST =
  /\b(?:as|in|into|with|use|give|make|write)\s+(?:me\s+)?(?:a\s+)?(?:bullet(?:ed)?|numbered)\s+(?:lists?|points?)\b|\b(?:use|in|with)\s+(?:\w+\s+){0,2}bullets\b/gi;
// Not what the text is like that has to be changed.
const FROM_TO =
  /\b(?:formal|casual|chatty|informal)\b.*\b(?:as|into|to)\b.*\b(?:formal|casual|chatty|informal)\b|\b(?:message|text|e-?mail|letter|notes?|draft|reply|story|conversation|chat)s?\b[^.]* (?:is|are|was|were) (?:\w+ )?(?:formal|casual|chatty|informal)\b/i;
const FORMAL =
  /(?<!\b(?:the|this|that|from|less|more|my|our|these|those|their) )\bformal\b(?!\s+(?:or|and|vs|versus|to)\b)/gi;
const CASUAL =
  /(?<!\b(?:or|the|this|that|from|my|our|these|those|their) )\b(?:casual|chatty|informal)\b|\buse (?:some |a few |an )?emojis?\b/gi;
const NO_QUESTIONS =
  /\b(?:don't|don\u2019t|do not|never) ask (?:me )?(?:any )?questions?\b|\bask no questions\b/gi;
const ASK_ME = /\bask me\b/gi;
const ONLY_MATERIAL =
  /\b(?:only use|use only|only using|using only)\s+(?:the|this|what|these)\b[\w ]{0,24}/gi;
const OWN_KNOWLEDGE =
  /\byour own knowledge\b|\badd what you know\b|\bwhat you already know\b/gi;

// [{ from, to, other: { from, to } }], the first place of each pair first.
export function clashesIn(sentences) {
  const found = [];
  const add = (ones, others) => {
    for (const one of ones)
      for (const other of others)
        if (one.to <= other.from || other.to <= one.from) {
          const [first, second] =
            one.from < other.from ? [one, other] : [other, one];
          found.push({
            from: first.from,
            to: first.to,
            other: { from: second.from, to: second.to },
          });
          return;
        }
  };
  const limits = limitsIn(sentences);
  const isShort = ({ isLeast, count, unit, isBelow }) =>
    !isLeast &&
    ((unit === 'sentence' && count === 1) ||
      (unit === 'word' && (count < 50 || (isBelow && count === 50))));
  const short = limits.filter(isShort);
  const larger = limits.filter(
    (one) => !one.isMost && one.unit === 'word' && one.count >= 50,
  );
  const details = placesOf(sentences, DETAIL, { skip: HOW_TO_READ });
  if (short.length > 0) add(short, [...details, ...larger]);

  for (const most of limits.filter(({ isLeast }) => !isLeast)) {
    const least = limits.filter(
      (one) => one.isLeast && one.unit === most.unit && one.count > most.count,
    );
    if (least.length > 0 && !(isShort(most) && least[0].unit === 'word')) {
      add([most], least);
      break;
    }
  }
  // In one sentence: "in detail, but keep it to one sentence per point".
  for (const { text, from } of sentences) {
    const both = DETAIL_BUT_SHORT.exec(text);
    if (!both || found.length > 0) continue;
    const at = from + both.index;
    const end = at + both[0].length;
    add(
      [{ from: at, to: at + both[1].length }],
      [{ from: end - both[2].length, to: end }],
    );
  }
  const more = placesOf(sentences, AND_MORE, {
    skip: IN_A_FIELD,
  });
  add(placesOf(sentences, ONLY_FORM, { skip: HAS_A_FIELD }), more);
  add(noList(sentences), placesOf(sentences, A_LIST));
  add(
    placesOf(sentences, FORMAL, { skip: FROM_TO }),
    placesOf(sentences, CASUAL, { skip: FROM_TO }),
  );
  add(
    placesOf(sentences, NO_QUESTIONS),
    placesOf(sentences, ASK_ME, { isInAnyCase: true }),
  );
  add(placesOf(sentences, ONLY_MATERIAL), placesOf(sentences, OWN_KNOWLEDGE));
  return found.sort((a, b) => a.from - b.from);
}
const noList = (sentences) => placesOf(sentences, NO_LIST);

const sentenceCount = (text) =>
  (text.trim().match(/[.!?]+(?=\s|$)/g) ?? []).length +
  (/[.!?]["')]?\s*$/.test(text) ? 0 : 1);
const SIZES = {
  word: wordCount,
  sentence: sentenceCount,
  character: (text) => [...text].length,
};
const not = (things) => new RegExp(`\\b${NO}\\s+(?:any\\s+)?${things}\\b`, 'i');
const NONE = [
  [not('(?:bullets?|lists?)'), /^\s*[-*\u2022]\s/m],
  [not('emojis?'), /\p{Extended_Pictographic}/u],
  [not('exclamation (?:marks?|points?)'), /!/],
];
const FIRST_WORD =
  /\b(?:start|begin)s?\b[^."\u201c]{0,40}?\bwith\b(?: the words?)? ["\u201c]([^"\u201d]+)["\u201d]/i;

// Tests from the rules that can be counted or seen: [(text) => whether it breaks one].
// own: the same sentences with the words between quotes in them.
export function brokenBy(sentences, own) {
  const rules = limitsIn(sentences)
    .filter(
      ({ isLeast, isMost, unit, count }) =>
        !isLeast && unit in SIZES && (isMost || count === 1),
    )
    .map(({ unit, count, isBelow }) => (text) => {
      const size = SIZES[unit](text);
      return isBelow ? size >= count : size > count;
    });
  for (const { text, from, to } of sentences) {
    if (/\b(?:if|when|unless|otherwise)\b/i.test(text)) continue;
    for (const [rule, sign] of NONE)
      if (rule.test(text)) rules.push((example) => sign.test(example));
    const first = FIRST_WORD.exec(own.slice(from, to));
    if (first && !isDenied(text, first.index))
      rules.push(
        (example) =>
          !example.toLowerCase().startsWith(first[1].trim().toLowerCase()),
      );
  }
  if (
    placesOf(
      sentences,
      /\b(?:only|just|nothing but)\s+(?:with\s+)?(?:valid\s+|the\s+)?JSON\b|\bJSON only\b/gi,
    ).length > 0
  )
    rules.push((example) => !/^(?:\{[^]*\}|\[[^]*\])$/.test(example));
  return rules;
}
