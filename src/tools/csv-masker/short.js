import { cutText } from '../../lib/cutText.js';

// A cell of a file can hold a whole page.
const MOST_LETTERS = 200;
export const short = (text) =>
  text.length > MOST_LETTERS ? `${cutText(text, MOST_LETTERS)}...` : text;
