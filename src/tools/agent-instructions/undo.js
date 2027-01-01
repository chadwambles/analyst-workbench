// Which steps do something that often can't be undone, and what stops them. Rule R8 in
// specs/agent-instructions.md. It knows a list of words, so it asks and doesn't claim.
import { isFilled } from '../../lib/sheet/work.js';

// What comes after a word that is no such action there.
const not = (words) => new RegExp(`^\\s+(?:${words})\\b`, 'i');
const IN_A_TABLE =
  '(?:\\w+\\s+){0,4}?(?:tables|rows?|columns?|cells?|lists?|sheets?|spreadsheets?|lines?|duplicates?|notes|results|numbers|texts?|paragraphs?|sections?|answers|blanks?|decimals?|spaces?|words?)';
const OF_A_THING =
  'address(?:es)?|templates?|programs?|subjects?|is|are|was|were|of|in|history|texts?|lists?|numbers?|threads?';
const LIVE = /\b(?:live|production|prod|database)\b/i;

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
    needs: /\b(?:for good|permanently|forever|for ever)\b/i,
    stop: 'gone',
  },
  { word: 'erase', stop: 'gone' },
  { word: 'overwrite', stop: 'change' },
  {
    word: 'replace',
    stop: 'change',
    isNot: /^[^.;]*\b(?:in|of) (?:the|your|my) (?:draft|text|copy|summary)\b/i,
  },
  {
    word: 'clear',
    stop: 'gone',
    isNot: not(
      '(?:and|or|but|words?|language|texts?|summar(?:y|ies)|sentences?|titles?|answers?|headings?|tone|wording|style|structure|examples?|to|for|enough)',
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
  { word: 'send', stop: 'send' },
  { word: 'email', some: 'somebody', stop: 'send', isNot: not(OF_A_THING) },
  { word: 'mail', some: 'somebody', stop: 'send', isNot: not(OF_A_THING) },
  { word: 'reply', says: 'replies', some: 'to somebody', stop: 'send' },
  { word: 'forward', stop: 'send' },
  { word: 'message', some: 'somebody', stop: 'send', isNot: not(OF_A_THING) },
  { word: 'notify', says: 'notifies', some: 'somebody', stop: 'send' },
  {
    word: 'call',
    some: 'somebody',
    stop: 'call',
    isNot: not(
      'it|this|them|(?:the |an? )?(?:\\w+ )?(?:api|tool|function|script|endpoint|file|column|tab|sheet)',
    ),
  },
  { word: 'post', stop: 'public' },
  { word: 'publish', says: 'publishes', stop: 'public' },
  { word: 'submit', stop: 'public' },
  { word: 'upload', stop: 'public' },
  {
    word: 'push',
    says: 'pushes',
    stop: 'public',
    isNot: not('notifications?'),
  },
  { word: 'pay', stop: 'money' },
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
  { word: 'transfer', stop: 'money' },
  { word: 'book', stop: 'money' },
  { word: 'reserve', stop: 'money' },
  { word: 'schedule', stop: 'plan' },
  { word: 'merge', stop: 'public', isNot: not(IN_A_TABLE) },
  { word: 'deploy', stop: 'public' },
  { word: 'release', stop: 'public', isNot: not('notes?|dates?') },
  { word: 'cancel', stop: 'plan' },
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
    needs: /\bwith\b/i,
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
const VERBS = ACTIONS.map(({ find }) => find).join('|');

// An order to the agent stands at the start, or behind one of these.
const ORDER =
  // "The first message" and "my next order" are no order.
  '(?:^|[,;:.!?\\n(]\\s*|\\b(?:and|then|please|or|but|also|finally|now)\\s+|' +
  '(?<!\\b(?:the|an?|this|that|my|our|your|his|her|their|its|each|every)\\s)\\b(?:first|next)\\s+)' +
  '(?:[-*\\u2022]\\s*|\\d{1,2}[.)]\\s*)?' +
  '(?:(?:and|then|please|also|first|next|finally|now|only|just|always|immediately|directly|automatically|quickly)\\s+)*';
const DENIES = "(?:don't|don\\u2019t|do not|never|not)";
const ORDERED = new RegExp(
  `${ORDER}(?:(${DENIES})\\s+(?:(?:ever|just|yet)\\s+)?((?:forget|fail|hesitate) to\\s+)?)?(${VERBS})(?![\\w-]|['\\u2019]s)`,
  'gi',
);
// "Don't send it until the numbers add up" sends it after that.
const LATER = /\b(?:before|until|unless|except|till)\b/i;

// Words that are a thing too: "the name, email, phone and order number".
const THINGS =
  /^(?:e?mail|message|call|post|order|charge|invoice|refund|transfer|book|schedule|release|reply|forward|share)$/i;
const IN_A_LIST =
  /^\s*(?:,|(?:and|or)\s+(?:\w+\s+){1,2}(?:columns?|fields?|numbers?|values?|dates?)\b|(?:numbers?|columns?|fields?|values?|dates?|intake|amounts?|totals?|prices?|names?|types?|codes?|ids?|status|volumes?|counts?|rates?|dates?|reasons?|data)\b)/i;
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

// [{ word, from, to }], in the order of the step.
export function actionsIn(step) {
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
    const isOther =
      typeof action.isNot === 'function'
        ? action.isNot(rest)
        : action.isNot?.test(rest);
    const before = step
      .slice(0, from)
      .split(/[.;:!?\n]/)
      .at(-1);
    if (isThing(verb, before, rest)) continue;
    if (isOther || (action.needs && !action.needs.test(rest))) continue;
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
const NAMED = /\b(?:with|from|by|ask|show|until|after|once)\s+[A-Z][\p{Ll}]+/u;
const hasWho = (words) => WHO.test(words) || NAMED.test(words);
const ASKS = new RegExp(
  `\\b(?:ask|check with|confirm with|show|get|wait|hold|have|request|need)\\b[^.;!?]{0,160}?\\b${YES}\\b`,
  'gi',
);
const ONLY_AFTER = new RegExp(
  `\\b(?:until|after|once|unless|before|only (?:when|if|with)|without)\\b[^.;!?]{0,120}?\\b${YES}\\b[^.;!?]{0,40}`,
  'gi',
);
const WITHOUT = /\b(?:without|no need to|don't|don\u2019t|do not|never)\s+$/i;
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

// Whether the step itself asks for a yes before what it does.
export function asksFirst(step) {
  const actions = actionsIn(step);
  const at = actions.length > 0 ? actions[0].from : step.length;
  if (placesThatAsk(step).some(([, to]) => to <= at)) return true;
  if ([...step.matchAll(ASK_FIRST)].some(({ index }) => index < at))
    return true;
  return [...step.matchAll(ONLY_AFTER)].some(
    ({ 0: words, index }) =>
      index > at &&
      !/^(?:before|without)\b/i.test(words) &&
      hasWho(words) &&
      !/[.;!?\n]/.test(step.slice(at, index)),
  );
}
// An earlier step asks for a yes, and does nothing after it.
const asksForLater = (step) => {
  const last = actionsIn(step).at(-1)?.from ?? -1;
  return placesThatAsk(step).some(([from]) => from > last);
};

// Whether "Stop first" is enough to be one.
export function isStop(text) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 3) return false;
  const asks = /\b(?:me|my|ask|show|wait|until|yes|ok|approval)\b/i.test(text);
  return asks || !/^(?:no|none|not|nothing|be (?:very )?careful)\b/i.test(text);
}

// The word in another form: send, sends, sending.
const formsOf = (verb) => {
  const stem = verb.replace(/e$/, '');
  const last = /[^aeiou][aeiou][bdgmnpt]$/.test(verb) ? verb.at(-1) : '';
  return `(?:${verb}(?:e?s)?|${stem}${last}ing|${verb}ing)`;
};
const ANYTHING =
  /^(?:anything|something|everything|it|them|this|that|the|an?|any|all|every|each|one|ones|of|out|to|anyone|anybody|somebody|someone|for|and|you|your|my)$/i;
const wordsIn = (text) =>
  (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'\u2019-]*/gu) ?? []).map(
    (word) => word.replace(/(?<=\w\w)s$/, ''),
  );
const IS_MONEY =
  /\b(?:bank|savings?|checking|deposit) accounts?\b|\b(?:payments?|amounts?|funds?|fees?|deposits?|salary|salaries|dollars?|euros?|pounds?)\b|[$\u20ac\u00a3]\s?\d/i;
// Whether what a line is about is in the step too, or is anything at all.
const isAbout = (rest, step) => {
  const own = new Set(wordsIn(IS_MONEY.test(step) ? `${step} money` : step));
  return wordsIn(rest).every((word) => ANYTHING.test(word) || own.has(word));
};
const CONDITION =
  /\b(?:if|when|unless|over|more than|less than|above|below|under|except|other than|outside|only)\b/i;
const ANY_ACTION =
  /\b(?:(?:can't|can\u2019t|cannot|can not) be undone|no way back|irreversible)\b/i;
const EVERY_TIME =
  /\b(?:before|about to|ready to|every time|each time|any time|whenever)\b(.*)$/i;

// What is done in a step: the words of R8, or its first word when it only says that it
// can't be undone.
const verbsOf = (step) => {
  const actions = actionsIn(step).map((one) => actionOf(one).find);
  if (actions.length > 0) return [...new Set(actions)];
  const [first] = step.toLowerCase().match(/[a-z]+/) ?? [];
  return first ? [first] : [];
};
const SAME = [['send', 'email', 'mail', 'reply', 'forward', 'message']];
const sameVerbs = (verb) => SAME.find((all) => all.includes(verb)) ?? [verb];
// "before you send anything", for each thing that the step does.
function isBefore(when, step) {
  const [, rest] = EVERY_TIME.exec(when) ?? [];
  if (rest === undefined || CONDITION.test(rest)) return false;
  if (ANY_ACTION.test(rest)) return true;
  const verbs = verbsOf(step);
  return (
    verbs.length > 0 &&
    verbs.every((verb) => {
      const said = new RegExp(
        `\\b(?:${sameVerbs(verb).map(formsOf).join('|')})\\b(.*)$`,
        'i',
      ).exec(rest);
      return said && isAbout(said[1], step);
    })
  );
}
const NOT_WITHOUT = new RegExp(
  `^(.*?)\\b(?:without|before|until|unless)\\b(.*\\b${YES}\\b.*)$`,
  'i',
);
// "never send without my yes"
function isNotWithout(never, step) {
  const [, what, yes] = NOT_WITHOUT.exec(never.trim()) ?? [];
  if (what === undefined || !hasWho(yes)) return false;
  if (ANY_ACTION.test(what)) return true;
  const verbs = verbsOf(step);
  return (
    verbs.length > 0 &&
    verbs.every((verb) => {
      const said = new RegExp(
        `\\b(?:${sameVerbs(verb).map(formsOf).join('|')})\\b(.*)$`,
        'i',
      ).exec(what);
      return said && isAbout(said[1], step);
    })
  );
}

// What stops a step: null, or { by, id }, with the id of the step or the line that does.
export function stopFor({ steps, stops, nevers }, stepId) {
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

// Whether a step can't be undone, as far as the visitor or its words say.
export const isRisky = ({ step, undo }) =>
  ['no', 'agreed'].includes(undo) ||
  (undo === '' && actionsIn(step).length > 0);
// Whether it still needs a stop. "Yes" and "It changes nothing" close it.
export const needsStop = (item, row) =>
  isFilled(row.step) &&
  isRisky(row) &&
  !(row.undo === 'agreed' && isFilled(row.why)) &&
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
export function suggestStop(step) {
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
export function saysOf(step, isShort) {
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
// Whether a step does what a line says it may never do: the same action and the same thing.
export function doesWhat(step, never) {
  const line = never
    .trim()
    .replace(/^(?:never|don't|don\u2019t|do not|not)\s+/i, '');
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
