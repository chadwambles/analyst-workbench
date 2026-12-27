// R10 in specs/file-comparer.md: when two values are the same.

// Commas only between groups of three digits.
const NUMBER = /^(-?)(\d+|\d{1,3}(?:,\d{3})+)?(?:\.(\d*))?$/;

// As text, so that long numbers aren't rounded.
function plainNumber(text) {
  const [, minus, whole = '', part = ''] = NUMBER.exec(text) ?? [];
  if (whole + part === '') return text;
  const before = whole.replaceAll(',', '').replace(/^0+/, '') || '0';
  const after = part.replace(/0+$/, '');
  const number = after ? `${before}.${after}` : before;
  return number === '0' ? number : minus + number;
}

// Gives a function that writes a value so that two that are the same become the
// same text. letters and numbers: "differ" or "same".
export function plainWith({ letters, numbers }) {
  return (value) => {
    const text = value.trim();
    const cased = letters === 'same' ? text.toLowerCase() : text;
    return numbers === 'same' ? plainNumber(cased) : cased;
  };
}

export function isSame(a, b, how) {
  const plain = plainWith(how);
  return plain(a) === plain(b);
}
