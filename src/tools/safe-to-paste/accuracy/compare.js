// What differs between what the tool finds in a text and what ai-checker expects.
import { findAll } from '../find.js';

// In the files a "¦" is in each key, so that no scanner takes it for a real one.
export const readAll = (questions) =>
  JSON.parse(JSON.stringify(questions).replaceAll('\u00a6', ''));

const FORMS =
  'email phone card iban account ssn itin ip link privatekey password key own'.split(
    ' ',
  );

// Every place of these words, as a whole word.
function placesOf(text, words) {
  const places = [];
  for (
    let at = text.indexOf(words);
    at !== -1;
    at = text.indexOf(words, at + 1)
  ) {
    const isWhole =
      !/[\p{L}\p{N}]/u.test(text[at - 1] ?? '') &&
      !/[\p{L}\p{N}]/u.test(text[at + words.length] ?? '');
    if (isWhole) places.push({ from: at, to: at + words.length });
  }
  return places.length > 0
    ? places
    : [{ from: text.indexOf(words), to: text.indexOf(words) + words.length }];
}

// { missed: a form that nobody was told about, unsure: replaced was expected and it is a
// suggestion, untrue: something ordinary that was found, extra: found and not expected,
// names, namesFound }.
export function compare({ text, own, replace, suggest, names, alone }) {
  const found = findAll(
    text,
    own.map(({ word, kind }) => ({ word, kind })),
  );
  // Two next to each other can hide one value together, such as an own word in a name.
  const isCovered = ({ from, to }, isIn = () => true) => {
    for (let at = from; at < to; at += 1)
      if (
        !/\s/.test(text[at]) &&
        !found.some((one) => one.from <= at && at < one.to && isIn(one))
      )
        return false;
    return true;
  };
  const isFound = ({ value }, isIn) =>
    placesOf(text, value).some((place) => isCovered(place, isIn));
  const wanted = [...replace, ...suggest].filter(({ kind }) =>
    FORMS.includes(kind),
  );
  const said = ({ kind, value }) => `${kind} ${value}`;
  const expected = [
    ...[...replace, ...suggest].map(({ value }) => value),
    ...names,
  ].flatMap((value) => placesOf(text, value));
  const overlaps = (one, other) => one.from < other.to && other.from < one.to;
  return {
    missed: wanted.filter((one) => !isFound(one)).map(said),
    unsure: replace
      .filter((one) => isFound(one) && !isFound(one, ({ isSure }) => isSure))
      .map(said),
    otherMissed: suggest
      .filter((one) => !FORMS.includes(one.kind) && !isFound(one))
      .map(said),
    untrue: alone
      .filter((value) =>
        placesOf(text, value).some((place) =>
          found.some((one) => overlaps(one, place)),
        ),
      )
      .map(String),
    extra: found
      .filter((one) => !expected.some((place) => overlaps(one, place)))
      .map(({ kind, from, to }) => `${kind} ${text.slice(from, to)}`),
    names: names.length,
    namesMissed: names.filter((value) => !isFound({ value })),
  };
}
