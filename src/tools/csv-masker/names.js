// R12a in specs/csv-masker.md: what the parts of a hidden name are, and which usernames
// can be made from them.
import { EVERYDAY, NO_NAMES, SHARED } from './everyday.js';
import { isJoined, plain, spaced, wordsIn } from './plain.js';

export const TITLES = new Set(
  'dr mr mrs ms miss mx prof sir rev hon'.split(' '),
);
export const ENDS = new Set(
  'jr sr ii iii iv md phd esq rn dds cpa mba dvm'.split(' '),
);
// "Maria de la Cruz" and "Anna van der Berg".
const LINKS = new Set(
  'de del della der den di da das dos du la las les los von vom zu zur ter ten bin bint ibn abu el y e santa st'.split(
    ' ',
  ),
);
// These are names too, so they only link words in the middle: "Van Nguyen".
const LINKS_BETWEEN = new Set('al ben do le lo san van'.split(' '));
// Only from the start of a word, because a long cell would take seconds otherwise.
export const EMAIL =
  /(?<![^\s<>()[\]:;,"'\\])[^\s<>()[\]:;,"'\\]+@[^\s<>()[\]:;,"'\\]+/g;
// "Juan Carlos de la Cruz y Martinez" has seven.
const MOST_UNITS = 10;
// "O Brien" is also O'Brien, and "Mac Donald" is also MacDonald.
export const STARTS = new Set('o d l mc mac'.split(' '));
// What stands next to a number or an address, and is no name.
const LABELS = new Set(
  'home work mobile cell phone office fax ext tel telephone number no main direct card visa mastercard amex account id mrn ref order email mail'.split(
    ' ',
  ),
);

// "O'Brien" is one word, and "Garcia-Lopez" is one word and two.
const isWord = (text) => /^\p{L}+$/u.test(text);
const unitsIn = (text) =>
  text
    .replace(/(\p{L})['\u2019\u02BC`\u00B4](?=\p{L})/gu, '$1')
    .split(/[\s.\u00A0]+/)
    .map(wordsIn)
    .filter((words) => words.length > 0)
    .filter(
      (words) =>
        words.every(isWord) &&
        !(
          words.length === 1 &&
          [TITLES, ENDS, NO_NAMES].some((all) => all.has(words[0]))
        ),
    )
    .slice(0, MOST_UNITS);
const isLong = (words) => words.join('').length > 1;
const longOnes = (units) => units.filter(isLong).length;

const BRACKETS = /<[^>]*>|\([^)]*\)|\[[^\]]*\]/g;
const NEXT_ONE = /[\d;:|/&,]|\band\b/i;
// "Mary Okonkwo" of "Mary (Mimi) Okonkwo", as text. In "Ann Lee (VIP) Bo Yang (VIP)" two
// people stand next to each other, and in "Okonkwo, Mary (VIP) Pell, Ann" too.
export const acrossBrackets = (text) =>
  text.split('\n').flatMap((line) => {
    const sides = line
      .replace(EMAIL, ' ')
      .split(BRACKETS)
      .filter((side) => side.trim() !== '');
    return sides.slice(1).flatMap((next, at) => {
      const before = sides[at].split(NEXT_ONE);
      const after = next.split(NEXT_ONE);
      const both = [before.at(-1), after[0]];
      const [one, two] = both.map((side) => unitsIn(side).length);
      const isOne = one === 1 || two === 1 || sides.length === 2;
      const areTwo =
        sides[at].at(-both[0].length - 1) === ',' &&
        next[both[1].length] === ',';
      return isOne && !areTwo && one > 0 && two > 0
        ? [both.map((side) => side.trim()).join(' ')]
        : [];
    });
  });

// The names in a cell of a column with names, each as units: a unit is a list of words
// that belong together.
export function namesIn(text) {
  const inBrackets = [...text.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)].map(
    ([, round, square]) => unitsIn((round ?? square).replace(EMAIL, ' ')),
  );
  const outside = text
    .replace(BRACKETS, ' ')
    .replace(EMAIL, ' ')
    // Numbers stand next to a name, and never in one.
    .replace(
      /(?<![\p{L}\d])[+\d][\d\s().\-/\u2010-\u2013]*(?![\p{L}\d])/gu,
      ', ',
    );
  const names = [...inBrackets, ...acrossBrackets(text).map(unitsIn)].filter(
    (units) => longOnes(units) > 0,
  );
  const all = outside.split(/[;|\n/&]|\band\b/i);
  // "Okonkwo/Ifeoma" is one name too.
  const [, last, first] =
    outside.trim().match(/^([^\s/]+)\s?\/\s?([^\s/]+)$/) ?? [];
  const both = last ? [...unitsIn(first), ...unitsIn(last)] : [];
  if (both.length > 0 && !both.some((unit) => NOBODY.has(unit.join('')))) {
    names.push(both);
  }
  for (const [at, one] of all.entries()) {
    // "Ann and Raj Patel" are two people with one last name.
    const alone = unitsIn(one);
    const next = unitsIn(all[at + 1] ?? '');
    if (alone.length === 1 && isLong(alone[0]) && next.length > 1) {
      names.push([alone[0], next.at(-1)]);
    }
    // "Garcia Lopez, Maria: 212-555-0143" has one piece with a name.
    const pieces = one
      .split(/:|\s[-\u2013\u2014]\s|\s{3,}/)
      .filter((piece) => /\p{L}/u.test(piece));
    for (const piece of pieces) {
      const parts = piece
        .split(',')
        .map(unitsIn)
        .filter((units) => units.length > 0);
      const [first, second, ...rest] = parts;
      if (!first) continue;
      // "Okonkwo, Mary, Patel, Raj". "Patel" can also be all there is of a name.
      for (let at = 0; parts.length > 3 && at < parts.length - 1; at += 2) {
        const [last, own] = [parts[at], parts[at + 1]];
        if (last.length === 1 || own.length === 1)
          names.push([...own, ...last]);
      }
      if (second && longOnes(first) === 1 && first.length === 1) {
        // "Okonkwo, Mary".
        names.push([...second, ...first]);
        rest.forEach((units) => names.push(units));
      } else if (parts.length === 1 && pieces.length === 1) {
        names.push(first);
      } else {
        // "mum: Sunita, dad: Vikram". Also one word, because it can be a name.
        names.push(...parts.filter((units) => longOnes(units) > 0));
        // "Garcia Lopez, Maria". In "Ann Lee, Manager" the last word is no name, but
        // nobody can tell, so the visitor is asked about it.
        if (parts.length === 2 && pieces.length === 1) {
          names.push([...second, ...first]);
        }
      }
    }
  }
  return names;
}

const TITLED = /(?<!\p{L})(?:mr|mrs|ms|miss|mx|dr|prof)(?!\p{L})/iu;
// These stand in for a person, and are in other columns as well.
export const NOBODY = new Set(
  'unassigned tbd other others internal external admin administrator system guest vacant unknown various anonymous everyone nobody pending'.split(
    ' ',
  ),
);
// Two to four words with only letters, in a column that may have names. Also "J
// Thornbury" and "Mr Thornbury". text: where the units are from.
export const looksLikeNames = (units, text) =>
  longOnes(units) > (units.length > 1 || TITLED.test(text) ? 0 : 1) &&
  units.length <= 4 &&
  !units.some((words) => words.some((word) => LABELS.has(word)));

// "jwu" of Jenny Wu is only looked for as a whole cell.
const SHORT = 3;
const addUsername = (name, { usernames, shortNames }) => {
  if (name.length > SHORT) usernames.add(name);
  else if (name.length === SHORT) shortNames.add(name);
};

// What to look for: { words, usernames, shortNames, joined }. joined: names in a script without
// spaces, which are looked for letter by letter.
export function addNames(units, hidden) {
  const { words, usernames, joined } = hidden;
  // One unit is also each of its words, and "van der Berg" is also "vanderberg".
  const all = [];
  const doubles = [];
  let links = '';
  // "avdberg" of Anna van der Berg.
  let initials = '';
  for (const [at, unit] of units.entries()) {
    const whole = unit.join('');
    // "bzhang" of Bin Zhang, and "dvries" of De Vries.
    if (at === 0 && units.length === 2 && LINKS.has(whole)) {
      const last = units[1].join('');
      addUsername(whole[0] + last, hidden);
      addUsername(last + whole[0], hidden);
    }
    const isLink =
      (LINKS.has(whole) && at < units.length - 1) ||
      (LINKS_BETWEEN.has(whole) && at > 0 && at < units.length - 1);
    if (unit.length === 1 && isLink) {
      links += whole;
      initials += whole[0];
      continue;
    }
    if (isJoined(whole)) {
      if (whole.length >= 2) joined.add(whole);
      continue;
    }
    const forms = new Set([whole, ...unit.filter((word) => word.length > 1)]);
    for (const form of forms) if (form.length > 1) words.add(form);
    if (links) {
      forms.add(links + whole);
      forms.add(initials + whole);
      words.add(links + whole);
    }
    if (unit.length > 1) {
      doubles.push([all.length, unit.map((word) => word[0]).join('')]);
    }
    all.push([...forms]);
    links = '';
    initials = '';
  }
  // "jlmoreau" of Jean-Luc Moreau.
  for (const [at, letters] of doubles) {
    for (const [other, some] of all.entries()) {
      if (other === at) continue;
      for (const one of some) {
        addUsername(letters + one, hidden);
        addUsername(one + letters, hidden);
      }
    }
  }
  for (const [at, some] of all.entries()) {
    for (let next = at + 1; next < all.length; next += 1) {
      const middle =
        next - at === 2 && all[at + 1][0] ? ['', all[at + 1][0][0]] : [''];
      for (const a of some) {
        for (const b of all[next]) {
          for (const m of middle) {
            for (const name of [
              a[0] + m + b,
              b + a[0] + m,
              b[0] + m + a,
              a + m + b[0],
              m && a + m + b,
            ]) {
              if (name) addUsername(name, hidden);
            }
          }
        }
      }
    }
  }
  // "jgarcialopez" of José García López, and "mdasilvasantos" of Marta da Silva Santos.
  for (let at = 0; at < all.length - 1; at += 1) {
    for (const one of all[at]) {
      const both = one + all[at + 1][0];
      if (all.length > 2 && both.length > SHORT) usernames.add(both);
      for (const [other, [name]] of all.entries()) {
        if (other === at || other === at + 1) continue;
        addUsername(name[0] + both, hidden);
        addUsername(both + name[0], hidden);
      }
    }
  }
}

// The part of an email address before the "@".
export function addAddress(email, found) {
  const local = plain(email.split('@')[0]).replace(/\+.*$/, '');
  const parts = wordsIn(local);
  const whole = parts.join('').replace(/\d+$/, '');
  if (SHARED.has(whole) || parts.some((part) => SHARED.has(part))) return;
  const isName = parts.length === 1 && isWord(whole);
  if (isName && whole.length >= 8) found.oneWord.add(whole);
  if (isName && (whole.length < 5 || EVERYDAY.has(whole))) {
    if (whole.length > 1) found.words.add(whole);
  } else if (whole.length >= 3 && /\p{L}/u.test(whole)) {
    found.usernames.add(whole);
  }
  // "bo7" is too short without its number.
  if (parts.join('').length >= 3) found.usernames.add(parts.join(''));
  const letters = parts
    .map((part) => part.replace(/\d+$/, ''))
    .filter((part) => part.length > 0);
  if (!letters.every(isWord)) return;
  if (letters.length > 1) {
    if (letters.every((part) => part.length > 1)) {
      addNames(
        letters.map((part) => [part]),
        found,
      );
    } else {
      letters
        .filter((part) => part.length >= 4)
        .forEach((part) => found.words.add(part));
    }
  }
}

// The headings of a name that is in more columns: { part: 'first', rest: 'patient' }.
const PARTS = [
  [
    'first',
    /\b(?:(?:first|1st|given|fore|christian|preferred|f)(?: ?names?)?|fn|rufname|known as|prenoms?|nombres?|voornaam|vorname|fornamn|fornavn|imie)\b/,
  ],
  ['middle', /\b(?:middle|m)(?: ?(?:names?|initials?))?\b/],
  [
    'last',
    /\b(?:(?:last|family|sur|l|second|2nd)(?: ?names?)?|ln|(?:birth|maiden) names?|names? at birth|nom de (?:famille|naissance|jeune fille)|geburtsname|geboortenaam|apellidos?|achternaam|nachname|familienname|cognome|sobrenome|apelido|efternamn|efternavn|etternavn|nazwisko)\b/,
  ],
];
// The other part of a name, next to a heading that says which part it is.
const ONLY_NAME = /^(?:names?|nome?|naam|namn|navn)$/;
// "Forename(s)" is "Forename".
const asWords = (heading) =>
  plain(spaced(heading.replace(/\(s\)/gi, '')))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(f|m|l)(name)$/, '$1 $2');
export function partOfName(heading) {
  const words = asWords(heading);
  if (ONLY_NAME.test(words)) return { part: 'other', rest: '' };
  for (const [part, pattern] of PARTS) {
    if (!pattern.test(words)) continue;
    const rest = words
      .replace(pattern, ' ')
      .replace(/\bnames?\b/, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return { part, rest };
  }
  return null;
}
// "Legal first name" and "last_name_new" say nothing about whose name it is.
const OTHER_WORDS =
  /\b(?:legal|official|preferred|full|new|old|current|former|birth|maiden|original|updated|text|value|q?\d+)\b/g;
const MOST_LOOSE = 4;
// Lists of columns that make one name together, in the order first, middle, last.
export function nameGroups(columns) {
  const groups = new Map();
  const all = columns
    .map((column) => ({ column, ...partOfName(column.name) }))
    .filter(({ part }) => part)
    .map((own) => ({
      ...own,
      rest: own.rest.replace(OTHER_WORDS, ' ').replace(/\s+/g, ' ').trim(),
    }));
  const loose = [];
  for (const own of all) {
    if (!groups.has(own.rest)) groups.set(own.rest, {});
    const group = groups.get(own.rest);
    if (own.part === 'other' || group[own.part]) loose.push(own);
    else group[own.part] = own.column;
  }
  const whole = [];
  for (const { first, middle, last } of groups.values()) {
    if (first && last) whole.push([first, middle, last].filter(Boolean));
  }
  // "First name" and "Preferred name" both go with "Last name", and "Name" with
  // "Surname".
  const isWhole = ({ column }) => whole.some((group) => group.includes(column));
  loose.push(...all.filter((own) => !loose.includes(own) && !isWhole(own)));
  for (const one of loose.slice(0, MOST_LOOSE)) {
    const partners = all.filter(
      ({ part }) => part !== one.part && part !== 'middle',
    );
    const same = partners.filter(({ rest }) => rest === one.rest);
    // "Member first name" and "Last name", when nothing else goes with either.
    const others = (
      same.length > 0
        ? same
        : partners.filter(
            (other) => !isWhole(other) && (!other.rest || !one.rest),
          )
    ).slice(0, MOST_LOOSE);
    for (const other of others) {
      const isLast =
        one.part === 'last' || (one.part === 'other' && other.part === 'first');
      whole.push(
        isLast ? [other.column, one.column] : [one.column, other.column],
      );
    }
  }
  return whole.filter((group) =>
    group.some((column) => column.isHidden === true),
  );
}
