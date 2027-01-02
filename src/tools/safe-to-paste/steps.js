// What the bar at the bottom says once there is a text: rule R4 in specs/safe-to-paste.md.
import { cutText } from '../../lib/cutText.js';
import { countOf } from '../../lib/sheet/gaps.js';
import * as lists from './logic.js';
import {
  hasChangedSince,
  joinable,
  putBack,
  valuesOf,
  wasCopied,
} from './session.js';
import { KINDS, staysHidden } from './words.js';

const MOST = 40;
const short = (text) => {
  const line = text.replace(/\s+/g, ' ');
  return line.length > MOST ? `${cutText(line, MOST)}...` : line;
};
// What a value is called where others can read along. A key or a link with one is never named.
export const calledOf = (value) =>
  staysHidden(value) || value.kind === 'link'
    ? `the ${KINDS[value.kind][1]}`
    : `"${short(value.text)}"`;
export const openIn = (session) =>
  valuesOf(session).filter(({ choice }) => choice === '');

// The first value that may be the same person as another one, and gets another word.
function maybeSame(session) {
  const replaced = valuesOf(session).filter(
    ({ choice }) => choice === 'replace',
  );
  const has = (key) => replaced.some((value) => value.key === key);
  const pair = joinable(session).find((keys) => keys.every(has));
  return pair && replaced.find(({ key }) => key === pair[0]);
}

// answer: what stands in the box of "Put them back".
export function nextStep(item, session, answer) {
  const isEmpty = session.text.trim() === '';
  const [first] = openIn(session);
  if (first)
    return {
      message: `Choose what to do with ${calledOf(first)}.`,
      action: `Go to ${calledOf(first)}`,
      goTo: { place: first.key, marks: [first.places[0]] },
    };
  const toCopy = { action: 'Go to the text to copy', goTo: { place: 'copy' } };
  const same = !isEmpty && !wasCopied(session) && maybeSame(session);
  if (same)
    return {
      message:
        'Some names may be one person. Look at them first, or copy the text.',
      action: `Go to ${calledOf(same)}`,
      goTo: { place: same.key, marks: [same.places[0]] },
    };
  if (!isEmpty && !wasCopied(session))
    return { message: 'Copy the text. Read it once first.', ...toCopy };
  if (!isEmpty && hasChangedSince(session))
    return {
      message: 'You changed something after copying. Copy the text again.',
      ...toCopy,
    };
  if (!isEmpty && answer.trim() === '')
    return {
      message: 'When the AI has answered, put the real values back here.',
      action: 'Go to "Put them back"',
      goTo: { place: 'back' },
    };
  const isBack =
    answer.trim() !== '' && Object.keys(session.meanings).length > 0;
  const waiting = isBack ? putBack(session, answer).unsure.length : 0;
  if (waiting > 0)
    return {
      message: `${waiting === 1 ? '1 word is' : `${waiting} words are`} not put back yet.`,
      action: 'Go to what was not put back',
      goTo: { place: 'not-back' },
    };
  return lists.nextStep(item);
}

export function counts(item, session) {
  if (session.text.trim() === '') return lists.counts(item);
  const count = (one) =>
    valuesOf(session).filter(({ choice }) => choice === one).length;
  return [
    countOf('replaced', count('replace'), 'replaced', 'replaced'),
    countOf('left', count('leave'), 'left', 'left'),
    countOf('open', count(''), 'to choose', 'to choose'),
  ];
}
