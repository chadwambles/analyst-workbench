// Whether this site knows every part of an item. One with a part that came later is
// from a newer version of the site, and is not guessed at. Rule R2 in
// specs/easy-to-come-back.md.

const ALWAYS = ['id', 'title', 'updatedAt'];
const isObject = (value) => value !== null && typeof value === 'object';

// parts: the names of the item's own parts, as { own: [name], [name]: [name] }, where
// each other list has the names in a part that holds rows, or parts of its own.
export function isKnown(item, parts) {
  const allowed = [...ALWAYS, ...parts.own];
  return Object.entries(item).every(([name, value]) => {
    if (!allowed.includes(name)) return false;
    // One of these that isn't text is damaged, in any version.
    if (!isObject(value) || ALWAYS.includes(name)) return true;
    const inside = parts[name];
    if (!inside) return false;
    return [value]
      .flat()
      .every(
        (row) =>
          !isObject(row) ||
          Object.keys(row).every(
            (part) => part === 'id' || inside.includes(part),
          ),
      );
  });
}
