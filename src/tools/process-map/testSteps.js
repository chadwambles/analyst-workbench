import { newStep } from './logic.js';

// Short steps for the tests. "Name | who | next | if no", where a number is a step counted from 1.
export const stepsOf = (...lines) =>
  lines.map((line, index) => {
    const [name, who = '', next = 'next', ifNo = ''] = line.split('|');
    const place = (text) => (/^\d+$/.test(text) ? `s${text}` : text);
    return newStep(`s${index + 1}`, {
      name,
      who,
      next: next === '-' ? '' : place(next),
      ifNo: place(ifNo),
    });
  });
