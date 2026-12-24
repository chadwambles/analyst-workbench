// Small letters without accents, so that "Résumé" and "resume" are the same.
const plain = (text) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

// The tools that have every typed word in their name or description. Those with
// all of them in the name come first. Nothing typed finds nothing.
export function findTools(tools, typed) {
  const words = plain(typed).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const has = (text) => words.every((word) => plain(text).includes(word));
  const ready = tools.filter(({ available }) => available);
  const byName = ready.filter(({ name }) => has(name));
  const byDescription = ready.filter(
    (tool) => !byName.includes(tool) && has(`${tool.name} ${tool.description}`),
  );
  return [...byName, ...byDescription];
}
