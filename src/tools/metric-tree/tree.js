// The shape of a tree. Rules R4, R7 and R12 in specs/metric-tree.md.

// tree: one of the visitor's trees. Returns
//   { tops, main, partsOf, levelOf, levels, circle, left }
// tops: the parts that are part of nothing, from the first to the last
// main: the one of those that the tree is about: the first with parts under it
// partsOf(id): the parts right under that one
// levelOf(id): 1 for the top, or undefined in a circle and under one
// levels: how many there are
// circle: the ids of the parts that are, in the end, a part of themselves
// left: the numbers of the parts that can't be drawn
export function treeOf({ parts }) {
  const under = new Map(parts.map(({ id }) => [id, []]));
  for (const part of parts) under.get(part.parent)?.push(part);
  const partsOf = (id) => under.get(id);
  const tops = parts.filter(({ parent }) => !parent);

  const levelOf = new Map();
  let levels = 0;
  for (let row = tops; row.length > 0;) {
    levels += 1;
    for (const { id } of row) levelOf.set(id, levels);
    row = row.flatMap(({ id }) => partsOf(id));
  }

  const byId = new Map(parts.map((part) => [part.id, part]));
  const isInCircle = ({ id, parent }) => {
    const seen = new Set();
    let at = parent;
    while (at && at !== id && !seen.has(at)) {
      seen.add(at);
      at = byId.get(at).parent;
    }
    return at === id;
  };
  const lost = parts.filter(({ id }) => !levelOf.has(id));

  return {
    tops,
    main: tops.find(({ id }) => partsOf(id).length > 0) ?? tops[0],
    partsOf,
    levelOf: (id) => levelOf.get(id),
    levels,
    circle: new Set(lost.filter(isInCircle).map(({ id }) => id)),
    left: lost.map((part) => parts.indexOf(part) + 1),
  };
}
