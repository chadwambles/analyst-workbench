// What can be wrong with a check. Rules R8 to R10 in specs/definition-of-done.md.
import { isFilled } from '../../lib/sheet/work.js';
import { VAGUE } from '../../lib/vagueWords.js';
import { onlyWords, tidy, whole, wordFinder } from '../../lib/words.js';

const findVague = wordFinder([
  ...VAGUE,
  'good quality',
  'well tested',
  'fully tested',
  'well documented',
  'fully documented',
  'well-tested',
  'fully-tested',
  'well-documented',
  'fully-documented',
  'clean code',
  'is clean',
  'as expected',
  'bug free',
  'bug-free',
  'everyone is happy',
  'complete',
  'completely',
  'thorough',
  'thoroughly',
  'best practices',
]);
// A small screen is a phone.
const vagueIn = (text) =>
  findVague(tidy(text).replace(/(?:small|large) screens?/gi, 'screen'));
// "No issues in SonarQube" can be checked.
const NOTHING_WRONG = /(?<!\p{L})no (?:bugs|issues|problems)(?=[\s.!]*$)/iu;
const saysNothing = onlyWords(['-', '?', 'tbd', 'n/a', 'none', 'not sure']);
const saysOnlyWorks = onlyWords(['it works', 'everything works']);

// R8. Where to look settles it, unless that is just as vague.
function vagueWord({ check, tell }) {
  const word = saysOnlyWorks(check)
    ? tidy(check).replace(/[\s.!]+$/, '')
    : vagueIn(check) || (NOTHING_WRONG.exec(tidy(check))?.[0] ?? '');
  return word && isFilled(tell) && !saysNothing(tell) ? vagueIn(tell) : word;
}

// R9. In WCAG-2 and UTF-8 the number is part of a name.
const TICKET =
  /(?<![\p{L}\p{N}-])(?!(?:UTF|ISO|SHA|WCAG|AES|HTTP|RFC|IE|TLS|SEV|SOC|PCI)-)[A-Z][A-Z\d]{1,9}-\d+(?![\p{L}\p{N}-])|(?<![\p{L}\p{N}&#])#\d+(?![\p{L}\p{N}])/u;
const THIS_ONE = whole(
  'this (?:story|ticket|feature|bug|screen|page|sprint)|(?:story|ticket|bug) \\d+',
);
const ONE_PART = whole(
  'the (?:(?!(?:every|each|all|any|with) )[^\\s.,;:]+ ){1,3}(?:button|field|dropdown|checkbox|tab)',
);
const AS_A = /^as an? .*?(?<!\p{L})i (?:want|can|need)(?!\p{L})/iu;

function storyWord({ check }) {
  const text = tidy(check);
  const [first] = [TICKET, THIS_ONE, ONE_PART, AS_A]
    .map((pattern) => pattern.exec(text))
    .filter(Boolean)
    .sort((a, b) => a.index - b.index);
  return first?.[0] ?? '';
}

// R10.
const isNobody = onlyWords([
  'everyone',
  'everybody',
  'anyone',
  'anybody',
  'someone',
  'somebody',
  'whoever',
  'all',
  'all of us',
  'we',
  'us',
  'the team',
  'team',
  'the whole team',
  'whole team',
  'everyone on the team',
  'anyone on the team',
  'all team members',
  'all developers',
  'any developer',
  'nobody',
  'no one',
  'none',
  'n/a',
  'tbd',
  '?',
  '-',
]);

// [{ id, word }], also when there is a reason. word: as it was typed.
export const findingsOf = (check) =>
  [
    { id: 'vague', word: vagueWord(check) },
    { id: 'story', word: storyWord(check) },
    { id: 'nobody', word: isNobody(check.who) ? check.who.trim() : '' },
  ].filter(({ word }) => word);

export const has = (check, id) =>
  findingsOf(check).some((finding) => finding.id === id);

const LINES = {
  vague: 'means something different to everyone.',
  story: "sounds like it's about one story.",
  nobody: "doesn't name one role.",
};
export const linesOf = (check) =>
  findingsOf(check).map(({ id, word }) => `"${word}" ${LINES[id]}`);

const NAMES = {
  vague: 'Not a yes or no',
  story: 'For one story',
  nobody: 'Nobody in particular',
};
// For the exports.
export const foundWords = (check) =>
  findingsOf(check)
    .map(({ id }) => NAMES[id])
    .join('; ');
