// Words that can mean anything, said of the answer or of the thing to be made. Rule R9 (3)
// in specs/prompt-checker.md.
import { VAGUE } from '../../lib/vagueWords.js';
import { FORM, hasReader, LENGTH } from './words.js';

// A number, a length or a form closes these.
const SIZE =
  'short|brief|concise|succinct|compact|quick|long|lengthy|detailed|briefly|concisely|succinctly|small';
const KNOWN = new Set(
  VAGUE.filter(
    (word) => !/ |^(?:some|several|many|few|various|enough|etc)$/.test(word),
  ),
);
const MANNER = [
  ...KNOWN,
  ...'engaging|professional|professionally|interesting|creative|catchy|compelling|fun|great|cool|smart|persuasive|inspiring|powerful|impactful|polished|natural|accessible|readable|exciting|strong|perfect|beautiful|elegant|snappy|punchy|meaningful|useful|helpful|impressive|attractive|user-friendly|high-quality'.split(
    '|',
  ),
].filter((word) => !SIZE.split('|').includes(word));
const WORD = `(?:${[...new Set([...SIZE.split('|'), ...MANNER])]
  .sort((a, b) => b.length - a.length)
  .join('|')})`;
const ADVERB =
  '(?:briefly|concisely|succinctly|clearly|simply|professionally|properly|nicely|creatively)';
const SOME = `(?:(?:very|really|more|fairly|quite|as|super|truly)\\s+)?${WORD}`;
const SEVERAL = `${SOME}(?:(?:\\s*,\\s*(?:and\\s+|but\\s+)?|\\s+and\\s+|\\s+but\\s+|\\s+yet\\s+)${SOME})*`;
const THING =
  '(?:summary|text|reply|response|introduction|intro|description|article|e-?mail|letter|page|post|notes?|message|overview|explanation|answer|version|report|headline|tagline|slogan|title|feedback|speech|presentation|bio|ads?|paragraph|caption|plan|names?|announcement|newsletter|review|proposal|instructions?|guide|poem|conclusion|abstract|pitch|cover letter|subject line|product description|blog post|invitation|memo|update|comment|sentence|outline|advice|design|website|landing page)';
const MAKE =
  "(?:write|draft|rewrite|give|create|make|compose|prepare|generate|produce|provide|design|add|need|want|i'd like|send)";

const PATTERNS = [
  // write a short and friendly reply
  `\\b${MAKE}\\s+(?:me\\s+|us\\s+)?(?:(?:a|an|some|the|one|two|three|\\d+)\\s+)?(${SEVERAL})\\s+(?:[\\w'-]+\\s+)?${THING}\\b`,
  // keep it short, be concise, make the text engaging
  `\\b(?:keep|make|be|sound|stay|write|must be|should be|has to be|needs to be|to be)\\s+(?:(?:it|this|them|everything|(?:the|your|each|every)\\s+\\w+)\\s+)?(?:sound\\s+|look\\s+|read\\s+)?(${SEVERAL})(?=\\s*(?:[,.;:!]|$|\\n|\\band\\b|\\bbut\\b|\\bto read\\b|\\bfor\\b|\\bso\\b|\\bwith\\b|\\bas\\b|\\bbecause\\b))`,
  // make the backlog better
  `\\bmake\\s+(?:it|this|them|the\\b[^.,;]{1,40})\\s+(better|nicer|good)(?=\\s*(?:[.,;]|$|\\n))`,
  // in a friendly tone
  `\\bin\\s+an?\\s+(${SEVERAL})\\s+(?:tone|style|way|manner|voice)\\b`,
  // explain it briefly
  `\\b(?:explain|describe|summari[sz]e|write|answer|respond|reply|say)\\b(?:\\s+[\\w'\u00a4-]+){0,4}?\\s+(${ADVERB})\\b`,
].map((source) => new RegExp(source, 'gi'));
const EACH = new RegExp(`(?<![\\w-])${WORD}(?![\\w-])`, 'gi');
const FIXED =
  /\b(?:short stor(?:y|ies)|good morning|quick start|best practices?|long read|fun facts?|strong password|clear desk)\b/i;
const IS_QUESTION =
  /\?\s*$|^\s*(?:who|what|when|where|why|how|which|is|are|does|do (?:you|we|i|they|the|these|those|my|our|any|all|people)|can|should)\b/i;
const EXPLAINS =
  /\b(?:means|such as|for example|for instance|e\.g|i\.e|that is|like|as if|as you would|meaning|so that|no jargon|without jargon)\b/i;
const IS_ABOUT_STYLE =
  /\b(?:jargon|first names?|contractions|passive|humou?r|jokes?|slang|everyday words|short words|sentences|we-form|tone|greeting)\b/i;
const STYLE_GUIDE = /\bstyle ?guide\b|\btone of voice\b|\bbrand guide/i;

// [{ from, to, isSize }], each word once, in the order of the text.
export function vagueIn({ sentences, whole, hasExample }) {
  const hasSize = LENGTH.test(whole) || FORM.test(whole);
  const isClosed = hasExample || STYLE_GUIDE.test(whole) || hasReader(whole);
  const sizes = new Set(SIZE.split('|'));
  const found = new Map();
  sentences.forEach(({ from, text }, at) => {
    if (IS_QUESTION.test(text) || /\b(?:if|unless)\b/i.test(text)) return;
    const next = sentences[at + 1]?.text ?? '';
    for (const pattern of PATTERNS)
      for (const match of text.matchAll(pattern)) {
        if (FIXED.test(match[0])) continue;
        if (
          /\b(?:don't|don\u2019t|not|never|no)\s+(?:\w+\s+){0,2}$/i.test(
            text.slice(0, match.index),
          )
        )
          continue;
        const start = match.index + match[0].lastIndexOf(match[1]);
        for (const { 0: word, index } of match[1].matchAll(EACH)) {
          const isSize = sizes.has(word.toLowerCase());
          const end = start + index + word.length;
          // "tone" in "a friendly tone" explains nothing.
          const after = text
            .slice(end)
            .replace(/^\s+(?:tone|style|way|manner|voice)\b/i, '');
          const isSaid =
            new RegExp(`\\b${word} means\\b`, 'i').test(whole) ||
            /^[^.]*:\s*\S/.test(after) ||
            EXPLAINS.test(after) ||
            (!isSize &&
              (IS_ABOUT_STYLE.test(next) || IS_ABOUT_STYLE.test(after)));
          if (isSaid || (isSize ? hasSize : isClosed)) continue;
          const place = from + start + index;
          found.set(place, { from: place, to: place + word.length, isSize });
        }
      }
  });
  return [...found.values()].sort((a, b) => a.from - b.from);
}
