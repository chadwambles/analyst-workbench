// What an item holds, as text to compare. Without its ids and the time it was
// changed, so work that was restored is the same as the work in the backup. A row
// that points to another is compared by the place of the row it points to. Rule R2
// in specs/easy-to-come-back.md.

const isObject = (value) => value !== null && typeof value === 'object';

// Every id in it, in the order they come.
function idsIn(value, ids = new Map()) {
  if (!isObject(value)) return ids;
  if (typeof value.id === 'string' && !ids.has(value.id)) {
    ids.set(value.id, ids.size);
  }
  Object.keys(value)
    .sort()
    .forEach((key) => idsIn(value[key], ids));
  return ids;
}

export function contentsOf(item) {
  const ids = idsIn(item);
  const place = (text) => (ids.has(text) ? { row: ids.get(text) } : text);
  const plain = (value) => {
    if (Array.isArray(value)) return value.map(plain);
    if (!isObject(value)) return place(value);
    return Object.keys(value)
      .filter((key) => key !== 'id' && key !== 'updatedAt')
      .sort()
      .map((key) => [place(key), plain(value[key])]);
  };
  return JSON.stringify(plain(item));
}
