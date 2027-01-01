// The rules from specs/answer-checker.md. split.js cuts an answer in claims, and sums.js
// looks at the numbers in one. src/lib/sheet/ holds, saves, exports and imports the answers.
import { NOTHING, onOneLine } from '../../lib/foundText.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import {
  allClaims,
  firstWords,
  hasQuote,
  isQuotedIn,
  sentencesIn,
  whyOf,
} from './split.js';
import { wrongSum, wrongTotals } from './sums.js';

export const STATUS = {
  empty: 'Paste an answer',
  find: 'Find the claims',
  words: 'Write every claim',
  matters: "Say what happens if it's wrong",
  check: 'Check what matters',
  look: 'Look at what was found',
  out: "Take out what is wrong or can't be found",
  ready: 'Looked through',
};
export const MOST_CHARACTERS = 20000;

const shape = {
  key: 'answers',
  item: 'answer',
  items: 'answers',
  untitled: 'Untitled answer',
  ready: STATUS.ready,
  column: 'answer',
  example: 'History of our product',
  fields: {
    text: { name: 'text', limit: MOST_CHARACTERS, isCode: true, marks: 4 },
  },
  tables: {
    claims: {
      item: 'claim',
      items: 'claims',
      limit: 200,
      parts: {
        claim: { name: 'claim', limit: 1000 },
        matters: {
          name: "if it's wrong",
          choices: {
            little: 'Little happens',
            work: 'Somebody has to do work again',
            harm: 'It can harm somebody, or cost money or trust',
          },
          start: '',
        },
        how: {
          name: 'how you checked it',
          choices: {
            source: 'I opened the source it names',
            other: 'I looked it up somewhere else',
            count: 'I counted it again',
            person: 'I asked somebody who knows',
            tried: 'I tried it myself',
            link: 'I only saw that the link works',
            ai: 'I asked an AI',
          },
          start: '',
        },
        where: { name: 'where you found it', limit: 300 },
        quote: {
          name: 'word for word',
          column: 'compared word for word',
          choices: { yes: 'Yes' },
          also: { No: '', 'Not yet': '' },
          start: '',
        },
        result: {
          name: 'result',
          choices: {
            right: 'Right',
            wrong: 'Wrong',
            unknown: "Can't be found",
          },
          start: '',
        },
        done: {
          name: 'what you did with it',
          choices: {
            out: 'Took it out',
            corrected: 'Corrected it',
            left: 'Left it in',
          },
          start: '',
        },
        keep: { name: "why it's fine", limit: 200 },
      },
    },
  },
};
const { parts: PARTS } = shape.tables.claims;
const wordsOf = (part, value) => PARTS[part].choices[value] ?? '';

const isSerious = ({ matters }) => ['work', 'harm'].includes(matters);

// R11
const AN_AI =
  /^(?:ai|a\.i|chatbot|bot|chatgpt|copilot|gemini|assistant|chat|tool|model|gpt)$/;
const BESIDE_IT = /^(?:an?|the|my|our|another|asked|and|or)$/;
// "ChatGPT", "asked an AI" or "AI, chatbot", and nothing more.
function isOnlyAi(where) {
  const words = onOneLine(where)
    .toLowerCase()
    .split(/[\s,;/&+]+/)
    .map((word) => word.replace(/[.!]+$/, ''));
  const rest = words.filter((word) => word !== '' && !BESIDE_IT.test(word));
  return (
    rest.length > 0 &&
    rest.every((word) => AN_AI.test(word)) &&
    // "The model" or "the chat" can be anything.
    rest.some(
      (word) =>
        /^(?:ai|a\.i|chatbot|chatgpt|copilot|gemini)$/.test(word) ||
        rest.join(' ').includes('chat bot') ||
        rest.join(' ').includes('chat gpt'),
    )
  );
}
const isByAi = ({ how, where }) => how === 'ai' || isOnlyAi(where);
// R10. An AI, a link that opens or an empty check is no check.
const REAL_CHECKS = ['source', 'other', 'count', 'person', 'tried'];
export const isChecked = (claim) =>
  ['right', 'wrong'].includes(claim.result) &&
  REAL_CHECKS.includes(claim.how) &&
  !isByAi(claim);
// A quote with somebody who says it, in the same sentence.
const isQuoted = (claim) =>
  hasQuote(claim) && sentencesIn(claim).some(({ text }) => isQuotedIn(text));

// name: in the list. part: the field that answers it. ask: in the bottom bar.
export const FINDINGS = {
  1: {
    name: "The source wasn't opened",
    part: 'how',
    words: (number) =>
      `Claim ${number} names a source, and you haven't said that you opened it. A source can exist and say something else, or not exist.`,
    ask: (number) => `Claim ${number} names a source. Did you open it?`,
  },
  2: {
    name: 'Checked by asking an AI',
    part: 'how',
    words: (number) =>
      `Claim ${number} was checked by asking an AI. It can repeat the same mistake. If the two answers differ, that is a reason to look it up. Did the AI give you a page, and did you read it? Then choose that.`,
    ask: (number) =>
      `Claim ${number} was checked by asking an AI again. That can repeat the same mistake.`,
  },
  3: {
    name: 'The link was only looked at',
    part: 'how',
    words: () =>
      'The link works. Did you read on the page what the claim says?',
    ask: (number) =>
      `The link in claim ${number} works. Did you read on the page what the claim says?`,
  },
  4: {
    name: "A quote that isn't compared",
    part: 'quote',
    words: () =>
      "Compare the quote word for word. Small changes are easy to miss. A translated quote can't be compared like that: say so in the reason.",
    ask: (number) =>
      `Claim ${number} has a quote. Did you compare it word for word?`,
  },
  5: {
    name: 'Look at this sum',
    part: 'keep',
    ask: (number) => `Look at the numbers in claim ${number}. Do they add up?`,
  },
  6: {
    ask: (number, part) =>
      part === 'how'
        ? `Claim ${number} has a result. How did you check it?`
        : `Where did you find claim ${number}? Then somebody else can look there too.`,
  },
};
const NO_HOW = {
  name: "It doesn't say how",
  part: 'how',
  words: 'How did you check it?',
};
const NO_WHERE = {
  name: "It doesn't say where",
  part: 'where',
  words: 'Where did you find it? Then somebody else can look there too.',
};

// The list and the page ask for the same ones many times at each key.
const MOST_KNOWN = 2000;
function remember(work) {
  const known = new Map();
  return (text) => {
    if (!known.has(text)) {
      if (known.size >= MOST_KNOWN) known.delete(known.keys().next().value);
      known.set(text, work(text));
    }
    return known.get(text);
  };
}
export const whyItCameUp = remember(whyOf);
const sumIn = remember(wrongSum);
const quotedIn = remember(isQuoted);
// The claims of an answer that are the line Total of a list that doesn't add up.
const totalsIn = remember((answer) => {
  const wrong = wrongTotals(answer);
  if (wrong.length === 0) return new Map();
  const pieces = sentencesIn(answer);
  return new Map(
    wrong.flatMap((one) => {
      const own = pieces.find(
        ({ from, to }) => to > one.from && from <= one.from + 200 && to >= from,
      );
      return own ? [[plain(own.text), one]] : [];
    }),
  );
});

function findingsAt(claim, number, answer = '') {
  const { how, result, where } = claim;
  const found = [];
  const add = (nr, more = {}) =>
    found.push({
      nr,
      ...FINDINGS[nr],
      words: FINDINGS[nr].words?.(number),
      ...more,
    });
  const names = whyItCameUp(claim.claim);
  const isRight = result === 'right';
  if (isByAi(claim)) add(2);
  else if (how === 'link') add(3);
  else if (
    isRight &&
    ['count', ''].includes(how) &&
    (names.includes('source') || names.includes('link'))
  )
    add(1);
  if (isRight && claim.quote === '' && quotedIn(claim.claim)) add(4);
  // Who took it out or corrected it has looked at the numbers.
  const isSettled =
    result === 'wrong' && ['out', 'corrected'].includes(claim.done);
  const sum =
    !isSettled &&
    (sumIn(claim.claim) ?? totalsIn(answer).get(plain(claim.claim)));
  if (sum) add(5, { words: sum.words });
  if (['right', 'wrong'].includes(result) && isSerious(claim)) {
    if (how === '') add(6, NO_HOW);
    else if (!isFilled(where) && !['count', 'tried'].includes(how))
      add(6, NO_WHERE);
  }
  // A reason is no check, for what can harm somebody.
  return found.map((one) => ({
    ...one,
    row: claim.id,
    number,
    isKept: isFilled(claim.keep) && !(one.nr === 2 && claim.matters === 'harm'),
  }));
}
export const findingsOf = ({ claims, text }) =>
  claims.flatMap((claim, index) => findingsAt(claim, index + 1, text));
const openOf = (claim, number, { text }) =>
  findingsAt(claim, number, text).filter(({ isKept }) => !isKept);

// Whether it still has to be said what was done with a claim that is wrong, or that matters
// and can't be found.
export const needsDone = (claim) =>
  claim.result === 'wrong' || (claim.result === 'unknown' && isSerious(claim));
const isOpenDone = (claim) =>
  needsDone(claim) &&
  (claim.done === '' || (claim.done === 'left' && !isFilled(claim.keep)));

// R1 and R3
const claimGap = (status, when, ask, part) => ({
  status,
  table: 'claims',
  when,
  ask,
  part,
});
const rules = fromGaps(
  [
    {
      status: STATUS.empty,
      when: ({ text, claims }) => !isFilled(text) && claims.length === 0,
      ask: 'Paste what the AI wrote.',
      action: 'Go to "The answer"',
      goTo: { part: 'text' },
    },
    {
      status: STATUS.find,
      when: ({ claims }) => claims.length === 0,
      ask: 'Which sentences say something that can be wrong?',
      action: 'Find the claims',
      goTo: { press: 'find' },
    },
    claimGap(
      STATUS.words,
      ({ claim }) => !isFilled(claim),
      (_, number) => `Claim ${number} is empty. What does the answer say?`,
      'claim',
    ),
    claimGap(
      STATUS.matters,
      ({ matters }) => matters === '',
      (_, number) => `What happens if claim ${number} is wrong?`,
      'matters',
    ),
    claimGap(
      STATUS.check,
      (claim) => isSerious(claim) && claim.result === '',
      (_, number) =>
        `Claim ${number} matters, and has no result. Where can you look it up?`,
      'how',
    ),
    claimGap(
      STATUS.look,
      (claim, _, __, item) => openOf(claim, 1, item).length > 0,
      (claim, number, item) => {
        const [{ ask, part }] = openOf(claim, number, item);
        return ask(number, part);
      },
      (claim, number, item) => openOf(claim, number, item)[0].part,
    ),
    claimGap(
      STATUS.out,
      isOpenDone,
      ({ result }, number) =>
        result === 'wrong'
          ? `You found claim ${number} wrong. Take it out of your text, or correct it, and say so here.`
          : `You couldn't find claim ${number} anywhere. Take it out, or say in your text that it isn't confirmed.`,
      ({ done }) => (done === 'left' ? 'keep' : 'done'),
    ),
  ],
  { rowNames: { claims: 'claim' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4
export const counts = ({ claims }) => [
  countOf('claims', claims.length, 'claim'),
  countOf('checked', claims.filter(isChecked).length, 'checked', 'checked'),
  countOf(
    'open',
    claims.filter(
      (claim) =>
        isSerious(claim) && !isChecked(claim) && claim.result !== 'unknown',
    ).length,
    'that matters to check',
    'that matter to check',
  ),
];

// R8. What a claim says already: itself, its own sentences, and the sentences of the answer
// that were joined in it.
const plain = (text) => text.replace(/\s+/g, ' ').trim();
function saidIn(claim, sentences) {
  const said = [
    plain(claim),
    ...allClaims(claim).map(({ text }) => plain(text)),
  ];
  const joined = [];
  for (let rest = plain(claim); rest !== '';) {
    const next = sentences.find(
      (one) => rest === one || rest.startsWith(`${one} `),
    );
    if (!next) return said;
    joined.push(next);
    rest = rest.slice(next.length).trim();
  }
  return [...said, ...joined];
}
// { item, added: the ids of the new claims, more, moreFrom: what there was no room for }
export function addClaims(item, newId) {
  const sentences = [
    ...new Set(allClaims(item.text).map(({ text }) => plain(text))),
  ];
  // The longest first, so that the start of another one isn't taken for it.
  const byLength = [...sentences].sort((a, b) => b.length - a.length);
  const have = new Set(
    item.claims.flatMap(({ claim }) => saidIn(claim, byLength)),
  );
  const missing = sentences.filter((text) => !have.has(text));
  const room = Math.max(0, shape.tables.claims.limit - item.claims.length);
  const rows = missing
    .slice(0, room)
    .map((claim) => newRow(shape, 'claims', newId(), { claim }));
  const left = missing.slice(room);
  return {
    item:
      rows.length > 0 ? { ...item, claims: [...item.claims, ...rows] } : item,
    added: rows.map(({ id }) => id),
    more: left.length,
    moreFrom: left.length > 0 ? firstWords(left[0]) : '',
  };
}
export const findClaims = (item, newId) => addClaims(item, newId).item;

// R9. { item, says: a line about what has to be done again, problem: why it can't be }
export const AGAIN = "Check this again. Part of it wasn't checked.";
export const TOO_LONG = "Together they're too long for one claim.";
export const WHERE_TOO_LONG =
  'Together, what is under "Where you found it" is too long for one claim. Make one of them shorter.';
const ORDER = ['', 'little', 'work', 'harm'];
const both = (one, other, between) =>
  one.trim() === other.trim()
    ? one
    : [one, other].filter(isFilled).join(between);
export function joinWithNext(item, claimId) {
  const at = item.claims.findIndex(({ id }) => id === claimId);
  const [first, next] = item.claims.slice(at, at + 2);
  if (at === -1 || !next) return { item, says: '' };
  const claim = [first.claim, next.claim].filter(isFilled).join(' ');
  const where = both(first.where, next.where, '; ');
  if (claim.length > PARTS.claim.limit)
    return { item, says: '', problem: TOO_LONG };
  if (where.length > PARTS.where.limit)
    return { item, says: '', problem: WHERE_TOO_LONG };
  const isSame = first.result === next.result && first.how === next.how;
  const joined = {
    ...first,
    claim,
    where,
    matters:
      ORDER[
        Math.max(ORDER.indexOf(first.matters), ORDER.indexOf(next.matters))
      ],
    how: first.how === next.how ? first.how : '',
    result: isSame ? first.result : '',
    done: isSame && first.done === next.done ? first.done : '',
    // Each part with a quote has to be compared.
    quote: [first, next].every(
      (one) => one.quote === 'yes' || !hasQuote(one.claim),
    )
      ? first.quote || next.quote
      : '',
    keep: '',
  };
  return {
    item: {
      ...item,
      claims: item.claims.flatMap((one) => {
        if (one === next) return [];
        return [one === first ? joined : one];
      }),
    },
    says: isSame ? '' : AGAIN,
  };
}
// R9. What was said about the old words is emptied, so a claim that nobody looked at again
// never counts as checked, also after a refresh or in an export.
const saidAbout = ({ result, quote, done, keep }) => ({
  result,
  quote,
  done,
  keep,
});
const NOTHING_SAID = { result: '', quote: '', done: '', keep: '' };
const saysNothing = (claim) =>
  Object.values(saidAbout(claim)).every((one) => one === '');
// What was said about a claim before its words changed: { words, now, said }. now: the words
// it has since. Without it, nothing was said, or something else has changed it since, such as
// another tab.
export const saidBefore = (claim, was) =>
  was && was.now === claim.claim && saysNothing(claim) ? was : undefined;
// The claim with other words, and what to remember. The same words bring back what was said.
export function withWords(claim, words, was) {
  if (words === claim.claim) return { claim, was: saidBefore(claim, was) };
  const old =
    saidBefore(claim, was) ??
    (saysNothing(claim)
      ? undefined
      : { words: claim.claim, said: saidAbout(claim) });
  if (old?.words === words)
    return { claim: { ...claim, claim: words, ...old.said }, was: undefined };
  return {
    claim: { ...claim, claim: words, ...NOTHING_SAID },
    was: old && { ...old, now: words },
  };
}
export const changeClaim = (item, claimId, words, was) => ({
  ...item,
  claims: item.claims.map((row) =>
    row.id === claimId ? withWords(row, words, was).claim : row,
  ),
});

// R13
const RESULTS = {
  right: 'You found this right',
  wrong: 'You found this wrong',
  unknown: "Can't be found",
};
const line = (name, value) => isFilled(value) && `${name}: ${onOneLine(value)}`;
export function copyChecked(item) {
  const { claims, title } = item;
  if (claims.length === 0) return '';
  const blocks = claims.map((claim, index) => {
    const { how, where, result, quote, done, keep } = claim;
    return [
      `• ${onOneLine(claim.claim) || 'Empty claim'}`,
      RESULTS[result] ?? 'Not checked',
      line("If it's wrong", wordsOf('matters', claim.matters)),
      line('How', wordsOf('how', how)),
      line('Where', where),
      quote === 'yes' && 'Compared word for word',
      ...findingsAt(claim, index + 1, item.text).map(({ words }) =>
        line('Found', words),
      ),
      line('What you did with it', wordsOf('done', done)),
      line("Why it's fine", keep),
    ]
      .filter(Boolean)
      .join('\n');
  });
  return `${[
    `What was checked in "${onOneLine(title)}"`,
    ...blocks,
    'These are written rules, not AI.',
  ].join('\n\n')}\n`;
}
// What R13 says above the button, as foundText.js has it for the other tools.
export const checkedCopy = (item) =>
  item.claims.length === 0
    ? NOTHING
    : {
        text: copyChecked(item),
        line: 'The copy has every claim, with its result and where you found it.',
      };

const DONE = [
  ['out', 'was taken out', 'were taken out'],
  ['corrected', 'was corrected', 'were corrected'],
  ['left', 'is still in the text', 'are still in the text'],
];
// ", which was corrected", or ": 1 was corrected and 1 is still in the text".
function whatWasDone(claims) {
  const kinds = DONE.map(([done, one, many]) => ({
    count: claims.filter((claim) => claim.done === done).length,
    one,
    many,
  })).filter(({ count }) => count > 0);
  if (kinds.length === 0) return '';
  const say = ({ count, one, many }) => (count === 1 ? one : many);
  const open = claims.filter(({ done }) => done === '').length;
  if (kinds.length === 1 && kinds[0].count === claims.length)
    return `, which ${say(kinds[0])}`;
  const all = kinds.map((kind) => `${kind.count} ${say(kind)}`);
  if (open > 0) all.push(`for ${open} we haven't said what we did`);
  const last = all.pop();
  return ` (${all.length > 0 ? `${all.join(', ')} and ${last}` : last})`;
}
const noCheckWords = (count, byAi) => {
  const were = count === 1 ? 'was' : 'were';
  if (byAi === count) return `${were} only put to an AI`;
  return byAi === 0
    ? 'only had a link that opens'
    : `${were} only put to an AI or had a link that opens`;
};
export function copyNote({ claims }) {
  if (claims.length === 0) return '';
  const checked = claims.filter(isChecked);
  const right = checked.filter(({ result }) => result === 'right');
  const wrong = checked.filter(({ result }) => result === 'wrong');
  // Who only asked an AI didn't search.
  const isNoCheck = (claim) => isByAi(claim) || claim.how === 'link';
  const unknown = claims.filter(
    (claim) => claim.result === 'unknown' && !isNoCheck(claim),
  );
  const rest = claims.filter(
    (claim) => !checked.includes(claim) && !unknown.includes(claim),
  );
  const byAi = rest.filter(isByAi).length;
  const noCheck = rest.filter(isNoCheck).length;
  const open = rest.length - noCheck;
  const readByAgent = checked.filter(({ where }) =>
    /^\s*agent:/i.test(where),
  ).length;
  const found = [
    right.length > 0 && `${right.length} right`,
    wrong.length > 0 &&
      `${wrong.length} wrong${whatWasDone(wrong) || " (we haven't said what we did)"}`,
  ].filter(Boolean);
  const all = claims.length;
  return [
    `An AI wrote parts of this. We listed ${all} ${all === 1 ? 'statement' : 'statements'} from it.`,
    checked.length > 0
      ? `We checked ${checked.length}: we found ${found.join(', and ')}.`
      : 'We checked none.',
    readByAgent > 0 && `For ${readByAgent} of these, an AI opened the page.`,
    unknown.length > 0 &&
      `${unknown.length} couldn't be found${whatWasDone(unknown)}.`,
    noCheck > 0 &&
      `${noCheck} ${noCheckWords(noCheck, byAi)}, which is no check.`,
    open > 0 && `${open} ${open === 1 ? "wasn't" : "weren't"} checked.`,
    "Other sentences weren't looked at.",
  ]
    .filter(Boolean)
    .join(' ');
}

export const sheet = {
  ...shape,
  status: rules.status,
  nothing: {
    words: 'No answer yet.',
    when: ({ text, claims }) => !isFilled(text) && claims.length === 0,
  },
  // Not in Markdown. The reader works it out again.
  csv: {
    worked: {
      rows: {
        claims: {
          found: (item, claim) =>
            openOf(claim, 1, item)
              .map(({ name }) => name)
              .join('; '),
        },
      },
    },
  },
};
