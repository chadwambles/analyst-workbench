// What the screen calls each kind.
import { KINDS } from './words.js';

// "Hide this too".
export const HIDE_KINDS = Object.entries({
  person: 'A person',
  company: 'A company',
  project: 'A project',
  place: 'A place',
  other: 'Something else',
});
const capital = (words) => words[0].toUpperCase() + words.slice(1);
export const kindOf = ({ kind }) =>
  kind === 'own' ? 'Your word' : capital(KINDS[kind][1]);
