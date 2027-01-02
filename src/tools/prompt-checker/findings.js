// What is vague, missing or contradictory in a prompt. Rule R9 in specs/prompt-checker.md.
// When a rule isn't sure, it stays quiet.
import { onOneLine } from '../../lib/foundText.js';
import { findForms } from '../../lib/private/forms.js';
import { isEnglish } from './cut.js';
import { brokenBy, clashesIn } from './pairs.js';
import { vagueIn } from './vague.js';
import { viewOf } from './view.js';
import {
  FORM,
  hasReader,
  hasTaskVerb,
  LANGUAGE,
  LENGTH,
  MATERIAL_WORD,
  MENTIONS,
  NO,
  OTHER_TASK,
  startsWithVerb,
  wordCount as count,
} from './words.js';

const SHORT = 25;
const LONG_MATERIAL = 300;

const isShort = ({ prompt, hasMaterial }) =>
  !hasMaterial && count(prompt) <= SHORT;
export const isShortRequest = (prompt) => isShort(viewOf(prompt));

const ASKS =
  /\?|\b(?:help me|let's|let\u2019s|give me|i'd like|i\u2019d like|i would like|i need|i want|looking for)\b|^\s*(?:who|what|when|where|why|how|which)(?:['\u2019]?(?:s|re|d))?\b|^\s*(?:is|are|does|do|did|was|were|can|should) (?:this|these|it|there|the|my|our)\b/im;
const ALSO_ASKS =
  /\b(?:sum up|think of|think up|come up with|work out|put together|look at|go through|turn into)\b/i;
const RESULT =
  /^\W*\d+ \p{L}+|\b(?:summary|translation|pros and cons|ideas|tips|recipe|outline|synonyms?|checklist|overview of|definition of|meaning of|diff(?:erence)? between|formula|regex)\b/imu;
// "vlookup returns #N/A" is how somebody types in a search box. A sentence with a period can
// be a text that was pasted alone.
const IS_ROLE =
  /^\W*(?:you(?:'re|\u2019re| are)|act|pretend|imagine|as an?|i|we|my|our)\b/i;
const isSearch = ({ prompt, hasMaterial }) =>
  !hasMaterial &&
  count(prompt) >= 3 &&
  count(prompt) <= 12 &&
  !/[.\n:]/.test(prompt.trim()) &&
  /^[a-z\d]/.test(prompt.trim()) &&
  !IS_ROLE.test(prompt);
const hasTask = (view) => {
  const { own, sure } = view;
  return (
    ASKS.test(own) ||
    ALSO_ASKS.test(sure) ||
    RESULT.test(own) ||
    hasTaskVerb(sure) ||
    isSearch(view)
  );
};

// The name of the material, as it goes in the words to add.
function materialName({ prompt, parts, own }) {
  const part =
    parts.find(({ kind, name }) => kind === 'material' && name) ??
    parts.find(({ kind, name }) => kind === 'place' && name);
  const named = part?.name.replace(/ [ab\d]$/, '');
  if (named && /^[a-z][a-z ]{1,30}$/.test(named) && named !== 'input')
    return named;
  return (
    (MATERIAL_WORD.exec(own) ??
      MATERIAL_WORD.exec(prompt))?.[0].toLowerCase() ?? 'text'
  );
}

const MAKES =
  /^(?:(?:then|now|next|also|finally|after that)\b[, ]*)?(?:write|draft|create|make|plan|design|translate|summari[sz]e|compose|prepare)\b/i;
const NEW_THING =
  /^(?:then|now|next|also|finally|after that)\b[, ]*(?:write|draft|create|make|plan|design|prepare) (?:a|an)\b/i;
const NEXT = /^(?:then|now|next|also|finally|after that)\b[, ]*/i;
const SAME_THING =
  /\b(?:it|its|them|they|these|this|those|that|above|summary|same|result|answer|points|bullets|each)\b/i;
const contentWords = (text) => text.toLowerCase().match(/[a-z]{4,}/g) ?? [];

function otherTask({ sentences, parts, prompt, sure }) {
  for (const [at, { from, text }] of sentences.entries()) {
    const said = OTHER_TASK.exec(text);
    if (!said || at === 0) continue;
    const start = from + text.toLowerCase().indexOf(said[1].toLowerCase());
    const rest = sure.slice(start + said[1].length, start + 400);
    const before = sure.slice(0, from);
    const isRequest = hasTaskVerb(rest) || ASKS.test(rest);
    if (isRequest && (hasTaskVerb(before) || ASKS.test(before)))
      return { from: start, to: start + said[1].length };
  }
  // Two results, each from a text of its own that is there.
  const names = parts
    .filter(
      ({ kind, name }) => name && (kind === 'material' || kind === 'place'),
    )
    .map(({ name }) => name);
  const made = sentences.filter(({ text }) => MAKES.test(text));
  const textOf = ({ text }) =>
    names.filter((name) =>
      ` ${text.toLowerCase().replace(/[.,;:!?]/g, ' ')} `.includes(
        ` the ${name} `,
      ),
    );
  for (const [at, one] of made.entries()) {
    const own = textOf(one);
    const first = made
      .slice(0, at)
      .find((other) => own.length === 1 && textOf(other).length === 1);
    if (first && textOf(first)[0] !== own[0] && !SAME_THING.test(one.text))
      return { from: one.from, to: one.to };
  }
  // A new thing after the material, with no word of what came before it.
  const block = parts.find(
    ({ kind, isMarked }) => kind === 'material' && isMarked,
  );
  const place = parts.find(({ kind }) => kind === 'place');
  const end = (block ?? place)?.to;
  for (const { from, to, text } of sentences) {
    if (end === undefined || from < end || !NEW_THING.test(text)) continue;
    const said = text.replace(NEXT, '').replace(/,.*$/, '');
    if (SAME_THING.test(said)) continue;
    if (!made.some((one) => one.from < end)) continue;
    const seen = new Set(contentWords(prompt.slice(0, from)));
    const about = contentWords(text.replace(NEW_THING, '').replace(/,.*$/, ''));
    if (about.length > 2 && about.every((word) => !seen.has(word)))
      return { from, to };
  }
  return null;
}

// Only kinds of text that don't tell who reads them.
const FOR_READERS =
  /\b(?:write|draft|rewrite)\s+(?:me\s+|us\s+)?(?:(?!(?:to|of|for|about|from|on|with|in|or|as|that|how|why|what|reply|code|query|answer|title|headline|introduction|test)\b)[\w'\u2019-]+\s+){0,4}?(?:text|page|article|summary|announcement|presentation|one-pager|blog post)\b(?!\s+(?:title|message|query|code|field|box))/i;
const hasNoReader = ({ sentences, whole, parts, prompt }) =>
  sentences.some(({ text }) => FOR_READERS.test(text)) &&
  !hasReader(whole) &&
  !parts.some(({ kind, from, to }, at) => {
    if (kind !== 'mark') return false;
    const next = parts[at + 1];
    return (
      /\b(?:audience|readers?)\b/i.test(prompt.slice(from, to)) && Boolean(next)
    );
  });

const FORM_FOLLOWS =
  /\b(?:translate|correct|fix|rewrite|rephrase|reword|shorten|proofread|classify|categori[sz]e|pick|choose|calculate|count|convert|summari[sz]e|sort|rank|list|yes or no|one of (?:these|the\s+following|them)|(?:find|extract) the (?:\w+ )?(?:date|day|time|name|number|price|amount|total|address|author)|(?:write|draft|compose|create|design|make|prepare|plan|generate|put|build)\s+(?:me\s+|us\s+)?(?:a|an|the|our|my|one|two|three|four|five|\d+|acceptance|release|user|test)\b)/i;
const FIXED_ANSWER =
  /\b(?:and nothing else|nothing but|(?:answer|reply|respond) with (?:only )?the (?:name|number|word|date|team|group|title))\b/i;
const YES_OR_NO =
  /^\s*(?:is|are|was|were|does|do|did|can|could|should|has|have|will)\b[^?]*\?/im;
const KIND_OF_TEXT =
  /\b(?:write|draft|compose|create)\s+(?:an?\s+)?[\w-]+|\b(?:draft|reply|respond)\b/i;
const hasNoForm = ({ whole, sure, hasExample }) =>
  !hasExample &&
  !/\d/.test(whole) &&
  ![
    LENGTH,
    FORM,
    LANGUAGE,
    FIXED_ANSWER,
    /\b(?:format|as an? \w+ or an? \w+)\b/i,
  ].some((one) => one.test(whole)) &&
  ![FORM_FOLLOWS, YES_OR_NO, KIND_OF_TEXT].some((one) => one.test(sure));

const COMES_LATER =
  /\byou(?:'ll| will| are going to) (?:get|receive|see)\b|\bi(?:'ll|\u2019ll| will| am going to) (?:paste|send|share|give|upload|attach)\b|\bwill follow\b|\bnext messages?\b|\busers?(?:'s|\u2019s)? (?:next )?messages?\b/i;
const LINK_OR_FILE =
  /\bhttps?:\/\/\S+|\bwww\.\S+|\b[\w-]+\.(?:xlsx?|docx?|pptx?|pdf|csv|txt|md|json|png|jpe?g)\b/i;
function absentIn({ sure, own, prompt, parts, whole }) {
  if (COMES_LATER.test(whole) || LINK_OR_FILE.test(prompt)) return [];
  const isBlock = ({ kind, from, to }) =>
    kind === 'place' ||
    (kind === 'material' && count(prompt.slice(from, to)) > 0);
  const blocks = parts.filter(isBlock);
  // "Complaints: the bus was late", on one line.
  const isNamed = (noun) =>
    /^[a-z]+$/.test(noun) &&
    new RegExp(
      `^\\W*(?:the )?${noun}:[ \\t]*\\S+(?:[ \\t]+\\S+){2}`,
      'im',
    ).test(prompt);
  // Whether one of them can be the text that is meant, by its name or its side.
  const isGiven = (sign, noun, from) =>
    blocks.some(
      (part) =>
        part.name.includes(noun) ||
        (sign === 'above' && part.from < from) ||
        (/^(?:below|following)$/.test(sign) && part.to > from) ||
        /^(?:this|attached)$/.test(sign),
    );
  const writing = /\b(?:write|draft|create|make|compose)\b/i.exec(sure);
  const firstWriting = writing ? writing.index : Infinity;
  const stops = [...sure.matchAll(/[.!?\n]/g)].map(({ index }) => index);
  // Where the sentence before this place ends, or -1.
  const lastStop = (at) => {
    let low = 0;
    for (let high = stops.length; low < high;) {
      const middle = (low + high) >> 1;
      if (stops[middle] < at) low = middle + 1;
      else high = middle;
    }
    return stops[low - 1] ?? -1;
  };
  const found = [];
  for (const pattern of MENTIONS)
    for (const match of sure.matchAll(pattern)) {
      const from = match.index;
      const to = from + match[0].length;
      const sign = match[1].toLowerCase();
      if (found.some((one) => from < one.to && one.from < to)) continue;
      const isThere =
        sign === 'above'
          ? hasTextBefore(own, from)
          : sign !== 'attached' && hasTextAfter(own, to);
      const noun = match[0]
        .split(/\s+/)
        .filter((word) => word.toLowerCase() !== sign)
        .at(-1);
      // The text that is being written, in a sentence after the one that asks for it, or
      // "in this report I want to show ...".
      const isOwn =
        sign === 'this' &&
        (/^,?\s+(?:i|we)\s+(?:want|need|have to|would like|will|plan)\b/i.test(
          sure.slice(to, to + 80),
        ) ||
          firstWriting < lastStop(from));
      if (isGiven(sign, noun.toLowerCase(), from)) continue;
      if (isNamed(noun.toLowerCase())) continue;
      if (!isThere && !isOwn)
        found.push({ from, to, sign, noun: noun.toLowerCase() });
    }
  return found;
}
// Words after a colon, or a paragraph that asks for nothing.
function hasTextAfter(own, to) {
  const rest = own.slice(to);
  const line = rest.split('\n')[0];
  // "Is this email too direct? "Send me the numbers today.""
  const quote =
    /^[^.!?:]{0,80}[.!?:]\s*(?:["\u201c]([^"\u201d]+)["\u201d]|'(.+)'\s*$)/.exec(
      line,
    );
  if (quote && count(quote[1] ?? quote[2]) >= 1) return true;
  const colon = /^[^.!?]{0,60}:/.exec(line);
  if (colon && count(line.slice(colon[0].length)) >= 1) return true;
  if (colon && count(rest.slice(colon[0].length)) >= 2) return true;
  return rest
    .slice(line.length)
    .split(/\n+/)
    .some((one) => count(one) >= 1 && !hasOrder(one));
}
function hasTextBefore(own, from) {
  const line = own.lastIndexOf('\n', from) + 1;
  const isText = (one) => count(one) >= 3 && !hasOrder(one);
  return (
    own.slice(0, line).split(/\n+/).some(isText) ||
    // "The shop was closed today. Summarize the text above."
    own
      .slice(line, from)
      .split(/(?<=[.!?])\s+/)
      .slice(0, -1)
      .some((one) => isText(one) && !IS_ROLE.test(one))
  );
}
const hasOrder = (text) =>
  /^\s*(?:use|keep|write|give|answer|don't|do not|make|add|list|put|say|only|no|at most|start|end|please|return|then)\b/i.test(
    text,
  );

const FACTS =
  /\b(?:find|extract|look up|pull|identify|determine|fill in)\b|\banswers?\s+(?:\S+\s+){0,4}?questions?\b|\banswer \u00a4|\blist\b[^.]*\bfrom\b/i;
const LOOKS_AT =
  /(?:^|[,:;]\s*|\b(?:and|then|to|please)\s+)(?:\W*(?:please|then|now|first),?\s+)?(?:analy[sz]e|compare|check|review|assess|evaluate)\b(?![^.]*\b(?:spelling|grammar|typos?|typing)\b)/i;
const FACT_START =
  /^(?:you|they|it)\s+(?:will\s+)?(?:answer|find|extract|check|compare)\b/i;
const KNOWS_WHAT_TO_DO = new RegExp(
  [
    "\\b(?:if|when|whenever|unless|where|for)\\b[^.!?\\n]*(?:n't\\b|n\u2019t\\b|\\b(?:not|no|missing|empty|unknown|unclear|unsure|cannot|nothing|nobody|none|without|absent|blank|two things)\\b)",
    '\\b(?:otherwise|or else)\\b',
    '\\bleave (?:it|them|that|the \\w+) (?:empty|blank|out)\\b',
    '\\bn/a\\b|\\bnull\\b|\\bsay so\\b|\\bask me\\b',
    "\\b(?:don't|don\u2019t|do not|never) (?:guess|make (?:anything |things |something )?up|invent)\\b",
    '\\bonly use\\b|\\buse only\\b|\\bonly what\\b',
    '\\bno (?:\\w+ ){0,2}\\w+\\?|\\bempty list\\b|\\bstays? (?:empty|blank)\\b',
    "\\b(?:doesn't|doesn\u2019t|does not|don't|don\u2019t|do not) (?:mention|answer|say|contain|cover|have)\\b",
    '["\u201c](?:not |no |none|unknown|nobody|unclear|missing|open\\b)',
  ].join('|'),
  'i',
);
// 'facts', 'analysis' or null.
function asksForFacts({ sentences, whole, hasMaterial }) {
  if (!hasMaterial || KNOWS_WHAT_TO_DO.test(whole)) return null;
  const isOrder = ({ text }) =>
    startsWithVerb(text) ||
    FACT_START.test(text) ||
    /\bi need\b|^what\b/i.test(text);
  const orders = sentences.filter(isOrder);
  if (orders.some(({ text }) => FACTS.test(text))) return 'facts';
  return orders.some(({ text }) => LOOKS_AT.test(text)) ? 'analysis' : null;
}

const NOT_FORM = new RegExp(
  `\\b${NO}\\s+(?:any\\s+)?(?:bullet points?|bullets?|markdown|lists?|tables?)\\b`,
  'gi',
);
const NOT_MANNER =
  /\b(?:don't|don\u2019t|do not|not|never|mustn't|shouldn't|can't|can\u2019t|cannot)\s+(?:(?:be|make|it|this|them|sound|write|get|read|too|so|come|across|as|look|the|answer|text|tone)\s+){0,4}(?:formal|boring|long|short|like an? (?:robot|machine|ad|lawyer|ai)|robotic|dry|stiff|salesy|technical|wordy|generic|cheesy|complicated|difficult|academic|pushy|dull)\b/gi;
const SAYS_TONE =
  /\b(?:casual|informal|friendly|warm|conversational|chatty|neutral|relaxed|plain|everyday|professional|serious|playful)\b|\b(?:tone|style|voice)\b|(?<!\b(?:don't|don\u2019t|not|never) (?:\w+ )?)\b(?:write|talk|sound|explain it)\b[^.]{0,20}\b(?:as|like)\b/i;
const SAYS_FORM =
  /\b(?:paragraphs?|prose|plain text|running text|tables?|bullets?|(?<!waiting )lists?|numbered|json|csv|sentences?|headings?)\b/i;
// Not "ask if that suits them", which is no case.
const isInCase = (text) =>
  /(?<!\b(?:ask|see|check|know|say) )\bif\b|\b(?:when|unless)\b/i.test(text);
function onlyNotIn({ sentences, whole, sure, hasExample }) {
  if (hasExample) return [];
  const found = [];
  for (const { from, text } of sentences) {
    if (isInCase(text)) continue;
    for (const pattern of [NOT_FORM, NOT_MANNER])
      for (const { index, 0: words } of text.matchAll(pattern))
        found.push({
          from: from + index,
          to: from + index + words.length,
          isForm: pattern === NOT_FORM,
        });
  }
  if (found.length === 0) return [];
  const without = (text) =>
    found.reduce(
      (rest, { from, to }) =>
        rest.slice(0, from) + ' '.repeat(to - from) + rest.slice(to),
      text,
    );
  const rest = without(whole);
  // "No markdown" with a pattern, or where the form is the one of the text.
  const hasOwnForm =
    /\b[YMDHS]{2,4}(?:[-/:.][YMDHS]{2,4})+\b/.test(whole) ||
    /\b(?:translate|proofread|classify|categori[sz]e)\b/i.test(sure);
  const isSaid =
    LENGTH.test(rest) || SAYS_FORM.test(without(sure)) || SAYS_TONE.test(rest);
  if (isSaid) return [];
  // "No bullets, no markdown" needs one answer, so it is one finding.
  return [true, false]
    .map((isForm) =>
      found
        .filter((one) => one.isForm === isForm && !(isForm && hasOwnForm))
        .sort((a, b) => a.from - b.from),
    )
    .filter((same) => same.length > 0)
    .map(([first, other]) => ({ ...first, ...(other && { other }) }))
    .sort((a, b) => a.from - b.from);
}

const isBetween = (prompt, from, to) => prompt.slice(from, to).trim() === '';
// Parts of one kind that follow each other, with the places between them, trimmed.
function blocksOf({ parts, prompt }, isOne) {
  const blocks = [];
  let open = null;
  for (const part of parts) {
    const isPlace = part.kind === 'place' && open;
    if (isOne(part) || isPlace) {
      if (open) open.to = part.to;
      else open = { from: part.from, to: part.to, material: part.name };
    } else if (open && !isBetween(prompt, part.from, part.to)) {
      blocks.push(open);
      open = null;
    }
  }
  if (open) blocks.push(open);
  return blocks
    .map(({ from, to, material }) => {
      const text = prompt.slice(from, to);
      const start = from + text.length - text.trimStart().length;
      return { from: start, to: start + text.trim().length, material };
    })
    .filter(({ from, to }) => to > from);
}

// Under "Examples" every line can be one, with its input in front of an arrow. Then only a
// rule that all of them break is sure.
function answersIn(prompt, { from, to }) {
  const text = prompt.slice(from, to);
  const mark = prompt.slice(0, from).trimEnd().split('\n').at(-1);
  const isSeveral =
    /\bexamples\b/i.test(mark) || /\s(?:->|=>|\u2192)\s/.test(text);
  if (!isSeveral) return [text];
  return text
    .split(/\n+/)
    .map((line) =>
      line
        .replace(/^\s*(?:[-*\u2022]|\d{1,2}[.)])\s+/, '')
        .replace(/^.*\s(?:->|=>|\u2192)\s+/, '')
        .trim(),
    )
    .filter(Boolean);
}
const examplesIn = (view) => {
  const rules = brokenBy(view.sentences, view.own);
  if (rules.length === 0) return [];
  return blocksOf(view, ({ kind }) => kind === 'example').filter((block) =>
    rules.some(
      (breaks) =>
        breaks(view.prompt.slice(block.from, block.to)) &&
        answersIn(view.prompt, block).every(breaks),
    ),
  );
};
const unmarkedIn = (view) =>
  blocksOf(
    view,
    ({ kind, isMarked, name }) =>
      kind === 'material' && !isMarked && name !== 'example',
  ).filter(({ from, to }) => to - from > LONG_MATERIAL);

const FORMS = ['email', 'card', 'iban', 'key', 'privatekey', 'password'];
const PUBLIC_ADDRESS =
  /^(?:info|support|sales|help|contact|press|no-?reply|service|service-?desk|help-?desk)\b|@(?:[\w.-]+\.)?example(?:\.(?:com|org|net))?$/i;
// "password: string," and "password: process.env.DB" are code.
// A place for one: ${PASSWORD}, {{password}}, [your, <password>, %PASSWORD%, $password.
const IS_PLACE =
  /^(?:\$?\{.*\}|<.*>|\[.*\]|[[{<]+[\p{L}_-]*|%\w+%|\$[\p{L}_]+)$/u;
const isSecret = (value) => {
  const words = value.replace(/[,;)]+$/, '');
  return (
    words.length >= 6 &&
    /[^\p{L}]/u.test(words) &&
    !IS_PLACE.test(words) &&
    !/^(?:process|env|os|config|import)\.|\s/.test(words)
  );
};
const privateIn = (prompt) =>
  findForms(prompt, FORMS).filter(({ kind, from, to, isSure }) => {
    const words = prompt.slice(from, to);
    // "$ummer2026!" looks like code, and is a password too.
    const isOddPassword = kind === 'password' && /^[$[].*\d/.test(words);
    if (!isSure && !isOddPassword) return false;
    // A long order number can have the right check digit.
    if (kind === 'card')
      return !/\b(?:order|invoice|ticket|case|tracking)(?: (?:number|no\.?|id))?:? $/i.test(
        prompt.slice(Math.max(0, from - 20), from),
      );
    if (kind === 'email') return !PUBLIC_ADDRESS.test(words);
    return kind !== 'password' || isSecret(words);
  });

// A text with the name of each private thing in its place, also of what is only almost one,
// and of what the prompt itself has.
// Each is looked for on one line, because that is how it is copied: a line break in a number
// doesn't hide it. Only once, or the name of one could be read as another.
export function hidePrivate(text, prompt) {
  const line = onOneLine(text);
  const own = [prompt, onOneLine(prompt)].flatMap((whole) =>
    findForms(whole, FORMS)
      .map(({ kind, from, to }) => ({
        kind,
        // A sign at its end can be the end of the sentence.
        words: whole.slice(from, to).replace(/[.,;:!?)\]]+$/, ''),
      }))
      .filter(
        ({ kind, words }) =>
          words.length >= 4 &&
          // "The password is required."
          (kind !== 'password' || /[^\p{L}]/u.test(words)),
      ),
  );
  const places = [
    ...own.flatMap(({ kind, words }) => placesIn(line, words, kind)),
    ...findForms(line, FORMS),
  ].sort((a, b) => a.from - b.from || b.to - a.to);
  let hidden = '';
  let at = 0;
  for (const { kind, from, to } of places) {
    if (from >= at) hidden += `${line.slice(at, from)}(${PRIVATE_NAMES[kind]})`;
    at = Math.max(at, to);
  }
  return hidden + line.slice(at);
}
// In any letter case.
function placesIn(line, words, kind) {
  const found = [];
  const whole = line.toLowerCase();
  const wanted = onOneLine(words).toLowerCase();
  // Some letters get longer in lower case. Then the places would be wrong.
  const [where, what] =
    whole.length === line.length ? [whole, wanted] : [line, onOneLine(words)];
  for (
    let at = where.indexOf(what);
    at !== -1;
    at = where.indexOf(what, at + 1)
  )
    found.push({ kind, from: at, to: at + what.length });
  return found;
}

// What each private thing is called, also where its words may not be shown.
export const PRIVATE_NAMES = {
  email: 'an email address',
  card: 'a card number',
  iban: 'an IBAN',
  key: 'a key',
  privatekey: 'a private key',
  password: 'a password',
};
const TO_ALL =
  "It goes to whoever runs the AI. Take it out if the AI doesn't need it. Safe to paste can help.";
const TO_USE =
  'Whoever gets this prompt can use it. Take it out. If you sent or shared it before, replace it too.';

const quoted = (words) => {
  const line = words.replace(/\s+/g, ' ').trim();
  return `"${line.length > 60 ? `${line.slice(0, 57).trimEnd()}...` : line}"`;
};
const IS_FILE =
  /^(?:files?|pdfs?|spreadsheets?|sheets?|images?|screenshots?|pictures?|attachments?)$/;
const isMany = (name) => /(?:[^s]s|data)$/.test(name);

// id: how a reason knows it. isOnce: also for a one-time question. isLong: left out of a
// short request. ask: the callout.
const KINDS = [
  {
    id: 'task',
    name: 'No clear task',
    isOnce: true,
    find: (view) => (hasTask(view) ? [] : [{}]),
    why: 'The AI has to guess what you want.',
    add: 'Your task: [say what the AI has to do].',
    ask: "There is no clear task. Say what the AI has to do, or why that's fine.",
  },
  {
    id: 'several',
    name: 'More than one task',
    isOnce: true,
    find: (view) => [otherTask(view)].filter(Boolean),
    why: "Two results in one answer are harder to check. If they don't need each other, use two prompts.",
    ask: ({ words }) =>
      `${quoted(words)} starts another task. Use two prompts, or say why that's fine.`,
  },
  {
    id: 'vague',
    name: 'A word that can mean anything',
    isOnce: true,
    isLong: true,
    find: vagueIn,
    why: 'You and the AI can read it in two ways. Say how you would measure it, or show an example.',
    add: ({ words, isSize }) => {
      const word = words[0].toUpperCase() + words.slice(1).toLowerCase();
      return isSize
        ? `${word} means [say how long, such as "at most 80 words"].`
        : `${word} means [say what you would see in the text].`;
    },
    ask: ({ words }) =>
      `${quoted(words)} can mean anything. Say what you mean by it, or say why that's fine.`,
  },
  {
    id: 'reader',
    name: 'No word about who will read it',
    isOnce: true,
    isLong: true,
    find: (view) => (hasNoReader(view) ? [{}] : []),
    why: 'The same text can be right for a new customer and wrong for your director.',
    add: 'Write for [say who will read it].',
    ask: "Nothing says who will read it. Add that, or say why that's fine.",
  },
  {
    id: 'form',
    name: 'No form for the answer',
    isOnce: true,
    isLong: true,
    find: (view) => (hasNoForm(view) ? [{}] : []),
    why: (_, use) =>
      use === 'again'
        ? 'You can get another form each time.'
        : 'You can get another form than you need.',
    add: 'Give the answer as [say which form, such as a table or 5 bullets].',
    ask: "Nothing says what the answer should look like. Add that, or say why that's fine.",
  },
  {
    id: 'absent',
    name: "Material that isn't there",
    isOnce: true,
    find: absentIn,
    why: 'The AI can make up what it says, and not tell you.',
    add: ({ sign, noun }, use) => {
      // A file goes along with the prompt, and not in it.
      if (sign === 'attached' && IS_FILE.test(noun)) return '';
      const tag = noun.replace(/[^a-z]/g, '') || 'text';
      const place = use === 'again' ? `{{${tag}}}` : `[paste the ${noun} here]`;
      return `<${tag}>\n${place}\n</${tag}>`;
    },
    ask: ({ words, sign, noun }) => {
      if (sign === 'attached')
        return "A file can't be seen here. Will you attach it?";
      if (sign === 'above')
        return 'Nothing stands above this. Is it earlier in the same chat?';
      return `${quoted(words)} is mentioned, and nothing comes after it. Add the ${noun}, or say why that's fine.`;
    },
  },
  {
    id: 'unsure',
    name: "What to do when it doesn't know",
    find: (view) => {
      const task = asksForFacts(view);
      return task ? [{ task, material: materialName(view) }] : [];
    },
    why: "Without it, an AI more often makes something up. It helps, and doesn't stop it.",
    add: ({ task, material }) => {
      if (task === 'facts')
        return `If the ${material} ${isMany(material) ? "don't" : "doesn't"} have the answer, write "Not in the ${material}".`;
      return `Use only what the ${material} ${isMany(material) ? 'say' : 'says'}. If something important for the reader is missing in ${isMany(material) ? 'them' : 'it'}, say what in one line at the end.`;
    },
    ask: "Nothing says what the AI should do when it doesn't know. Add that, or say why that's fine.",
  },
  {
    id: 'clash',
    name: "Two instructions that don't go together",
    find: ({ sentences }) => clashesIn(sentences),
    why: "The AI can't follow both, and you don't know which one it will follow.",
    ask: ({ words, other }) =>
      `${quoted(words)} and ${quoted(other.words)} don't go together. Choose one, or say why that's fine.`,
  },
  {
    id: 'onlyNot',
    name: 'Only what not to do',
    find: onlyNotIn,
    why: "It says what you don't want. Say what you want in its place.",
    add: ({ isForm, words }) => {
      if (isForm)
        return 'Write it as [say which form, such as full paragraphs].';
      if (/\blong$/i.test(words)) return 'Use at most [say how many] words.';
      return 'Write like [say who, such as a colleague who explains it at lunch].';
    },
    ask: ({ words }) =>
      `${quoted(words)} only says what you don't want. Say what you want in its place, or say why that's fine.`,
  },
  {
    id: 'example',
    name: 'An example that breaks a rule',
    find: examplesIn,
    why: 'An AI copies the form of an example. When your example and your rule differ, you can get either one.',
    ask: ({ words }) =>
      `The example ${quoted(words)} breaks one of your rules. Change one of the two, or say why that's fine.`,
  },
  {
    id: 'unmarked',
    name: "Material that isn't marked",
    find: unmarkedIn,
    why: 'An instruction in the material can be taken for yours. Marks help, and they are not a lock.',
    ask: "Nothing shows where the material starts and ends. Put marks around it, or say why that's fine.",
  },
  {
    id: 'private',
    name: 'Maybe private',
    isOnce: true,
    find: ({ prompt }) => privateIn(prompt),
    why: ({ kind }) =>
      kind === 'key' || kind === 'password' ? TO_USE : TO_ALL,
    ask: ({ kind }) =>
      `There is ${PRIVATE_NAMES[kind]} in the prompt. Take it out, or say why that's fine.`,
  },
];
// [{ id, name }], in the order of R9.
export const FINDINGS = KINDS.map(({ id, name }) => ({ id, name }));
const PRIVATE = KINDS.findIndex(({ id }) => id === 'private');

// [{ nr, id, name, from, to, words, why, add, ask }], in the order of R9 and then of the
// text. What is missing has no place.
export function findingsIn({ prompt, use }) {
  if (prompt.trim() === '') return [];
  const view = viewOf(prompt);
  const isInEnglish = isEnglish(prompt);
  const isQuick = use !== 'again' && isShort(view);
  const valueOf = (value, found) =>
    typeof value === 'function' ? value(found, use) : (value ?? '');
  const isFor = (kind, at) =>
    at === PRIVATE ||
    (isInEnglish &&
      (use === 'again' || kind.isOnce) &&
      !(isQuick && kind.isLong));
  const wordsAt = ({ from, to }) => prompt.slice(from, to);
  // Without a task, its reader and its form say nothing yet.
  const isWithoutTask = isInEnglish && !hasTask(view);
  return KINDS.flatMap((kind, at) => {
    if (!isFor(kind, at) || (isWithoutTask && kind.isLong)) return [];
    return kind.find(view).map((place) => {
      const found = {
        ...place,
        nr: at + 1,
        id: kind.id,
        name: kind.name,
        from: place.from ?? null,
        to: place.to ?? null,
        words: place.from === undefined ? '' : wordsAt(place),
      };
      if (place.other)
        found.other = { ...place.other, words: wordsAt(place.other) };
      return {
        ...found,
        why: valueOf(kind.why, found),
        add: valueOf(kind.add, found),
        ask: valueOf(kind.ask, found),
      };
    });
  });
}
