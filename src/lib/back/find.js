// Finds the tools that fit what someone needs to do, in their own words. By written
// rules. Rule R5 in specs/easy-to-come-back.md.

export const MOST_FOUND = 5;

const NOT_COUNTED = new Set(
  `a about actually all am an and any anyone anything are as at be been but by can
  could did do does doing dont for from get gets getting give go going got had has
  have having he help her here him his how i id if ill im in into is it its ive just
  know let like lot make makes making many maybe me more much must my need needs no
  not now of off on one or our out please put really right said say says see she
  should so some someone something still sure take tell than that the their them
  then there these they thing things think this those to too try trying up us use
  using versus very vs want wants was way we well were what whats when where which who whos
  why will with without wont would you your`.split(/\s+/),
);

// Small letters, without accents and apostrophes. "A/B" and "e-mail" are one word.
export const plain = (text) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['\u2019`]/g, '')
    .replace(/\b(\w)[/&](\w)\b/g, '$1$2')
    .replace(/\b(e|re|co|pre|non)-(?=\w)/g, '$1');

// "Tables" and "table" are one word before anything else goes. Not "status".
const ONE_OF_THEM = [
  [/ies$/, 'y'],
  [/(?<=ss|sh|ch|x|z)es$/, ''],
  [/(?<![sui])s$/, ''],
];
const ENDINGS = [
  [/(?:izations?|isations?|iz(?:e|es|ed|ing|er|ers))$/, 'iz'],
  [/(?:ations?|ating|ated|ates?)$/, 'at'],
  [/(?:ings?|ed|er|ers|ment|ments|ly|able|e|es)$/, ''],
];

// The word without its ending, so "comparing" and "compare" are the same.
export function stemOf(typed) {
  if (typed.length < 4 || /\d/.test(typed)) return typed;
  const [end, one] = ONE_OF_THEM.find(([many]) => many.test(typed)) ?? [];
  const word = end ? typed.replace(end, one) : typed;
  for (const [end, other] of ENDINGS) {
    const stem = word.replace(end, other);
    if (stem !== word && stem.length >= 3) {
      // "planning" and "plan", "split" and "splitting".
      return stem.replace(/([bdgklmnprt])\1$/, '$1');
    }
  }
  return word;
}

const wordsIn = (text) => plain(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const counted = (words) => words.filter((word) => !NOT_COUNTED.has(word));

// Whether one letter is wrong, missing, too many or in the other order.
export function isAlmost(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let at = 0;
  while (at < a.length && a[at] === b[at]) at += 1;
  const rest = (text, from) => text.slice(from);
  if (a.length > b.length) return rest(a, at + 1) === rest(b, at);
  if (a.length < b.length) return rest(a, at) === rest(b, at + 1);
  return (
    rest(a, at + 1) === rest(b, at + 1) ||
    (a[at] === b[at + 1] &&
      a[at + 1] === b[at] &&
      rest(a, at + 2) === rest(b, at + 2))
  );
}

const NAME = 3;
const NEED = 2;
const ABOUT = 1;

// tools: [{ id, name, description }]. needs: { [id]: 'words, a few words' }. Returns
// what find reads, so that it is worked out once.
export function makeIndex(tools, needs) {
  const entries = tools.map((tool) => {
    const weights = new Map();
    const add = (words, weight) =>
      words.forEach((word) => {
        const stem = stemOf(word);
        weights.set(stem, Math.max(weight, weights.get(stem) ?? 0));
      });
    const groups = (needs[tool.id] ?? '')
      .split(',')
      .map((group) => counted(wordsIn(group)));
    add(counted(wordsIn(tool.description)), ABOUT);
    groups.forEach((group) => add(group, NEED));
    add(counted(wordsIn(tool.name)), NAME);
    return {
      tool,
      weights,
      name: plain(tool.name),
      phrases: (needs[tool.id] ?? '')
        .split(',')
        .map((group) => wordsIn(group).join(' ')),
      groups: groups
        .filter((group) => group.length > 1)
        .map((group) => [...new Set(group.map(stemOf))]),
    };
  });
  // A word that few tools have says more.
  const counts = new Map();
  for (const { weights } of entries) {
    for (const stem of weights.keys()) {
      counts.set(stem, (counts.get(stem) ?? 0) + 1);
    }
  }
  const rarity = new Map(
    [...counts].map(([stem, count]) => [
      stem,
      Math.log(1 + entries.length / count),
    ]),
  );
  // Every word as it was written, to find one with a letter wrong.
  const spellings = new Map();
  for (const { name, description, id } of tools) {
    for (const word of wordsIn(`${name} ${description} ${needs[id] ?? ''}`)) {
      if (word.length > 3) spellings.set(word, stemOf(word));
    }
  }
  return { entries, rarity, spellings };
}

// The stems that a typed word can stand for: itself, the start of a longer one while
// somebody is still typing, or one with a letter wrong.
function meantBy(word, isLast, { rarity, spellings }) {
  const stem = stemOf(word);
  if (rarity.has(stem)) return [[stem, 1]];
  const all = [...rarity.keys()];
  if (isLast && word.length >= 2) {
    const longer = all.filter((one) => one.startsWith(word));
    if (longer.length > 0) return longer.map((one) => [one, 0.9]);
  }
  if (word.length < 5) return [];
  const almost = [...spellings]
    .filter(([one, stem]) => rarity.has(stem) && isAlmost(one, word))
    .map(([, stem]) => stem);
  return [...new Set(almost)].map((one) => [one, 0.8]);
}

// How much of what was typed has to fit before a tool is shown.
const ENOUGH = 0.25;
// And how well, next to the best one.
const CLOSE = 0.4;

// Whether there is something to look for yet, and not only words such as "I need" or
// the first letter of one.
export function isSearch(typed) {
  const words = wordsIn(typed);
  // Such as an emoji.
  if (words.length === 0) return typed.trim() !== '';
  const isTyping = /[\p{L}\p{N}]$/u.test(typed);
  return counted(words).some(
    (word) => !isTyping || word !== words.at(-1) || word.length > 1,
  );
}

// The tools that fit, the best one first, and one that isn't ready after the others.
export function find(index, typed) {
  const query = wordsIn(typed).join(' ');
  const waits = ({ name, available }) =>
    Number(available === false && plain(name) !== query);
  // Only the order changes, so what is coming soon can still be found.
  return bestOf(index, typed).sort((a, b) => waits(a) - waits(b));
}

function bestOf(index, typed) {
  const { entries, rarity } = index;
  const all = wordsIn(typed);
  if (all.length === 0) return [];
  const query = all.join(' ');
  const inName = entries.filter(({ name }) =>
    all.every((word) => ` ${name}`.includes(` ${word}`)),
  );
  const words = [...new Set(counted(all))];
  // Such as "as is" and "to be", which are only small words.
  if (words.length === 0) {
    const isSaid = (phrase) =>
      phrase.includes(' ') && ` ${query} `.includes(` ${phrase} `);
    return [
      ...new Set([
        ...inName,
        ...entries.filter(({ phrases }) => phrases.some(isSaid)),
      ]),
    ]
      .slice(0, MOST_FOUND)
      .map(({ tool }) => tool);
  }
  // Less than a word that one tool has, because people type more than they need to.
  const unknown = 0.6 * Math.log(1 + entries.length);
  const meant = words.map((word) => meantBy(word, word === all.at(-1), index));
  const most = meant.reduce(
    (sum, stems) =>
      sum +
      (stems.length > 0
        ? Math.max(...stems.map(([stem]) => rarity.get(stem)))
        : unknown),
    0,
  );
  const scored = entries.map(({ tool, weights, groups, name, phrases }) => {
    let score = 0;
    let fits = 0;
    const found = new Set();
    for (const stems of meant) {
      let best = 0;
      let part = 0;
      for (const [stem, sureness] of stems) {
        if (!weights.has(stem)) continue;
        found.add(stem);
        const worth = rarity.get(stem) * sureness;
        best = Math.max(best, worth * weights.get(stem));
        part = Math.max(part, worth);
      }
      score += best;
      fits += part;
    }
    // Words that belong together say more than each by itself.
    for (const group of groups) {
      if (group.every((stem) => found.has(stem))) {
        score += group.reduce((sum, stem) => sum + rarity.get(stem), 0);
      }
    }
    // The one with exactly this name, then those with the words in their name or in
    // their needs, just as they were typed.
    const isSaid =
      inName.some((one) => one.tool === tool) || phrases.includes(query);
    const place = name === query ? 2 : Number(isSaid);
    return { tool, score, fits, place };
  });
  const best = Math.max(...scored.map(({ score }) => score));
  return scored
    .filter(
      ({ score, fits, place }) =>
        place > 0 ||
        (score > 0 && score >= best * CLOSE && fits >= most * ENOUGH),
    )
    .sort((a, b) => b.place - a.place || b.score - a.score)
    .slice(0, MOST_FOUND)
    .map(({ tool }) => tool);
}
