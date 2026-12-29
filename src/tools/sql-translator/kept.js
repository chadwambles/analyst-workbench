// The answers of the last few times, so that the list, the counts and the screen work
// each of them out once. The list asks about every translation, so there has to be room
// for all of those.
const MOST_KEPT = 1000;

// work(key) is only asked for what isn't kept.
export function keeper(most = MOST_KEPT) {
  const kept = new Map();
  return (key, work) => {
    const found = kept.get(key) ?? work();
    kept.delete(key);
    kept.set(key, found);
    if (kept.size > most) kept.delete(kept.keys().next().value);
    return found;
  };
}
