// Sums that don't add up: finding 5 of rule R11 in specs/answer-checker.md. It only says
// something when it is certain which numbers belong together, and when no numbers within
// their rounding make the sum right.

// With one of these, the numbers may not be all of it, or not exact.
const NOT_SURE =
  /\b(?:including|includes?|such as|among|mostly|mainly|plus|before|after|tax|average|percentage points?|about|nearly|almost|around|roughly|approximately|circa|over|under|more than|less than|fewer than|at least|at most|up to|or more|or so|between|several|could (?:choose|pick)|more than one|excluding|except|without|minus|each|per|times|half|double)\b|[~\u2248<>]/i;
// With one of these the parts aren't simply added up to the total.
const NOT_ADDED =
  /\b(?:profit|loss|lost|net|income|kept|twice|both|discount|voucher|refund|off|balance|deposit|capped|maximum|won|of (?:them|those|whom))\b/i;
const MONTH =
  'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec';
const NUMBER =
  /(?<![\p{L}\p{N}.,:/-])([$\u20ac\u00a3]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?![\d:/]|[.,]\d|-\d)(?: ?(%|percent\b|per cent\b))?(?: (million|billion|thousand)\b)?(?!\p{L})/giu;
const SCALES = { thousand: 1e3, million: 1e6, billion: 1e9 };

// [{ value, half, isPercent, sign, scale, raw, from, to }], without years. half: how far it
// can be off.
function numbersIn(text) {
  const found = [];
  for (const match of text.matchAll(NUMBER)) {
    const [raw, sign, whole, part = '', percent, word] = match;
    const scale = SCALES[word?.toLowerCase()] ?? 1;
    const isYear =
      /^(?:1[5-9]|20)\d\d$/.test(whole) && !sign && !part && !percent && !word;
    if (isYear) continue;
    found.push({
      value: Number(whole.replaceAll(',', '') + part) * scale,
      half: (0.5 * scale) / 10 ** Math.max(0, part.length - 1),
      isPercent: Boolean(percent),
      sign,
      scale,
      word: word ?? '',
      // "1.250" is 1,250 in many countries.
      isEither: part.length === 4 && whole.length <= 3 && whole !== '0',
      raw: raw.trim(),
      from: match.index,
      to: match.index + raw.length,
    });
  }
  return found;
}

const SMALL = 1e-9;
const isApart = (least, most, otherLeast, otherMost) =>
  most < otherLeast - SMALL || least > otherMost + SMALL;

const plain = (value, digits = 2) =>
  value.toLocaleString('en-US', { maximumFractionDigits: digits });
// Like the number that the text says.
const like = ({ sign, scale, word, isPercent }, value) =>
  `${sign}${plain(value / scale, 6)}${isPercent ? '%' : ''}${word ? ` ${word}` : ''}`;
const short = (one) => like(one, one.value);
const listed = (all) =>
  `${all.slice(0, -1).map(short).join(', ')} and ${short(all.at(-1))}`;
const END = 'Is something missing, or is a number wrong?';

function sumOf(all, total) {
  // "120 people came: 70 by bus and 50 by car, which makes 120." says the total twice.
  const parts = all.filter(({ value }) => value !== total.value);
  if (parts.length < 2) return null;
  const isOneKind =
    new Set(
      [...parts, total].map(({ isPercent, sign }) => `${isPercent}${sign}`),
    ).size === 1;
  if (!isOneKind) return null;
  const add = (some, sign) =>
    some.reduce((sum, { value, half }) => sum + value + sign * half, 0);
  const isWrong = (some) =>
    isApart(
      add(some, -1),
      add(some, 1),
      total.value - total.half,
      total.value + total.half,
    );
  if (!isWrong(parts)) return null;
  // With one number less it is right, so that one may be something else.
  if (
    parts.length > 2 &&
    parts.some((_, out) => !isWrong(parts.filter((__, at) => at !== out)))
  )
    return null;
  const makes = like(total, add(parts, 0));
  const says = short(total);
  return {
    says,
    words: `${listed(parts)} make ${makes}, and ${total.isAll ? `all of it is ${says}` : `it says ${says}`}. ${END}`,
  };
}
const ALL = {
  value: 100,
  half: 0,
  isPercent: true,
  sign: '',
  scale: 1,
  word: '',
  isAll: true,
};

const UNITS =
  /^(?: |-)?(kg|kilos?|g|grams?|mg|km|m|meters?|metres?|cm|mm|miles?|ft|feet|inch(?:es)?|l|liters?|litres?|ml|lbs?|oz|seconds?|sec|min|minutes?|hours?|hrs?|days?|weeks?|months?|years?)\b/i;
const unitOf = (text, { to }) =>
  UNITS.exec(text.slice(to, to + 12))?.[1]
    .toLowerCase()
    .replace(/(?<=\w\w\w)s$/, '') ?? '';

// A row with one of these isn't added to the others.
const OTHER_ROW =
  /\b(?:sub-?total|of which|discount|refund|tax|vat|average|unique|net|balance|previous|minus|less|deposit|credit|voucher|won|drawn|lost)\b/i;
// What is under one of these isn't added up.
const OTHER_COLUMN =
  /\b(?:prices?|averages?|avg|rates?|unique|per|age|growth|shares?|scores?|median|rank|year)\b|%/i;
const IS_TOTAL =
  /^(?:\*\*|__)?(?:grand )?total(?: (?:costs?|amount|sum))?(?:\*\*|__)?\s*(?::|$)/i;
const EVERY = /\b(?:a|per|each|every) (?:year|month|week|day|hour)\b/i;
const MARK = /^\s*(?:[-*+\u2022]|\d{1,3}[.)])\s+/;
const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim());

// The sum of one column: rows of { label, text, isTotal }.
function inColumn(rows) {
  const all = rows.map(({ text, isTotal }) => {
    const numbers = numbersIn(text);
    const isPlain =
      numbers.length === 1 &&
      !numbers[0].isEither &&
      !/[-\u2212(][$\u20ac\u00a3]?\d/.test(text);
    return isPlain
      ? { isTotal, number: numbers[0], unit: unitOf(text, numbers[0]) }
      : null;
  });
  if (all.includes(null)) return null;
  if (new Set(all.map(({ unit }) => unit)).size > 1) return null;
  return sumOf(
    all.filter(({ isTotal }) => !isTotal).map(({ number }) => number),
    all.find(({ isTotal }) => isTotal).number,
  );
}
// The lines of a list or a table: [{ text, from }]. Null, or { says, words, from } with the
// place of the line that is called Total.
function inBlock(lines) {
  const whole = lines.map(({ text }) => text).join('\n');
  if (NOT_SURE.test(whole) || OTHER_ROW.test(whole) || EVERY.test(whole))
    return null;
  const isTable = lines[0].text.includes('|');
  const rows = lines
    .filter(({ text }) => !/^[\s|:-]+$/.test(text))
    .map(({ text, from }) => {
      const cells = isTable
        ? cellsOf(text)
        : // "Food: $153", with or without a mark in front.
          (/^([^:]*:)(.*)$/.exec(text.replace(MARK, '')) ?? ['', '', '']).slice(
            1,
          );
      return { cells, from, isTotal: IS_TOTAL.test(cells[0]) };
    });
  // The headings of a table, or a line in front of a list.
  const first = rows[0];
  const isHeading = isTable || numbersIn(first.cells[1]).length === 0;
  const own = isHeading ? rows.slice(1) : rows;
  const at = own.findIndex(({ isTotal }) => isTotal);
  if (own.length < 3 || at !== own.length - 1) return null;
  for (let column = 1; column < own[at].cells.length; column += 1) {
    if (isTable && OTHER_COLUMN.test(first.cells[column] ?? '')) continue;
    const found = inColumn(
      own.map(({ cells, isTotal }) => ({ text: cells[column] ?? '', isTotal })),
    );
    if (found) return { ...found, from: own[at].from };
  }
  return null;
}
// Every list and table of an answer whose line Total is wrong: [{ says, words, from }].
export function wrongTotals(answer) {
  const found = [];
  let block = [];
  let from = 0;
  const end = () => {
    if (block.length > 2) {
      const wrong = inBlock(block);
      if (wrong) found.push(wrong);
    }
    block = [];
  };
  const lines = answer.split('\n').map((words) => {
    const line = { text: words.replace(/\r$/, ''), from };
    from += words.length + 1;
    return line;
  });
  lines.forEach((line, at) => {
    // An empty line in front of the total is often there.
    const next = lines[at + 1]?.text ?? '';
    if (line.text.trim() === '') {
      if (!IS_TOTAL.test(next.replace(MARK, ''))) end();
      return;
    }
    // A list in a list: the parts of a part count once.
    block.push(/^\s{2,}\S/.test(line.text) ? { ...line, text: 'less' } : line);
    // Of a row in a table only the first cell. At the top it is the heading of a column.
    const isRow = /^\s*\|/.test(line.text);
    const first = isRow ? cellsOf(line.text)[0] : line.text.replace(MARK, '');
    if (IS_TOTAL.test(first) && !(isRow && block.length === 1)) end();
  });
  end();
  return found;
}

// "12 of 48 visitors stayed, which is 30 percent."
function partOfWhole(text, numbers) {
  if (numbers.length !== 3) return null;
  const [part, whole, said] = numbers;
  if (part.isPercent || whole.isPercent || !said.isPercent) return null;
  if (
    !/^ (?:out )?of (?:the |all |all the |our |its )?$/i.test(
      text.slice(part.to, whole.from),
    )
  )
    return null;
  if (
    !/(?:,? (?:which|that) (?:is|was)|,? or|,? (?:so|i\.e\.,?)| \(|, ?| =) ?$/i.test(
      text.slice(whole.to, said.from),
    )
  )
    return null;
  // "(38% of the population)" and "15% don't know" are about something else.
  const after = text.slice(said.to);
  if (/^ of\b/i.test(after)) return null;
  if (text[said.from - 1] === '(' && !after.startsWith(')')) return null;
  const isBare = /^[^,]*,? $/.test(text.slice(whole.to, said.from));
  if (isBare && !/^(?:[.,;:!?)]|$)/.test(after)) return null;
  if (part.value > whole.value || whole.value - whole.half <= 0) return null;
  const least = ((part.value - part.half) / (whole.value + whole.half)) * 100;
  const most = ((part.value + part.half) / (whole.value - whole.half)) * 100;
  if (!isApart(least, most, said.value - said.half, said.value + said.half))
    return null;
  const real = plain(Math.round((part.value / whole.value) * 1000) / 10);
  return {
    says: short(said),
    words: `${short(part)} of ${short(whole)} is ${real}%, and it says ${short(said)}. ${END}`,
  };
}

const CHANGE =
  /\b(?:rose|rise|rises|risen|grew|grow|grown|growth|increased?|climbed|jumped|up|fell|falls?|fallen|dropped|drop|declined?|decreased?|down|shrank)\b/i;
// Between the numbers and their percentage stands nothing with a subject of its own.
const SAME_CHANGE =
  /^(?: \p{L}+)?(?:[,;] ?| \(|:| or| =)? ?(?:(?:or|that is|which is|i\.e\.,?|an?|up|down|by|of|another|whole|total|rise|fall|drop|increase|decrease|decline|growth|gain|reduction|jump|change)[ ]?)*[+\u2212-]?$/iu;
const BEFORE_CHANGE = /^(?:,| \w+,)? from $/i;
// "Sales rose from 200 to 250, a rise of 30 percent."
function change(text, numbers) {
  if (numbers.length !== 3 || !CHANGE.test(text)) return null;
  const said = numbers.find(({ isPercent }) => isPercent);
  const [start, end, ...more] = numbers.filter(({ isPercent }) => !isPercent);
  if (!said || !end || more.length > 0 || start.sign !== end.sign) return null;
  if (!/\bfrom $/i.test(text.slice(0, start.from))) return null;
  if (!/^(?: [\p{L}]+)? to $/iu.test(text.slice(start.to, end.from)))
    return null;
  if (start.value - start.half <= 0) return null;
  const isTied =
    said.from > end.to
      ? SAME_CHANGE.test(text.slice(end.to, said.from))
      : BEFORE_CHANGE.test(text.slice(said.to, start.from));
  if (
    !isTied ||
    /^ (?:of|a|an|each|every|more \p{L}+)\b/iu.test(text.slice(said.to))
  )
    return null;
  const isUp = end.value >= start.value;
  const sign = isUp ? 1 : -1;
  const least =
    (sign * (end.value - sign * end.half - start.value - sign * start.half)) /
    (start.value + sign * start.half);
  const most =
    (sign * (end.value + sign * end.half - start.value + sign * start.half)) /
    (start.value - sign * start.half);
  if (
    !isApart(
      Math.min(least, most) * 100,
      Math.max(least, most) * 100,
      said.value - said.half,
      said.value + said.half,
    )
  )
    return null;
  const real = Math.abs(end.value - start.value) / start.value;
  return {
    says: short(said),
    words: `From ${short(start)} to ${short(end)} is ${plain(Math.round(real * 1000) / 10)}% ${isUp ? 'more' : 'less'}, and it says ${short(said)}. ${END}`,
  };
}

// Something else than a part: "In 5 cities", "on 3 May", "room 40", "2 days".
const BEFORE =
  /\b(?:in|at|on|across|for|from|with|within|during|of|by|than|to|until|since|room|page|pages|version|bus|line|chapter|section|step|floor|no\.?|number|phase|week|day|year|age|aged|top)(?: (?:the|all|all the|these|those|our))? $/i;
// "Chapters 1, 2 and 3", "May 3 and 4": numbers that are a name and no amount.
const LABELED = new RegExp(
  `\\b(?:(?:${MONTH})\\.?|(?:flight|chapter|version|room|page|phase|line|bus|gate|floor|table|figure|platform|team|group|grade|class|level|unit|section|part|item|question|apartment|apt|track|lane|season|episode|volume|no|nr|number|step|day|week|year|python|java|windows)s?\\.?) \\d+(?:(?:, | and |, and | & | to |-)\\d+(?! (?!and\\b)\\p{L}+ (?:and|,)))*`,
  'giu',
);
const AFTER = new RegExp(
  `^(?:st|nd|rd|th)?(?: (?:${MONTH})\\b|(?: |-)(?:days?|hours?|minutes?|weeks?|months?|years?)\\b)`,
  'i',
);
function total(text, numbers) {
  if (NOT_ADDED.test(text)) return null;
  const labels = [...text.matchAll(LABELED)].map(({ 0: all, index }) => [
    index,
    index + all.length,
  ]);
  // Two kilos and 500 grams.
  const units = new Set(
    numbers.map((one) => unitOf(text, one)).filter((unit) => unit !== ''),
  );
  if (units.size > 1) return null;
  const isMadeUp = /\b(?:made up of|consists? of)\b/i.exec(text);
  const hasAll =
    /\b(?:in total|together|altogether|adds? up to|added up to|the rest|total of)\b/i.test(
      text,
    );
  if (!isMadeUp && !hasAll) return null;
  const isOther = ({ from, to }) => {
    const before = text.slice(Math.max(0, from - 24), from);
    return (
      labels.some(([start, end]) => from >= start && to <= end) ||
      (BEFORE.test(before) &&
        !/\b(?:made up|consists?|total) of(?: the)? $/i.test(before)) ||
      AFTER.test(text.slice(to, to + 16))
    );
  };
  // The parts in percent make 100, also when the text doesn't say it.
  if (
    numbers.length > 2 &&
    numbers.every(({ isPercent }) => isPercent) &&
    (isMadeUp || /\bthe rest\b/i.test(text))
  )
    return numbers.some(isOther) ? null : sumOf(numbers, ALL);

  const isEnd = ({ from }) =>
    /\b(?:makes?|made|equals?|is|are|adds? up to|added up to|comes? to|total of) $/i.test(
      text.slice(Math.max(0, from - 24), from),
    );
  const isInTotal = ({ from, to }) =>
    /\b(?:in total|altogether),? $/i.test(
      text.slice(Math.max(0, from - 20), from),
    ) ||
    /^(?: [\p{L}'\u2019-]+){0,3},? (?:in total|altogether)\b/iu.test(
      text.slice(to, to + 60),
    );
  if (isMadeUp) {
    const whole = numbers.filter(({ to }) => to <= isMadeUp.index);
    const parts = numbers.filter(({ from }) => from > isMadeUp.index);
    return whole.length !== 1 || parts.some(isOther)
      ? null
      : sumOf(parts, whole[0]);
  }
  const last = numbers.at(-1);
  // A rise of 10% on a rise of 10% is 21%.
  const isOnTop = ({ isPercent, value }) => isPercent && value !== 100;
  const isChange = CHANGE.test(text.replace(/\badd(?:s|ed)? up\b/gi, ''));
  if (isChange && last && (isOnTop(last) || isOnTop(numbers[0]))) return null;
  if (last && (isEnd(last) || isInTotal(last))) {
    const parts = numbers.slice(0, -1);
    return parts.some(isOther) ? null : sumOf(parts, last);
  }
  const [first, ...parts] = numbers;
  if (first && isInTotal(first)) {
    const isNamed = /^[^.:;]*:/.test(text.slice(first.to, parts[0]?.from));
    return !isNamed || parts.some(isOther) ? null : sumOf(parts, first);
  }
  return null;
}

// Null, or { says, words }.
export function wrongSum(text) {
  // "Adds up to" says what the sum is. "Up to 80" says the most.
  const words = text.replace(/\b(add(?:s|ed)?) up to\b/gi, '$1 to');
  if (!/\d/.test(text) || NOT_SURE.test(words)) return null;
  const [inList] = wrongTotals(text);
  if (inList) return { says: inList.says, words: inList.words };
  for (const sentence of text.split(/(?<=[.!?]["')]?)\s+(?=\p{Lu})|\n/u)) {
    const numbers = numbersIn(sentence);
    if (numbers.length < 3 || numbers.length > 30) continue;
    if (numbers.some(({ isEither }) => isEither)) continue;
    const found =
      partOfWhole(sentence, numbers) ??
      change(sentence, numbers) ??
      total(sentence, numbers);
    if (found) return found;
  }
  return null;
}
