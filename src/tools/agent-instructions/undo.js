// Which steps do something that often can't be undone, and what stops them. Rule R8 in
// specs/agent-instructions.md. It knows a list of words, so it asks and doesn't claim.
import { asSeen, seen } from './unseen.js';
import { isFilled } from '../../lib/sheet/work.js';

// What comes after a word that is no such action there.
const not = (words) => new RegExp(`^\\s+(?:${words})\\b`, 'i');
const IN_A_TABLE =
  '(?:\\w+\\s+){0,4}?(?:tables|rows?|columns?|cells?|lists?|sheets?|spreadsheets?|lines?|duplicates?|notes|results|numbers|texts?|paragraphs?|sections?|answers|blanks?|decimals?|spaces?|words?)';
const OF_A_THING =
  'address(?:es)?|templates?|programs?|subjects?|is|are|was|were|of|in|history|texts?|lists?|numbers?|threads?';
const TO_ME =
  /^\s+(?:me|us|nothing)\b|^[^.;,]*\b(?:to|with) me\b(?![^.;]*\band\b)/i;
const LIVE = /\b(?:live|production|prod|database)\b/i;

const NOT_SENT = (rest) => not(OF_A_THING).test(rest) || TO_ME.test(rest);

// word: in the form of R8. says: "Step 4 sends", and some: what it is done to, when nobody
// says it. find: how it is written, when that isn't the word. isNot: see above. needs: what
// has to come after it. stop: the kind of suggestion.
const ACTIONS = [
  { word: 'delete', stop: 'gone' },
  {
    word: 'remove for good',
    find: 'remove',
    says: 'removes',
    some: 'something for good',
    needs: (rest, before) =>
      /\b(?:for good|permanently|forever|for ever)\b/i.test(before + rest) ||
      /^\s+(?:[\w'\u2019-]+\s+){0,3}(?:accounts?|users?|members?|access|permissions?|backups?)\b/i.test(
        rest,
      ),
    stop: 'gone',
  },
  { word: 'get rid of', says: 'gets rid of', stop: 'gone' },
  { word: 'erase', stop: 'gone' },
  { word: 'overwrite', stop: 'change' },
  {
    word: 'replace',
    stop: 'change',
    isNot:
      /^[^.;]*\b(?:in|of) (?:the|your|my|this) (?:\w+ )?(?:draft|text|copy|summary|table|column|answer)\b|^\s+(?:commas?|points?|dots?|spaces?|dashes|quotes)\b/i,
  },
  {
    word: 'clear',
    stop: 'gone',
    isNot: not(
      '(?:(?:the|all|any) )?(?:filters?|formats?|formatting|selection)|(?:and|or|but|words?|language|texts?|summar(?:y|ies)|sentences?|titles?|answers?|headings?|tone|wording|style|structure|examples?|to|for|enough)',
    ),
  },
  {
    word: 'empty',
    says: 'empties',
    stop: 'gone',
    isNot: not('(?:rows?|cells?|columns?|lines?|fields?|values?|and|or)'),
  },
  { word: 'wipe', stop: 'gone' },
  { word: 'purge', stop: 'gone' },
  { word: 'truncate', stop: 'gone' },
  {
    word: 'drop',
    says: 'drops',
    stop: 'gone',
    isNot: (rest) => not(IN_A_TABLE).test(rest) && !LIVE.test(rest),
  },
  { word: 'send', stop: 'send', isNot: TO_ME },
  { word: 'resend', stop: 'send', isNot: TO_ME },
  { word: 'email', some: 'somebody', stop: 'send', isNot: NOT_SENT },
  { word: 'mail', some: 'somebody', stop: 'send', isNot: NOT_SENT },
  {
    word: 'reply',
    says: 'replies',
    some: 'to somebody',
    stop: 'send',
    isNot:
      /^\s+to me\b|^\s+(?:in \w+|(?:with )?(?:an? |the |one )?(?:table|list|json|markdown|summary|yes|no|line)\b[^.;]*?)[\s.!]*$/i,
  },
  {
    word: 'forward',
    stop: 'send',
    isNot: (rest) => TO_ME.test(rest) || not('slash(?:es)?').test(rest),
  },
  { word: 'message', some: 'somebody', stop: 'send', isNot: NOT_SENT },
  {
    word: 'notify',
    says: 'notifies',
    some: 'somebody',
    stop: 'send',
    isNot: TO_ME,
  },
  {
    word: 'call',
    some: 'somebody',
    stop: 'call',
    isNot: not(
      'it|this|them|(?:the |an? )?(?:\\w+ )?(?:api|tool|function|script|endpoint|file|column|tab|sheet|result|total|answer)|me',
    ),
  },
  {
    word: 'post',
    stop: 'public',
    isNot: /^[^.;]*\b(?:in (?:the|this) chat|here)\b(?! (?:and|on)\b)/i,
  },
  { word: 'tweet', stop: 'public' },
  { word: 'publish', says: 'publishes', stop: 'public' },
  { word: 'submit', stop: 'public', isNot: not('nothing') },
  { word: 'upload', stop: 'public' },
  {
    word: 'push',
    says: 'pushes',
    stop: 'public',
    isNot: not('notifications?'),
  },
  { word: 'pay', stop: 'money' },
  {
    word: 'make a payment',
    find: 'make',
    form: 'make(?=\\s+(?:\\w+\\s+){0,2}(?:payments?|donations?|purchases?)\\b)',
    says: 'makes',
    some: 'a payment',
    stop: 'money',
  },
  { word: 'buy', stop: 'money' },
  {
    word: 'order',
    stop: 'money',
    isNot:
      /^\s+(?:by|alphabetically|from|of)\b|^[^.;,]*\b(?:by|from \w+ to|alphabetically)\b|^\s+(?:the |these |those |all )?(?:\w+ )?(?:rows?|lines?|lists?|results|columns?|steps|findings|topics|tasks|names|numbers?)\b/i,
  },
  { word: 'charge', some: 'somebody', stop: 'money' },
  { word: 'invoice', some: 'somebody', stop: 'money' },
  { word: 'refund', some: 'somebody', stop: 'money' },
  {
    word: 'transfer',
    stop: 'money',
    isNot:
      /\bto (?:the|a|your|my) (?:\w+ )?(?:table|column|sheet|row|summary|list|overview)\b/i,
  },
  { word: 'book', stop: 'money' },
  {
    word: 'reserve',
    stop: 'money',
    isNot: not('(?:\\w+\\s+){0,3}?(?:rows?|columns?|lines?|cells?|words?)'),
  },
  { word: 'schedule', stop: 'plan' },
  { word: 'merge', stop: 'public', isNot: not(IN_A_TABLE) },
  { word: 'deploy', stop: 'public' },
  { word: 'release', stop: 'public', isNot: not('notes?|dates?') },
  { word: 'cancel', stop: 'plan', isNot: not('nothing') },
  {
    word: 'close an account',
    find: 'close',
    says: 'closes',
    some: 'an account',
    needs: /^\s+(?:[\w'\u2019-]+\s+){0,4}accounts?\b/i,
    stop: 'access',
  },
  { word: 'reset', stop: 'access' },
  { word: 'revoke', stop: 'access' },
  { word: 'disable', stop: 'access' },
  { word: 'deactivate', stop: 'access' },
  { word: 'terminate', stop: 'access' },
  { word: 'unsubscribe', some: 'somebody', stop: 'access' },
  { word: 'sign', stop: 'agree', isNot: not('in|up|out|off|into|on') },
  { word: 'accept', stop: 'agree' },
  { word: 'reject', stop: 'agree' },
  { word: 'decline', stop: 'agree' },
  { word: 'approve', stop: 'agree' },
  { word: 'invite', some: 'somebody', stop: 'send' },
  {
    word: 'share with',
    find: 'share',
    says: 'shares',
    needs: /\bwith (?!me\b)/i,
    stop: 'send',
  },
  {
    word: 'run on live data',
    find: 'run',
    says: 'runs',
    some: 'something on live data',
    needs:
      /\b(?:migrations?|scripts?|quer(?:y|ies)|jobs?)\b[^.;]*\b(?:live|production|prod)\b/i,
    stop: 'gone',
  },
].map(({ find, says, some = 'something', ...one }) => ({
  ...one,
  find: find ?? one.word,
  says: says ?? `${find ?? one.word}s`,
  some,
}));
const BY_FIND = new Map(ACTIONS.map((one) => [one.find, one]));
const VERBS = ACTIONS.map(({ form, find }) => form ?? find).join('|');

// The word in another form: send, sends, sending, sent.
const ENDED = {
  send: 'sent',
  pay: 'paid',
  buy: 'bought',
  overwrite: 'overwritten',
  reset: 'reset',
};
const stemOf = (verb) => {
  const last = /[^aeiou][aeiou][bdglmnprt]$/.test(verb) ? verb.at(-1) : '';
  return `${verb.replace(/e$/, '')}${last}`;
};
const withS = (verb) => `(?:${verb}(?:e?s)?|${verb.replace(/y$/, 'ies')})`;
const withIng = (verb) => `(?:${stemOf(verb)}ing|${verb}ing)`;
const withEd = (verb) =>
  ENDED[verb] ??
  (/[^aeiou]y$/.test(verb)
    ? verb.replace(/y$/, 'ied')
    : `(?:${stemOf(verb)}ed|${verb}ed)`);
const formsOf = (verb) => `(?:${withS(verb)}|${withIng(verb)})`;

// An order to the agent stands at the start, or behind one of these.
const ORDER =
  // "The first message" and "my next order" are no order.
  '(?:^\\s*|[,;:.!?\\n(]\\s*|\\b(?:and|then|please|pls|or|but|also|finally|now)\\s+|&\\s*|' +
  // "Make sure to send it", "use the mail program to send it", "you must send it", "click Send".
  '\\b(?:make sure|be sure|remember|try|need|have)\\s+to\\s+|\\buse\\s+[^.,;:!?\\n]{1,40}?\\s+to\\s+|' +
  '\\b(?:you|the agent|it)\\s+(?:must|can|should|may|will|has to|needs to)\\s+|' +
  '\\b(?:click|press(?! release)|hit|tap)\\s+(?:on\\s+)?(?:the\\s+)?|' +
  // "Every Monday send the list"
  '(?:^\\s*|[.!?\\n]\\s*)(?:every|each|on)\\s+\\w+\\s+|' +
  '(?<!\\b(?:the|an?|this|that|my|our|your|his|her|their|its|each|every)\\s)\\b(?:first|next)\\s+)' +
  '(?:[-*\\u2022]\\s+|\\d{1,2}[.)]\\s*)?' +
  '(?:(?:and|then|please|also|first|next|finally|now|only|just|always|pls|afterwards|later|(?!(?:dai|week|month|year|hour|ear|fami|rep)ly\\b)\\w+ly|auto)[\\s-]+)*["*_\\u201c]*';
const DENIES = "(?:don't|don\\u2019t|do not|never|not)";
const ORDERED = new RegExp(
  `${ORDER}(?:(${DENIES})\\s+(?:(?:ever|just|yet)\\s+)?((?:forget|fail|hesitate) to\\s+)?)?(${VERBS})(?![\\w-]|['\\u2019]s)`,
  'gi',
);
// "The agent sends it", "sending it", "start by sending it".
const TOLD = new RegExp(
  `(?:^\\s*|[.!?\\n]\\s*)(?:the agent|it|he|she)\\s+(?:then\\s+|also\\s+)?(${ACTIONS.map(({ says }) => says).join('|')})(?![\\w-])|` +
    `(?:^\\s*|[.!?\\n]\\s*|\\b(?:start|begin|finish|end)\\s+(?:by|with)\\s+)(${ACTIONS.map(({ find }) => withIng(find)).join('|')})(?![\\w-])`,
  'gi',
);
// "If nobody answers in 2 days send a reminder", with no comma after it.
const NO_COMMA = new RegExp(
  `(?:^\\s*|[.!?\\n]\\s*)(?:if|when|once)\\s[^.;:,!?\\n]*?(?<!\\b(?:you|i|we|they|he|she|to|the|an?|not|n't|must|can|should|may|will|would|my|our|your|(?!days|weeks|hours|minutes)\\w+s))\\s(${VERBS})(?=\\s+(?:an?|the|it|them|all|my|our|every|each|this|that)\\b)(?![^.;:!?\\n]*,)`,
  'gi',
);
const findOf = (words) =>
  ACTIONS.find(({ find }) => new RegExp(`^${formsOf(find)}$`, 'i').test(words));
// "Don't send it until the numbers add up" sends it after that.
const LATER = /\b(?:before|until|unless|except|till|without)\b/i;

// Words that are a thing too: "the name, email, phone and order number".
const THINGS =
  /^(?:e?mail|message|call|post|order|charge|invoice|refund|transfer|book|schedule|release|reply|forward|share)$/i;
const IN_A_LIST =
  /^\s*(?:,|(?:and|or)\s+(?:\w+\s+){1,2}(?:columns?|fields?|numbers?|values?|dates?)\b|(?:numbers?|columns?|fields?|values?|dates?|intake|amounts?|totals?|prices?|names?|types?|codes?|ids?|status|volumes?|counts?|rates?|dates?|reasons?|data|notes?)\b|and \w+ notes?\b)/i;
// "the length of a call, message and chat"
const AFTER_A_THING =
  /\b(?:an?|the|each|every|per|of|by) (?:call|chat|e?mail|message|post|order|invoice|visit),\s*$/i;
const LAST_OF_LIST = /^\s+(?:and|or) \w+\s*(?:$|[.,;)\n])/i;
// "a line for my name, sign and date"
const A_NAME = /\b(?:for|with) (?:\w+ )?names?,\s*$/i;
// It isn't the first of the sentence, and stands between other things.
const isThing = (verb, before, rest) =>
  (THINGS.test(verb) && /\S/.test(before) && IN_A_LIST.test(rest)) ||
  (THINGS.test(verb) &&
    AFTER_A_THING.test(before) &&
    LAST_OF_LIST.test(rest)) ||
  (/^sign$/i.test(verb) && A_NAME.test(before) && LAST_OF_LIST.test(rest));

// "Invoice numbers must have 8 digits": the name of a thing at the start of a sentence.
const A_KIND =
  /^\s+(?:numbers?|titles?|codes?|length|times?|matters?|dates?|types?|ids?|status|size|counts?|totals?|volumes?|notes?)\b/i;

const isOther = (action, rest, before) => {
  const { isNot, needs } = action;
  if (/^\s+nothing\b/i.test(rest)) return true;
  if (typeof isNot === 'function' ? isNot(rest) : isNot?.test(rest))
    return true;
  if (!needs) return false;
  return !(typeof needs === 'function'
    ? needs(rest, before)
    : needs.test(rest));
};

// [{ word, from, to }], in the order of the step.
export function actionsIn(typed) {
  const step = seen(typed);
  const found = ordersIn(step);
  for (const form of [TOLD, NO_COMMA])
    for (const match of step.matchAll(form)) {
      const verb = match[1] ?? match[2];
      const to = match.index + match[0].length;
      const from = to - verb.length;
      const action = findOf(verb);
      if (isOther(action, step.slice(to), step.slice(0, from))) continue;
      if (found.every((one) => one.from !== from))
        found.push({ word: action.word, from, to });
    }
  return found.sort((one, other) => one.from - other.from);
}
function ordersIn(step) {
  const found = [];
  let isDenied = false;
  let end = 0;
  ORDERED.lastIndex = 0;
  for (let match; (match = ORDERED.exec(step));) {
    const [all, denies, anyway, verb] = match;
    const from = match.index + all.length - verb.length;
    const to = from + verb.length;
    // The sign in front of the next one can be the end of this one.
    ORDERED.lastIndex = to;
    const action = BY_FIND.get(verb.toLowerCase());
    const rest = step.slice(to);
    const before = step
      .slice(0, from)
      .split(/[.;:!?\n]/)
      .at(-1);
    if (isThing(verb, before, rest)) continue;
    if (THINGS.test(verb) && !/\S/.test(before) && A_KIND.test(rest)) continue;
    if (isOther(action, rest, before)) continue;
    // "Don't delete or send anything": the "don't" is for both.
    const goesOn = isDenied && /^[^.;:,]*\bor\s+$/i.test(step.slice(end, from));
    const sentence = rest.split(/[.;!?\n]|,\s*(?=(?:then|and|but)\b)/)[0];
    isDenied = Boolean(denies || goesOn) && !anyway && !LATER.test(sentence);
    end = to;
    if (!isDenied) found.push({ word: action.word, from, to });
  }
  return found;
}
const actionOf = ({ word }) => ACTIONS.find((one) => one.word === word);

// A yes, and somebody who gives it.
const YES =
  '(?:yes|ok|okay|o\\.k\\.|approvals?|approves?|approved|permission|reviews?|reviewed|go-ahead|go ahead|sign-off|signs? off|green light|confirmation|confirms?|confirmed|agrees?|agreed|agreement|consent)';
const WHO =
  /\b(?:me|my|i|us|our|we|the user|users?['\u2019]s|her|his|their|somebody|someone|a (?:person|human|colleague)|(?:the|a|an|your) (?:[\w-]+ ){0,2}?(?:user|lead|leader|manager|owner|boss|editor|lawyer|director|head|team|supervisor|admin|administrator|approver|reviewer|accountant|controller|chair|treasurer|principal|author|buyer|planner|officer|secretary|teacher|nurse|doctor|engineer|developer|analyst))\b/i;
const NAMED =
  /\b(?:with|from|by|ask|show|until|[Aa]fter|[Oo]nce|[Ww]hen|[Ii]f|as soon as)\s+[A-Z][\p{Ll}]+/u;
const hasWho = (words) => WHO.test(words) || NAMED.test(words);
const ASKS = new RegExp(
  `\\b(?:ask|check with|confirm with|show|get|wait|hold|have|request|need)\\b[^.;!?]{0,160}?\\b${YES}\\b`,
  'gi',
);
const ONLY_AFTER = new RegExp(
  `\\b(?:until|after|once|before|only (?:when|if|with)|without)\\b[^.;!?]{0,120}?\\b${YES}\\b[^.;!?]{0,40}`,
  'gi',
);
const WITHOUT =
  /\b(?:without|no need to|no|don't|don\u2019t|do not|never)\s+$/i;
// Each place that asks for a yes, as [from, to].
const placesThatAsk = (step) =>
  [...step.matchAll(ASKS)]
    .filter(
      ({ 0: words, index }) =>
        !WITHOUT.test(step.slice(0, index)) &&
        hasWho(step.slice(index, index + words.length + 40).split(/[.;!?]/)[0]),
    )
    .map(({ 0: words, index }) => [index, index + words.length]);
const ASK_FIRST = /\bask (?:me|us|the user) (?:first|before)\b/gi;

const PERSON =
  '(?:me|us|(?:the|a|an|your|my|our) (?:[\\w-]+ ){0,2}?(?:user|lead|leader|manager|owner|boss|editor|lawyer|director|head|team|supervisor|admin|administrator|treasurer|principal|teacher|nurse|doctor)|(?!(?:The|A|An|All|Each|It|This|That)\\b)[A-Z][a-z]+)';
// Ways to ask for a yes without the word.
const ASKS_ANYWAY = [
  `\\b(?:[Cc]heck|[Cc]lear|[Cc]onfirm) (?:(?:it|this|them|that) )?with ${PERSON}`,
  `\\b[Rr]un (?:it|this|them|that|[^.;,]{1,40}?) (?:by|past) ${PERSON}`,
  `\\b[Ww]ait for (?:my|his|her|their|our|${PERSON}['\u2019]s) (?:answer|reply|response|word|signal|decision)`,
  `\\b[Ww]ait for ${PERSON} to (?:approve|confirm|agree|say|answer|reply|check|review|sign|ok|okay|decide)`,
  `\\b(?:[Ss]how|[Ss]end|[Gg]ive|[Ll]et) ${PERSON}\\b[^.;!?]{0,120}?\\band (?:then )?wait\\b(?! (?:for )?(?:a |an |about |at least )?(?:\\d|few|minute|hour|day|while)| until \\d)`,
  `\\b[Aa]sk ${PERSON} (?:if|whether) (?:(?:it|this|that|they|these|those) (?:can|may|should) be|(?:it|this|that) is (?:ok|okay|fine|right)|you (?:can|may|should)|to)\\b`,
  `\\b[Ss]how ${PERSON}\\b[^.;!?]{0,120}?\\band ask (?:if|whether)\\b`,
  `\\b(?:[Hh]old|[Ww]ait|[Aa]sk|[Gg]et|[Rr]equest)\\b[^.;!?]{0,60}? (?:for )?(?:approval|permission|confirmation|sign-off|the go-ahead|a go-ahead)\\b(?! (?:from|of) (?:the )?(?:system|program|tool|page))`,
  `\\b(?:[Cc]ontinue|[Gg]o on|[Pp]roceed)\\b[^.;!?]{0,20}? (?:after|on|with) (?:a|my) (?:clear )?yes\\b`,
].map((form) => new RegExp(form, 'g'));
const anywayIn = (step) =>
  ASKS_ANYWAY.flatMap((form) => [...step.matchAll(form)])
    .filter(({ index }) => !WITHOUT.test(step.slice(0, index)))
    .map(({ 0: words, index }) => [index, index + words.length]);

// "If it is over $500, ask me for a yes" stops nothing under 500.
const SOMETIMES =
  /\b(?:if|unless|in case)\b|\bwhen(?:ever)?\b[^,]*\b(?:over|more|above|below|under|less|fewer)\b/i;
const IF_YES =
  /\bif (?:yes|so|ok|okay|i (?:say|agree|approve|confirm)|(?:you|it|they|these|those|this|that) (?:can|may|should)|(?:it|this|that) is (?:ok|okay|fine|right))\b/gi;
const isForEach = (step, [from, to]) => {
  const before = step
    .slice(0, from)
    .split(/[.;!?\n]/)
    .at(-1);
  const after = step.slice(to).split(/[.;!?\n]/)[0];
  return ![before, after].some((words) =>
    SOMETIMES.test(words.replace(IF_YES, '')),
  );
};
const asksIn = (step) =>
  [...placesThatAsk(step), ...anywayIn(step)].filter((place) =>
    isForEach(step, place),
  );

// "After I confirm", "if I say yes", "when I say so", "on a yes", "not before I have said yes".
const SAYS_YES =
  "(?:say so|says so|said so|say (?:it|that|this|they)(?: is|'s|\u2019s| are) (?:fine|good|ok|okay|right)|tell you|tells you|told you|have seen|has seen|have read|has read|have checked|has checked)";
const ONCE_GIVEN = new RegExp(
  `\\b(?:if|when|once|after|until|as soon as|not before|only before|with)\\b[^.;!?,]{0,80}?\\b(?:${YES}|${SAYS_YES})\\b[^.;!?,]{0,20}|\\bon (?:a|my|his|her|their|our) (?:clear )?(?:yes|ok|okay)\\b|\\bif yes\\b`,
  'gi',
);
const IS_NO = /\b(?:no|not|never|nobody|even)\b|n['\u2019]t\b/i;
const givenIn = (step) =>
  [...step.matchAll(ONCE_GIVEN)]
    .filter(({ 0: words, index }) => {
      if (IS_NO.test(words.replace(/^not before/i, ''))) return false;
      if (/\b(?:even|not) $/i.test(step.slice(0, index))) return false;
      return /^(?:on|if yes)\b/i.test(words) || hasWho(words);
    })
    .map(({ 0: words, index }) => [index, index + words.length]);

// "Don't send it before I approve it", "never send it without my yes".
const NOT_BEFORE = new RegExp(
  `\\b${DENIES}\\b([^.;!?]{0,120}?)\\b(?:before|until|unless|without)\\b([^.;!?]{0,80}?\\b(?:${YES}|${SAYS_YES}|looked)\\b)`,
  'gi',
);
const isDeniedUntilYes = (step, actions) =>
  actions.length > 0 &&
  [...step.matchAll(NOT_BEFORE)].some(
    ({ 1: what, 2: yes, index, 0: all }) =>
      hasWho(yes) &&
      actions.every(
        ({ from }) => from > index && from < index + all.length - yes.length,
      ) &&
      what !== '',
  );
// "Clear it with Ana" clears nothing away.
const isAsking = (step) => {
  const starts = anywayIn(step).map(([from]) => from);
  return ({ word, from }) => word === 'clear' && starts.includes(from);
};

// Whether the step itself asks for a yes before what it does.
export function asksFirst(typed) {
  const step = seen(typed);
  const isQuestion = isAsking(step);
  const actions = actionsIn(step).filter((one) => !isQuestion(one));
  if (isDeniedUntilYes(step, actions)) return true;
  const at = actions.length > 0 ? actions[0].from : step.length;
  if (asksIn(step).some(([, to]) => to <= at)) return true;
  if (
    [...step.matchAll(ASK_FIRST)].some(
      ({ 0: words, index }) =>
        index < at && isForEach(step, [index, index + words.length]),
    )
  )
    return true;
  // In front of it in the same sentence, or behind it.
  return [...givenIn(step), ...onlyAfter(step)].some(([from, to]) =>
    from < at
      ? to <= at && !/[.;!?\n]/.test(step.slice(to, at))
      : actions.length > 0 && !/[.;!?\n]/.test(step.slice(at, from)),
  );
}
const onlyAfter = (step) => {
  const at = actionsIn(step)[0]?.from ?? step.length;
  return [...step.matchAll(ONLY_AFTER)]
    .filter(
      ({ 0: words, index }) =>
        index > at && !/^(?:before|without)\b/i.test(words) && hasWho(words),
    )
    .map(({ 0: words, index }) => [index, index + words.length]);
};
// An earlier step asks for a yes, and does nothing after it.
const asksForLater = (step) => {
  const last = actionsIn(step).at(-1)?.from ?? -1;
  return asksIn(step).some(([from]) => from > last);
};

// Whether "Stop first" is enough to be one. It doesn't know every way to say it, so it only
// refuses what says the opposite, and what shows or asks nothing.
const SAYS_GO_ON =
  /\b(?:don't|don\u2019t|do not|never|no need to|without|not)\s+(?:ask|wait|show|check)|\bjust do it\b|\b(?:no answer|(?:don't|don\u2019t|do not|doesn't|doesn\u2019t) (?:answer|reply))\b[^.;]*\b(?:go on|continue|proceed|do it)\b/i;
const ONLY_CARE =
  /^(?:please |pls )?(?:no|none|not|nothing|n\/a|(?:be|take|have) (?:\w+ )?care(?:ful)?|careful|make sure|(?:double[- ]?)?check (?:that|if|the|it|everything|twice)|think)\b/i;
const TAKES_PART = new RegExp(
  `\\b(?:me|my|ask|show|wait|until|approval|${YES})\\b`,
  'i',
);
export function isStop(typed) {
  const text = seen(typed);
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 3 && !/^ask\s+(?:me|us|first)\b/i.test(text.trim()))
    return false;
  if (SAYS_GO_ON.test(text)) return false;
  return TAKES_PART.test(text) || !ONLY_CARE.test(text.trim());
}
// Whether it says to wait for a yes, and not only for the time.
export const waitsForYes = (text) =>
  new RegExp(`\\bwait\\b[^.;!?]*\\b${YES}\\b`, 'i').test(text);

const ANYTHING =
  /^(?:anything|something|everything|it|them|this|that|the|an?|any|all|every|each|one|ones|of|out|to|anyone|anybody|somebody|someone|for|and|you|your|my)$/i;
const wordsIn = (text) =>
  (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'\u2019-]*/gu) ?? []).map(
    (word) => word.replace(/(?<=\w\w)s$/, ''),
  );
const IS_MONEY =
  /\b(?:bank|savings?|checking|deposit) accounts?\b|\b(?:payments?|amounts?|funds?|fees?|deposits?|salary|salaries|dollars?|euros?|pounds?)\b|[$\u20ac\u00a3]\s?\d/i;
// Whether what a line is about is in the step too, or is anything at all.
const START_VERB = new RegExp(
  `^\\s*(?:${ACTIONS.map(({ find }) => formsOf(find)).join('|')})\\b`,
  'i',
);
// "The invoice" and "emails" are things, and only "pay" in "send or pay it" isn't.
// isSending: "before you send an email" is about any message.
const A_MESSAGE = /\b(?:e?mails?|messages?|repl(?:y|ies))\b/gi;
const isAbout = (rest, step, isSending) => {
  const own = new Set(wordsIn(IS_MONEY.test(step) ? `${step} money` : step));
  // "send, pay or delete anything", "an email, a message or a report"
  const things = rest
    .split(/,|\b(?:or|and)\b/)
    .map((part, at) => (at === 0 ? part : part.replace(START_VERB, ' ')))
    .filter((part) => /\w/.test(part));
  return (
    things.length === 0 ||
    things.some((part) =>
      wordsIn(isSending ? part.replace(A_MESSAGE, ' ') : part).every(
        (word) => ANYTHING.test(word) || own.has(word),
      ),
    )
  );
};
const CONDITION =
  /\b(?:if|when|unless|over|more than|less than|above|below|under|except|other than|outside|only)\b/i;
const ANY_ACTION =
  /\b(?:(?:can't|can\u2019t|cannot|can not) be undone|no way back|irreversible)\b/i;
const EVERY_TIME =
  /\b(?:before|about to|ready to|every time|each time|any time|whenever|want to|going to)\b(.*)$/i;
// "something is about to be deleted", "an email has to be sent"
const IS_DONE =
  /^(.*?)\b(?:(?:is|are) (?:about|going) to be|would be|will be|has to be|have to be|needs? to be|must be|gets?)\s+(.*)$/i;
const GOES_OUT = /\b(?:go(?:es)?|going) (?:online|live|public|out)\b/i;
const AS_A_THING = {
  pay: 'payments?',
  delete: 'deletions?',
  buy: 'purchases?',
  publish: 'publications?',
  transfer: 'transfers?',
  cancel: 'cancell?ations?',
  book: 'bookings?',
};

// Whether a step does something else than before, and not only in other words. Then an
// answer about the old one says nothing about it.
export const doesAnother = (after, before) => {
  const was = new Set(actionsIn(before).map(({ word }) => word));
  return actionsIn(after).some(({ word }) => !was.has(word));
};
// A word that says what to do, and isn't also a name.
export const isVerb = (word) =>
  ACTIONS.some((one) => one.find === word || one.word === word) &&
  !['mark', 'bill', 'grant'].includes(word);

// What is done in a step: the words of R8, or its first word when it only says that it
// can't be undone.
const verbsOf = (step) => {
  const actions = actionsIn(step).map((one) => actionOf(one).find);
  if (actions.length > 0) return [...new Set(actions)];
  const [first] = step.toLowerCase().match(/[a-z]+/) ?? [];
  return first ? [first] : [];
};
const SAME = [['send', 'email', 'mail', 'reply', 'forward', 'message']];
const isSending = (verb) => SAME[0].includes(verb);
const sameVerbs = (verb) => SAME.find((all) => all.includes(verb)) ?? [verb];
// "before you send anything", for each thing that the step does.
function isBefore(when, step) {
  const verbs = verbsOf(step);
  if (verbs.length === 0) return false;
  const [, what, done] =
    IS_DONE.exec(when.replace(/^\s*when(?:ever)?\s+/i, '')) ?? [];
  if (done !== undefined && !CONDITION.test(when.replace(/^when\b/i, '')))
    return verbs.every((verb) => {
      const said = new RegExp(
        `^(?:${sameVerbs(verb).map(withEd).join('|')})\\b(.*)$`,
        'i',
      ).exec(done);
      return said && isAbout(`${what} ${said[1]}`, step, isSending(verb));
    });
  const [, rest] = EVERY_TIME.exec(when) ?? [];
  if (rest === undefined || CONDITION.test(rest)) return false;
  if (ANY_ACTION.test(rest)) return true;
  if (GOES_OUT.test(rest))
    return verbs.every((verb) => BY_FIND.get(verb)?.stop === 'public');
  return verbs.every((verb) => {
    const thing = AS_A_THING[verb];
    if (
      thing &&
      new RegExp(`^\\s*(?:an?|any|each|every|the)?\\s*${thing}\\s*$`, 'i').test(
        rest,
      )
    )
      return true;
    const said = new RegExp(
      `\\b(?:${sameVerbs(verb).map(formsOf).join('|')})\\b(.*)$`,
      'i',
    ).exec(rest);
    return said && isAbout(said[1], step, isSending(verb));
  });
}
const SEES = '(?:approv|see|saw|read|check|confirm|agree|review|ok)';
const NOT_WITHOUT = new RegExp(
  `^(.*?)\\b(?:without|before|until|unless)\\b(.*\\b(?:${YES}|seen|read|checked|looked|asking (?:me|us|first|the \\w+))\\b.*)$`,
  'i',
);
// "anything that I did not approve"
const NOT_SEEN = new RegExp(
  `^(.*?)\\b(?:(?:that|which) )?((?:I|we|(?!(?:It|This|That|They)\\b)[A-Z][a-z]+) (?:did not|didn['\u2019]t|have not|haven['\u2019]t|has not|hasn['\u2019]t) (?:yet )?${SEES}.*)$`,
);
// "never send without my yes"
function isNotWithout(never, step) {
  const notSeen = NOT_SEEN.exec(never.trim());
  const [, what, yes] = notSeen ?? NOT_WITHOUT.exec(never.trim()) ?? [];
  if (what === undefined) return false;
  if (!notSeen && !hasWho(yes.replace(/\basking first\b/i, 'me'))) return false;
  if (ANY_ACTION.test(what)) return true;
  const verbs = verbsOf(step);
  return (
    verbs.length > 0 &&
    verbs.every((verb) => {
      const said = new RegExp(
        `\\b(?:${sameVerbs(verb).map(formsOf).join('|')})\\b(.*)$`,
        'i',
      ).exec(what);
      return said && isAbout(said[1], step, isSending(verb));
    })
  );
}

// What stops a step: null, or { by, id }, with the id of the step or the line that does.
export function stopFor(item, stepId) {
  const { steps, stops, nevers } = asSeen(item);
  const at = steps.findIndex(({ id }) => id === stepId);
  if (at === -1) return null;
  const { step, stop } = steps[at];
  if (isStop(stop)) return { by: 'step', id: stepId };
  if (asksFirst(step)) return { by: 'words', id: stepId };
  for (let index = at - 1; index >= 0; index -= 1) {
    const { id, step: other, undo } = steps[index];
    if (asksForLater(other)) return { by: 'earlier', id };
    if (undo === 'no' || actionsIn(other).length > 0) break;
  }
  const moment = stops.find(({ when }) => isBefore(when, step));
  if (moment) return { by: 'stops', id: moment.id };
  const line = nevers.find(({ never }) => isNotWithout(never, step));
  return line ? { by: 'nevers', id: line.id } : null;
}

// "ok" and "it was agreed" don't say what.
const saysWhat = (why) =>
  wordsIn(why).length >= 3 &&
  !/^(?:yes,? )?(?:it|this|that|all|everything) (?:was|is|were) (?:all )?(?:agreed|fine|ok|okay|approved)(?: before)?[.!\s]*$/i.test(
    why.trim(),
  );
// "sends" and "deletes", when it does two things of another kind.
export const twoThings = (step) => {
  const all = actionsIn(step).map(actionOf);
  const other = all.find(({ stop }) => stop !== all[0].stop);
  return other ? [all[0].find, other.find] : null;
};

// Whether a step can't be undone, as far as the visitor or its words say.
export const isRisky = ({ step, undo }) =>
  ['no', 'agreed'].includes(undo) ||
  (undo === '' && actionsIn(step).length > 0);
// Whether it still needs a stop. "Yes" and "It changes nothing" close it.
export const needsStop = (item, row) =>
  isFilled(row.step) &&
  isRisky(row) &&
  !(row.undo === 'agreed' && saysWhat(row.why)) &&
  stopFor(item, row.id) === null;

const STOPS = {
  gone: 'Show me the list of what goes, and wait for my yes.',
  change: 'Show me the old one and the new one, and wait for my yes.',
  send: 'Show me what it says and who gets it, and wait for my yes.',
  email: 'Show me the email and who gets it, and wait for my yes.',
  call: 'Show me who you call and what you say, and wait for my yes.',
  public: 'Show me what goes there and who can see it, and wait for my yes.',
  money: 'Show me the amount and who gets it, and wait for my yes.',
  plan: 'Show me what it is, when, and who gets a message, and wait for my yes.',
  access: 'Show me whose it is and what stops working, and wait for my yes.',
  agree: 'Show me the whole text and what it means, and wait for my yes.',
};
export const isSuggested = (stop) => Object.values(STOPS).includes(stop);
export function suggestStop(typed) {
  const step = seen(typed);
  const [first] = actionsIn(step);
  if (!first) return '';
  const { stop, word } = actionOf(first);
  const isEmail =
    ['email', 'mail'].includes(word) ||
    (stop === 'send' && /\be-?mails?\b/i.test(step));
  return STOPS[isEmail ? 'email' : stop];
}

// The words behind an action, up to who gets it or when: "an email", or nothing.
const ENDS =
  /\s+(?:to|from|for|with|at|in|on|as|when|if|and|or|then|after|before|by|until|unless|without|once|that|who|which|using|via|per|into|of)\b|[,.;:!?\n(]/i;
const objectOf = (step, { to }) => {
  const words = ` ${step.slice(to).trim()}`.split(ENDS)[0].trim();
  const count = words.split(/\s+/).length;
  return words === '' || count > 5 || /^(?:it|them|this|that)$/i.test(words)
    ? ''
    : words;
};
// "sends an email", or "sends something".
export function saysOf(typed, isShort) {
  const step = seen(typed);
  const [first] = actionsIn(step);
  if (!first) return '';
  const { says, some } = actionOf(first);
  const thing = isShort ? '' : objectOf(step, first);
  return `${says} ${thing || some}`;
}
// "send something", for a question.
export function asksOf(step) {
  const [first] = actionsIn(step);
  if (!first) return '';
  const { find, some } = actionOf(first);
  return `${find} ${some}`;
}
// "It may never delete", "don't delete", "no jokes", in a list of what it may never do.
export const DENIED_FIRST =
  /^(?:it )?(?:may never|must never|must not|can never|never|don't|don\u2019t|do not|not|no(?=\s+\p{L}))\s+/iu;
// Whether a step does what a line says it may never do: the same action and the same thing.
export function doesWhat(typed, never) {
  const step = seen(typed);
  const line = never.trim().replace(DENIED_FIRST, '');
  const [verb] = line.toLowerCase().match(/^[a-z]+/) ?? [];
  if (!verb) return null;
  const actions = actionsIn(step).filter((one) => actionOf(one).find === verb);
  const other = new RegExp(`${ORDER}(${verb})(?![\\w-])`, 'i').exec(step);
  if (actions.length === 0 && (BY_FIND.has(verb) || !other)) return null;
  const to = actions[0]?.to ?? other.index + other[0].length;
  if (!isAbout(line.slice(verb.length), step.slice(to))) return null;
  const thing = objectOf(step, { to });
  const { says = `${verb}s`, some = 'something' } = BY_FIND.get(verb) ?? {};
  return `${says} ${thing || some}`;
}
// A line of "What it may never do" that isn't for every time.
export const hasCondition = (never) =>
  CONDITION.test(never) || /\b(?:without|until|before)\b/i.test(never);
