// Columns and cells of a sheet, by their letters.
export const MOST_COLUMNS = 16384;
export const MOST_ROWS = 1048576;

// 0 is A, 25 is Z and 26 is AA.
export function letterOf(index) {
  let letters = '';
  for (let left = index + 1; left > 0; left = Math.floor((left - 1) / 26))
    letters = String.fromCharCode(65 + ((left - 1) % 26)) + letters;
  return letters;
}
export const indexOf = (letters) =>
  [...letters.toUpperCase()].reduce(
    (sum, letter) => sum * 26 + letter.charCodeAt(0) - 64,
    0,
  ) - 1;

// { column, row } of the address of one cell, or null. column counts from 0.
export function cellOf(text) {
  const [, letters, digits] =
    /^([a-z]{1,3})([1-9]\d{0,6})$/i.exec(text.trim()) ?? [];
  if (!letters) return null;
  const [column, row] = [indexOf(letters), Number(digits)];
  return column < MOST_COLUMNS && row <= MOST_ROWS ? { column, row } : null;
}
export const isCell = (text) => cellOf(text) !== null;
