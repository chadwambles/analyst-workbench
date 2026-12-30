// How the check of the CSV masker reads a text: which letters are the same, and which
// words are in it. R12a in specs/csv-masker.md.

// The zero of each other set of digits, such as the Arabic ones.
const ZEROS = [
  0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6,
  0xd66, 0xe50, 0xed0, 0xf20, 0x1040, 0x17e0, 0x1810,
];
function toDigit(letter) {
  const code = letter.codePointAt(0);
  const zero = ZEROS.find((one) => code >= one && code < one + 10);
  return zero === undefined ? letter : String(code - zero);
}

// Letters that aren't another one with an accent on it.
const LETTERS = {
  ø: 'o',
  ł: 'l',
  đ: 'd',
  ð: 'd',
  æ: 'ae',
  œ: 'oe',
  þ: 'th',
  ß: 'ss',
  ı: 'i',
};

// Without accents, letter case, wide letters, or marks that nobody can see.
export const plain = (text) =>
  text
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}\u0640]/gu, '')
    .toUpperCase()
    .toLowerCase()
    .replace(/[øłđðæœþßı]/g, (letter) => LETTERS[letter])
    .replace(/[^\0-\x7F]/gu, toDigit);

// These are written without a space between the words, or with one word stuck to the
// next. So each letter counts as a word.
const JOINED =
  '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}\\p{Script=Thai}\\p{Script=Arabic}\\p{Script=Hebrew}';
const WORD = new RegExp(`[${JOINED}]|(?:(?![${JOINED}])[\\p{L}\\p{N}])+`, 'gu');
export const wordsIn = (text) => plain(text).match(WORD) ?? [];
const IS_JOINED = new RegExp(`[${JOINED}]`, 'u');
export const isJoined = (word) => IS_JOINED.test(word);

// Some programs save the number 4823917 as "4823917.0". "6789.00" is an
// amount.
export const withoutPoint = (text) => text.replace(/^(\s*\d+)\.0\s*$/, '$1');

// "okonkwoScore" is also two words. For headings.
export const spaced = (heading) =>
  heading.replace(/(\p{Ll}|\d)(\p{Lu})/gu, '$1 $2');

const TOKEN = new RegExp(
  `[${JOINED}][\\p{M}\\p{Cf}\\u0640]*|(?:(?![${JOINED}])[\\p{L}\\p{N}\\p{M}\\p{Cf}])+`,
  'gu',
);
// In a link, "%40" is an "@". It gives as many letters, so every place stays right.
const inLink = (text) =>
  text
    .replace(/%(?:2[0BCDEF]|3A|40|5F)/gi, '   ')
    // "Jos%C3%A9" is José. What is left of the place is a letter that nobody can see.
    .replace(/%[C-F][0-9A-F](?:%[89AB][0-9A-F]){1,3}/gi, (code) => {
      try {
        return decodeURIComponent(code).padEnd(code.length, '\u2060');
      } catch {
        return code;
      }
    });
// The words of a text with their place in it: [{ word, from, to }].
export const placesIn = (text) =>
  [...inLink(text).matchAll(TOKEN)].flatMap(({ 0: raw, index }) => {
    // "0111x22" is the end of a phone number with its extension.
    const [, digits, rest] =
      raw.match(/^(\d{4,})((?:x|ext)\d+\p{L}*)$/iu) ?? [];
    const placed = (piece, from) =>
      wordsIn(piece).map((word) => ({ word, from, to: from + piece.length }));
    return digits
      ? [...placed(digits, index), ...placed(rest, index + digits.length)]
      : placed(raw, index);
  });
