// A query as text and as lines, for the query checker and the SQL translator.
export const MOST_LINES = 500;
export const MOST_LETTERS = 5000;
const MOST_SPACES = 999;

// [{ text, indent }], however many. No text is no lines.
export function splitLines(text) {
  if (text === '') return [];
  return text.split(/\r\n|\r|\n/).map((line) => {
    const words = line.trim();
    const spaces = line
      .slice(0, line.length - line.trimStart().length)
      .replaceAll('\t', '    ').length;
    return {
      text: words,
      indent: words && spaces ? String(Math.min(spaces, MOST_SPACES)) : '',
    };
  });
}

// The same, or null when it is too much.
export function toLines(text) {
  const lines = splitLines(text);
  return lines.length > MOST_LINES ||
    lines.some((line) => line.text.length > MOST_LETTERS)
    ? null
    : lines;
}

const spacesOf = (indent) =>
  /^\d{1,3}$/.test(indent.trim()) ? Number(indent) : 0;
export const toText = (lines) =>
  lines
    .map(({ text, indent }) => ' '.repeat(spacesOf(indent)) + text)
    .join('\n');

// The query with this text, or null when it is too much. A line that stays keeps its
// id and its reason: first those that are the same from the top and from the bottom,
// then the ones in between with the same words, wherever they went.
// gone: lines with a reason that went away before, see goneFrom. null: these
// lines have no reasons.
export function withText(query, text, newId, gone = []) {
  const lines = toLines(text);
  if (!lines) return null;
  const old = query.lines;
  const isSame = (a, b) => a.text === b.text;
  const least = Math.min(old.length, lines.length);
  let top = 0;
  while (top < least && isSame(old[top], lines[top])) top += 1;
  let bottom = 0;
  while (
    bottom < least - top &&
    isSame(old.at(-1 - bottom), lines.at(-1 - bottom))
  ) {
    bottom += 1;
  }
  const left = old.slice(top, old.length - bottom);
  // One line that is being typed in keeps its id.
  const isOneLine = left.length === 1 && lines.length - top - bottom === 1;
  const keep = (line, before) => ({ ...before, ...line });
  return {
    ...query,
    lines: lines.map((line, index) => {
      if (index < top) return keep(line, old[index]);
      if (index >= lines.length - bottom) {
        return keep(line, old[old.length - (lines.length - index)]);
      }
      const place = left.findIndex((one) => one && isSame(one, line));
      if (place !== -1) {
        const [before] = left.splice(place, 1, null);
        return keep(line, before);
      }
      const id = isOneLine ? left[0].id : newId();
      if (!gone) return { id, ...line };
      const before = gone.find((one) => line.text && isSame(one, line));
      return { id, why: before?.why ?? '', ...line };
    }),
  };
}

// The lines whose reason went away with this change, or else those that went before and
// are still away. Whoever moves a line takes it out first, and then puts it back
// somewhere else. After that, or after another reason went, it is forgotten.
export function goneFrom(query, next, gone) {
  const kept = new Map(next.lines.map(({ id, why }) => [id, why]));
  const lost = query.lines.filter(({ id, why }) => why && kept.get(id) !== why);
  if (lost.length > 0) return lost;
  return gone.filter(
    ({ text, why }) =>
      !next.lines.some((line) => line.text === text && line.why === why),
  );
}
