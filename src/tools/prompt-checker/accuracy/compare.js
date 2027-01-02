// What differs between the findings and what ai-checker expects, in words. Words are the
// same when one of them has the other in it.
const small = (words) => words.replace(/\s+/g, ' ').trim().toLowerCase();
const isSame = (one, other) =>
  other === '' ||
  small(one).includes(small(other)) ||
  small(other).includes(small(one));

export function differences(found, wanted) {
  const left = [...found];
  const missed = wanted.filter(({ finding, words }) => {
    const at = left.findIndex(
      (one) =>
        one.nr === finding &&
        [one, one.other].some((place) => place && isSame(place.words, words)),
    );
    if (at !== -1) left.splice(at, 1);
    return at === -1;
  });
  return [
    ...missed.map(({ finding, words }) => `missed ${finding}: ${words}`),
    ...left.map(({ nr, words }) => `untrue ${nr}: ${words.slice(0, 80)}`),
  ];
}
