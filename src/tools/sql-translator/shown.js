// Small words about a line of the explanation, for the screen.
export const linesWords = ({ from, to }) =>
  from === to ? `Line ${from}` : `Lines ${from} to ${to}`;

const HOLE = /^I can't explain this part: `(.*)`$/s;
// The part of the query that can't be explained, or undefined.
export const holeOf = ({ text }) => HOLE.exec(text)?.[1];
