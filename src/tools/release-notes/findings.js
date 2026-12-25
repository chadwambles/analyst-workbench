// What the tool finds in the words of a change. Rules R8, R9 and R12 in
// specs/release-notes.md.

const TICKET =
  /(?<![\p{L}\p{N}])(?:(?!(?:UTF|COVID|ISO)-)[A-Z]{2,}-\d+|#\d+|PR \d+)(?![\p{L}\p{N}])/gu;

// Whole words, in any letter case. The longest are tried first.
const whole = (words) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${words
      .split(',')
      .sort((a, b) => b.length - a.length)
      .join('|')
      .replaceAll(' ', '\\s+')})(?![\\p{L}\\p{N}])`,
    'giu',
  );

const TEAM = whole(
  'refactor,refactored,refactoring,hotfix,bugfix,bug fix,bug fixes,codebase,tech debt,' +
    'technical debt,legacy code,rewrite,cleanup,clean-up,merge,merged,commit,committed,repo,' +
    'deploy,deployed,deployment,rollback,unit test,unit tests,test coverage,under the hood,' +
    'API,endpoint,endpoints,backend,back end,back-end,frontend,front end,front-end,database,DB,' +
    'schema,query,queries,cache,caching,server,servers,payload,config,middleware,microservice,' +
    'microservices,module,component,SDK,dependency,dependencies,JSON,null,regex,pipeline,' +
    'sprint,epic,backlog,story points,user story,MVP,PoC,stakeholder,stakeholders,' +
    'various,misc,miscellaneous,several fixes,minor fixes,minor changes,minor improvements,' +
    'general improvements,performance improvements,stability improvements,optimized,optimization,' +
    'edge case,edge cases,issue with,fixed an issue,improvements',
);
const ACTION = whole(
  "you need to,you must,you have to,you should,you will need to,you['\u2019]ll need to,please,make sure,required to," +
    'will stop working,stops working,no longer works,will no longer work,no longer supported,' +
    'will be removed,was removed,has been removed,sign in again,log in again,update your,' +
    'reset your,before you can',
);

const all = (kind, pattern, text) =>
  [...text.matchAll(pattern)].map(({ 0: word, index }) => ({
    kind,
    word,
    index,
  }));

// Everything found in a change, also what is there twice: [{ kind, word, index }].
// First the words of the team and the ticket numbers, then what sounds like action.
export function findingsOf({ text, kind, action }) {
  if (kind === 'inside') return [];
  const tickets = all('ticket', TICKET, text);
  const isInTicket = ({ index }) =>
    tickets.some(
      (one) => index >= one.index && index < one.index + one.word.length,
    );
  const own = [
    ...tickets,
    ...all('team', TEAM, text).filter((one) => !isInTicket(one)),
  ].sort((a, b) => a.index - b.index);
  return action === 'yes' ? own : [...own, ...all('action', ACTION, text)];
}

// Each word once, as it was typed first.
function eachOnce(change) {
  const seen = new Set();
  return findingsOf(change).filter(({ kind, word }) => {
    const name = `${kind} ${word.toLowerCase()}`;
    return !seen.has(name) && seen.add(name);
  });
}

const LINES = {
  ticket: (word) => `Ticket number: "${word}". It means nothing to a customer.`,
  team: (word) =>
    `Only your team knows "${word}". What does a customer notice?`,
  action: (word) =>
    `Sounds like action: "${word}". If people have to do something, say what and by when.`,
};
const SHORT = {
  ticket: 'Ticket number',
  team: 'Only your team knows',
  action: 'Sounds like action',
};

// R12. A line for each finding.
export const linesOf = (change) =>
  eachOnce(change).map(({ kind, word }) => LINES[kind](word));

// For the exports.
export const foundWords = (change) =>
  eachOnce(change)
    .map(({ kind, word }) => `${SHORT[kind]} "${word}"`)
    .join('; ');

// The text in pieces: [{ text, isFound }].
export function piecesOf(change) {
  const { text } = change;
  const pieces = [];
  let from = 0;
  const found = findingsOf(change).sort((a, b) => a.index - b.index);
  for (const { index, word } of found) {
    if (index < from) continue;
    pieces.push({ text: text.slice(from, index) });
    pieces.push({ text: word, isFound: true });
    from = index + word.length;
  }
  return [...pieces, { text: text.slice(from) }].filter((one) => one.text);
}
