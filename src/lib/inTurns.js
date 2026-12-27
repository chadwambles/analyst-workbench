// How long to work before the page gets a turn, in milliseconds.
const TURN = 30;

// Runs a generator to its end a bit at a time, so that the page never freezes.
// isWanted(): whether to go on. onTurn(value): gets what it yielded last. Gives
// what the generator returned, or null when it was stopped.
export async function inTurns(steps, isWanted, onTurn) {
  let step = { done: false };
  while (!step.done) {
    await new Promise((resolve) => setTimeout(resolve));
    if (!isWanted()) return null;
    const end = performance.now() + TURN;
    do step = steps.next();
    while (!step.done && performance.now() < end);
    if (!step.done) onTurn(step.value);
  }
  return step.value;
}
