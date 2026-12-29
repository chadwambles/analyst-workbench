// Ways to say the same thing in another order, such as "planned stops excluded" and
// "30 minutes or less". It puts the parts in the order that read.js expects.

const PASSED = ['thing', 'noise', 'glue', 'unknown'];
const isBreak = (chunk) => !chunk || (chunk.kind === 'and' && chunk.isComma);

// Puts chunk where place is now.
function moved(chunks, chunk, place) {
  const next = chunks.filter((one) => one !== chunk);
  next.splice(next.indexOf(place), 0, { ...chunk, at: place.at - 0.5 });
  return next;
}

export function arranged(chunks) {
  let all = inName(numbered(chunks));
  for (const chunk of all) {
    if (chunk.kind === 'leave') all = left(all, chunk);
    else if (chunk.kind === 'excluded') all = excluded(all, chunk);
    else if (chunk.kind === 'else') all = nothingElse(all, chunk);
  }
  return all;
}

// "With lamp in the name" is "with a name containing lamp".
function inName(chunks) {
  const all = [...chunks];
  for (let index = 1; index < all.length - 2; index += 1) {
    const [lead, what, link] = all.slice(index - 1, index + 2);
    const isIt =
      /^(?:with|have|has|having)$/i.test(lead.text) &&
      what.kind === 'unknown' &&
      /^in$/i.test(link.text);
    let to = index + 2;
    while (/^(?:the|its|their)$/i.test(all[to]?.text ?? '')) to += 1;
    const column = all[to];
    const isText =
      column?.kind === 'thing' &&
      column.meanings.every(
        (one) => one.kind === 'column' && one.column.type === 'text',
      );
    if (!isIt || !isText) continue;
    all.splice(
      index,
      to - index + 1,
      { ...column, at: what.at - 0.4 },
      { ...link, kind: 'like', how: 'in', at: what.at - 0.2 },
      what,
      ...all.slice(index + 2, to),
    );
  }
  return all;
}

// "30 minutes or less" is "at most 30 minutes".
function numbered(chunks) {
  const all = [...chunks];
  for (let index = 0; index < all.length - 2; index += 1) {
    const [number, thing, more] = all.slice(index, index + 3);
    const isIt =
      number.kind === 'number' &&
      thing.kind === 'thing' &&
      more.kind === 'more';
    if (!isIt) continue;
    all[index] = { ...number, kind: 'cmp', op: more.op, a: number.number };
    all[index + 2] = { ...more, kind: 'glue' };
  }
  // On its own it says nothing yet.
  return all.map((one) =>
    one.kind === 'more' ? { ...one, kind: 'unknown', value: one.text } : one,
  );
}

const asUnknown = (all, chunk) =>
  all.map((one) =>
    one === chunk ? { ...one, kind: 'unknown', value: one.text } : one,
  );

// "Leave the cancelled ones out"
function left(all, chunk) {
  const at = all.indexOf(chunk);
  const out = all.findIndex(
    ({ text }, index) =>
      index > at && index < at + 6 && text.toLowerCase() === 'out',
  );
  if (
    out === -1 ||
    !all.slice(at + 1, out).every(({ kind }) => PASSED.includes(kind))
  )
    return asUnknown(all, chunk);
  return all.map((one, index) => {
    if (index === out) return { ...one, kind: 'glue' };
    return one === chunk ? { ...one, kind: 'neg', says: 'excluding' } : one;
  });
}

// "..., planned stops excluded"
function excluded(all, chunk) {
  const at = all.indexOf(chunk);
  let start = at;
  while (start > 0 && PASSED.includes(all[start - 1].kind)) start -= 1;
  // Without a comma, nobody can tell where it starts.
  if (start === at || start === 0 || !isBreak(all[start - 1]))
    return asUnknown(all, chunk);
  return moved(all, chunk, all[start]).map((one) =>
    one.kind === 'excluded' && one.text === chunk.text
      ? { ...one, kind: 'neg', says: 'excluding' }
      : one,
  );
}

// "Made in hall A and nowhere else" is "only made in hall A".
function nothingElse(all, chunk) {
  const at = all.indexOf(chunk);
  const isValue = ({ meanings = [] }) =>
    meanings.length > 0 && meanings.every(({ kind }) => kind === 'value');
  const link = all[at - 1];
  const value = all[at - 2];
  if (link?.kind !== 'and' || !value || !isValue(value))
    return asUnknown(all, chunk);
  const columns = value.meanings.map(({ column }) => column);
  const isBeside = (all[at - 3]?.meanings ?? []).some(({ column }) =>
    columns.includes(column),
  );
  const place = all[isBeside ? at - 3 : at - 2];
  return moved(
    all.map((one) => (one === link ? { ...one, kind: 'glue' } : one)),
    chunk,
    place,
  ).map((one) =>
    one.kind === 'else' && one.text === chunk.text
      ? { ...one, kind: 'only' }
      : one,
  );
}
