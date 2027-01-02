// A text as the rules look at it. Pages, PDFs and phones write a space, a dash or a digit
// with many signs, and hide signs that nobody sees. The place of every sign is kept, so what
// is found can be shown in the real text.

const INVISIBLE =
  /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
const DIGIT_ZEROS = [0x0660, 0x06f0, 0x0966];
const asOne = (text) =>
  text
    .replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ')
    .replace(/[\u2010-\u2013\u2212\ufe63]/g, '-')
    // Wide signs, as in Japanese text.
    .replace(/[\uff01-\uff5e]/g, (sign) =>
      String.fromCharCode(sign.charCodeAt(0) - 0xfee0),
    )
    .replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]/g, (sign) => {
      const code = sign.charCodeAt(0);
      return String(code - DIGIT_ZEROS.findLast((zero) => zero <= code));
    });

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
