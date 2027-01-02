// A text as the rules look at it. Pages, PDFs and phones write a space, a dash or a digit
// with many signs, and hide signs that nobody sees. The place of every sign is kept, so what
// is found can be shown in the real text.

const INVISIBLE = /[\p{Default_Ignorable_Code_Point}\ufff9-\ufffb]/gu;
// In every script the ten digits stand in a row, and no two rows touch.
const IS_DIGIT = /\p{Nd}/u;
function digitOf(sign) {
  const code = sign.charCodeAt(0);
  let digit = 0;
  while (IS_DIGIT.test(String.fromCharCode(code - digit - 1))) digit += 1;
  return String(digit % 10);
}
const asOne = (text) =>
  text
    .replace(/[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, ' ')
    .replace(/[\u2010-\u2013\u2212\ufe63]/g, '-')
    // Wide signs, as in Japanese text.
    .replace(/[\uff01-\uff5e]/g, (sign) =>
      String.fromCharCode(sign.charCodeAt(0) - 0xfee0),
    )
    .replace(/(?![\d\u{10000}-\u{10ffff}])\p{Nd}/gu, digitOf);

// gone: what is taken out of the text, or what comes in its place, by its first sign.
function without(text, gone, instead = () => '') {
  const places = [];
  let clean = '';
  let at = 0;
  const keep = (to) => {
    for (let one = at; one < to; one += 1) places.push(one);
    clean += text.slice(at, to);
  };
  for (const { 0: words, index } of text.matchAll(gone)) {
    keep(index);
    const sign = instead(words);
    if (sign !== '') places.push(index);
    clean += sign;
    at = index + words.length;
  }
  if (at === 0) return { text, placeOf: (one) => one, endOf: (one) => one };
  keep(text.length);
  return {
    text: clean,
    placeOf: (one) => places[one],
    // What is hidden right after the last sign stays out.
    endOf: (one) => places[one - 1] + 1,
  };
}

// { text, placeOf, endOf }: where a place of the clean text is in the real one.
export const clean = (text) => {
  const own = without(text, INVISIBLE);
  return { ...own, text: asOne(own.text) };
};

export const ANY_DASH = /[-\u05be\u2010-\u2015\u2212\ufe58\ufe63]/g;
// The same with a long dash as an ordinary one. With spaces around it, it is a pause, and
// between two numbers it can be one too. So this is looked at next to the text as it is.
export const withLongDashes = (own) => ({
  ...own,
  text: own.text.replace(/(?<!\s)[\u05be\u2014\u2015\ufe58](?!\s)/g, '-'),
});

// The same without the marks of Markdown, with a coded "@", and with Chinese, Japanese and
// Korean letters as spaces, because those stand right beside a number. Only for what is
// made of digits, and for addresses.
const MARKS = /\*\*|\\(?=[._@+-])|&#0*64;|%40/g;
const BESIDE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
export const withoutMarks = (own) => {
  const plain = without(own.text, MARKS, (words) =>
    /^[&%]/.test(words) ? '@' : '',
  );
  return {
    text: plain.text.replace(BESIDE, (sign) => ' '.repeat(sign.length)),
    placeOf: (one) => own.placeOf(plain.placeOf(one)),
    endOf: (one) => own.endOf(plain.endOf(one)),
  };
};
