// The words of a question, for the direction from words to SQL. Rule R13 in
// specs/sql-translator.md.

const NOT =
  /^(are|is|was|were|do|did|does|has|have|had|ca|can|could|wo|would|should)n['\u2019]?t$/;
const SHORT = {
  avg: 'average',
  hw: 'how',
  wich: 'which',
  num: 'number',
  nr: 'number',
  pls: 'please',
  plz: 'please',
  min: 'minimum',
  max: 'maximum',
  amt: 'amount',
  approx: 'about',
  thx: 'thanks',
  u: 'you',
  thru: 'through',
  diff: 'different',
  jan: 'january',
  feb: 'february',
  mar: 'march',
  apr: 'april',
  jun: 'june',
  jul: 'july',
  aug: 'august',
  sep: 'september',
  sept: 'september',
  oct: 'october',
  nov: 'november',
  dec: 'december',
  yr: 'year',
  yrs: 'years',
  mth: 'month',
  wk: 'week',
  wks: 'weeks',
  teh: 'the',
  hte: 'the',
  taht: 'that',
  whcih: 'which',
  wiht: 'with',
  hav: 'have',
  shwo: 'show',
  pleas: 'please',
  giv: 'give',
  adn: 'and',
};
const NUMBERS =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' ',
  );

const SHORT_S = ['was', 'has', 'his', 'its', 'yes', 'gas', 'bus', 'plus'];
const ODD = {
  spend: 'spent',
  spends: 'spent',
  people: 'person',
  children: 'child',
  men: 'man',
  women: 'woman',
  weigh: 'weight',
  weighs: 'weight',
  weighing: 'weight',
  weighed: 'weight',
};
// One form for a word and its plural.
export function stem(word) {
  if (ODD[word]) return ODD[word];
  if (word.length < 3 || SHORT_S.includes(word)) return word;
  if (/(?:ss|us|is)$/.test(word)) return word;
  if (/ies$/.test(word) && word.length > 4) return `${word.slice(0, -3)}y`;
  if (/(?:ss|x|zz|ch|sh)es$/.test(word)) return word.slice(0, -2);
  return word.replace(/s$/, '');
}

// [{ text, word, stem, at, end, number, isName }]. isName: it has a capital, so it may
// be a value. A comma is a token too.
export function tokensOf(question) {
  const all = [];
  const add = (text, word, at, end, more) =>
    all.push({ text, word, stem: stem(word), at, end, ...more });
  const FORM =
    /\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4}|(?<![^\s(,=<>])-?[$\u20ac\u00a3]?(?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:st|nd|rd|th|k)?\b|[$\u20ac\u00a3]?\d+(?:,\d{3})*(?:\.\d+)?(?:st|nd|rd|th|k)?\b|!=+|w\/o?(?![a-z])|[\p{L}][\p{L}\p{N}_]*(?:['\u2019][\p{L}]+)*['\u2019]?|[%#,;<>=]+|"[^"]*"|[^\s.?!:()-]/giu;
  for (const match of question.matchAll(FORM)) {
    const [text] = match;
    const at = match.index;
    const end = at + text.length;
    const word = text.toLowerCase().replace(/\u2019/g, "'");
    if (/^\d{4}-|\//.test(word) && /^\d/.test(word)) {
      add(text, word, at, end, { isDate: true });
    } else if (/^-?[$\u20ac\u00a3]?\.?\d/.test(word)) {
      const digits = word.replace(/[$\u20ac\u00a3,]|(?:st|nd|rd|th|k)$/g, '');
      const number = Number(digits) * (word.endsWith('k') ? 1000 : 1);
      // A longer one can't be kept as it is.
      if (digits.replace('.', '').length > 15) {
        add(text, word, at, end, {});
        continue;
      }
      add(text, word, at, end, {
        number,
        isPlace: /(?:st|nd|rd|th)$/.test(word),
      });
    } else if (text.startsWith('"')) {
      add(text.slice(1, -1), word.slice(1, -1), at, end, { isQuoted: true });
    } else if (/^[,;]/.test(word)) add(text, ',', at, end, {});
    else if (word === 'w/') add(text, 'with', at, end, {});
    else if (word === 'w/o') add(text, 'without', at, end, {});
    else if (NOT.test(word)) {
      const [, verb] = NOT.exec(word);
      const whole = { ca: 'can', wo: 'will' }[verb] ?? verb;
      add(text, whole, at, end, {});
      add(text, 'not', at, end, { isSame: true });
    } else if (word === 'cannot') {
      add(text, 'can', at, end, {});
      add(text, 'not', at, end, { isSame: true });
    } else if (/^(what|who|which|how|that|there|it)'?s$/.test(word)) {
      add(text, word.replace(/'?s$/, ''), at, end, {});
      add(text, 'is', at, end, { isSame: true });
    } else {
      // "90 min" is a time, and "min price" the lowest.
      const isTime = word === 'min' && all.at(-1)?.number !== undefined;
      const own = isTime
        ? 'minutes'
        : (SHORT[word] ?? word.replace(/'s$|'$/, ''));
      const number = NUMBERS.indexOf(own);
      add(text, own, at, end, {
        ...(number > -1 && { number }),
        isName: /^\p{Lu}/u.test(text),
      });
    }
  }
  return all;
}

// How many letters are wrong, missing, too many or have changed places, up to 3.
export function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const rows = [Array.from({ length: b.length + 1 }, (_, index) => index)];
  for (let i = 1; i <= a.length; i += 1) {
    rows.push([i]);
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let least = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + same,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        least = Math.min(least, rows[i - 2][j - 2] + 1);
      }
      rows[i][j] = least;
    }
  }
  return Math.min(3, rows[a.length][b.length]);
}

// Words that are right as they are, and say something. "Late" is no mistake for "date".
const RIGHT = new Set(
  'late early soon later earlier long short big small new old high low good bad own same both few many often rare rarely usually always almost nearly about around roughly too else more less some none half twice once never ever only even odd full free real true false main next near far fast slow hard easy open close closed together alone'.split(
    ' ',
  ),
);

// The known words that a word with a typing mistake can be, the nearest ones.
export function nearest(word, known) {
  if (RIGHT.has(word)) return [];
  const most = word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0;
  let best = [];
  let least = most + 1;
  for (const one of known) {
    if (
      one.length < Math.min(4, word.length) ||
      one.length < 3 ||
      Math.abs(one.length - word.length) > most
    )
      continue;
    if (one[0] !== word[0] && one[0] !== word[1]) continue;
    const far = distance(word, one);
    if (far < least) [best, least] = [[one], far];
    else if (far === least && far <= most) best.push(one);
  }
  return best;
}
