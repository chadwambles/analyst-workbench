// Where the work goes, worked out from the list of steps. Rules R3, R5 and R8 in
// specs/process-map.md. A place is the index of a step. The end comes right after
// the last step, so its place is the number of steps.

export const NEXT = 'next'; // The step below, whichever one that is.
export const END = 'end';
export const NOBODY = 'Nobody yet';

export const isFilled = (text) => text.trim() !== '';

// R3. Also with the question marks of Chinese, Japanese and Arabic.
export const isQuestion = ({ name }) => /[?\uFF1F\u061F]\s*$/.test(name);

// The place that a step goes to, or null while nothing is chosen. part: next or
// ifNo.
export function placeOf(steps, index, part) {
  const value = steps[index][part];
  if (value === NEXT) return index + 1;
  if (value === END) return steps.length;
  const place = steps.findIndex(({ id }) => id === value);
  return place === -1 ? null : place;
}

// R5. The arrows between steps, as [{ from, to, answer }]. An answer is empty
// for a step that is not a question.
export const listArrows = (steps) =>
  steps.flatMap((step, from) => {
    const asks = isQuestion(step);
    return [
      {
        from,
        to: placeOf(steps, from, 'next'),
        answer: asks ? 'Yes' : '',
      },
      asks && { from, to: placeOf(steps, from, 'ifNo'), answer: 'No' },
    ].filter((arrow) => arrow && arrow.to !== null);
  });

const laneKey = (who) => who.trim().replace(/\s+/g, ' ').toLowerCase();

// R5. The lanes as { lanes, laneOf }. lanes: their names from left to right.
// laneOf: the lane of each step. hasNobody: whether the last lane is for steps
// that nobody does yet.
export function listLanes(steps) {
  const keys = steps.map(({ who }) => laneKey(who));
  const found = [...new Set(keys.filter(Boolean))];
  const hasNobody = keys.includes('');
  const names = found.map((key) =>
    steps[keys.indexOf(key)].who.trim().replace(/\s+/g, ' '),
  );
  return {
    lanes: hasNobody ? [...names, NOBODY] : names,
    laneOf: keys.map((key) => (key ? found.indexOf(key) : found.length)),
    hasNobody,
  };
}

// R8. Two answers that go to the same step are one handoff.
export function countHandoffs(steps) {
  const { laneOf } = listLanes(steps);
  const isDone = (place) => isFilled(steps[place].who);
  const crossing = listArrows(steps).filter(
    ({ from, to }) =>
      to < steps.length &&
      isDone(from) &&
      isDone(to) &&
      laneOf[from] !== laneOf[to],
  );
  return new Set(crossing.map(({ from, to }) => `${from} ${to}`)).size;
}

// The steps that the arrows get to from the first one, in the order in which
// they are reached.
export function listReached(steps) {
  const arrows = listArrows(steps);
  const reached = steps.length > 0 ? [0] : [];
  for (const place of reached) {
    for (const { from, to } of arrows) {
      if (from === place && to < steps.length && !reached.includes(to)) {
        reached.push(to);
      }
    }
  }
  return reached;
}

// The steps that a path to the end starts from, as a Set.
export function findEnding(steps) {
  const arrows = listArrows(steps);
  const ending = new Set([steps.length]);
  let before;
  do {
    before = ending.size;
    for (const { from, to } of arrows) if (ending.has(to)) ending.add(from);
  } while (ending.size > before);
  ending.delete(steps.length);
  return ending;
}
