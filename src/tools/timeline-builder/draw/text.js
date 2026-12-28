// Text in a drawing. Nothing here or in the other files of this folder but scene.js
// uses anything from elsewhere on the site: the downloaded web page has them too.

export const NARROW = 700; // Under this, time runs down.
export const NO_TITLE = 'No title';
export const MARK = 12; // How large the mark of a day is.
const MEASURED = 14; // The size that measure gives the width at.

// In pixels. line is the height of a line.
const SIZES = {
  title: { size: 14, line: 20, isBold: true },
  text: { size: 14, line: 20 },
  quiet: { size: 13, line: 18 },
  small: { size: 13, line: 18 },
  heading: { size: 16, line: 22, isBold: true },
  big: { size: 22, line: 28, isBold: true },
  page: { size: 16, line: 24 },
};
// On a phone.
const LARGER = {
  title: { size: 16, line: 22, isBold: true },
  text: { size: 16, line: 22 },
};
export const styleOf = (kind, isNarrow) =>
  (isNarrow && LARGER[kind]) || SIZES[kind];

// What a reader sees as one sign: a flag or a letter with its accents isn't cut in two.
export const signsOf = (text) =>
  typeof Intl === 'object' && Intl.Segmenter
    ? Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)
    : Array.from(text);

// The part of a word that fits. At least one letter, also when that is too wide.
function fitting(word, width, widthOf) {
  const letters = signsOf(word);
  let [least, most] = [1, letters.length];
  while (least < most) {
    const middle = Math.ceil((least + most) / 2);
    if (widthOf(letters.slice(0, middle).join('')) <= width) least = middle;
    else most = middle - 1;
  }
  return letters.slice(0, least).join('');
}

// The lines of a text that is wrapped to at most width. A word that is too long is broken.
export function wrapped(text, width, widthOf) {
  const lines = [];
  let open = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    const longer = open ? `${open} ${word}` : word;
    if (widthOf(longer) <= width) {
      open = longer;
      continue;
    }
    if (open) lines.push(open);
    while (widthOf(word) > width) {
      const part = fitting(word, width, widthOf);
      if (part === word) break;
      lines.push(part);
      word = word.slice(part.length);
    }
    open = word;
  }
  if (open || lines.length === 0) lines.push(open);
  return lines;
}

// A text of one kind at a place: { kind, x, y, width, height, lines }, wrapped to at
// most width.
export function put(kind, text, { x, y, width, measure, isNarrow }) {
  const { size, line, isBold = false } = styleOf(kind, isNarrow);
  const widthOf = (words) => (measure(words, isBold) * size) / MEASURED;
  const lines = wrapped(text, width, widthOf);
  const widest = Math.max(...lines.map(widthOf));
  // A little more, because a browser rounds.
  const own = Math.min(Math.ceil(widest) + 2, Math.max(width, widest));
  return { kind, x, y, width: own, height: lines.length * line, lines };
}

// Texts under each other: parts [{ kind, text, gap }]. Empty ones are left out.
// Returns { texts, bottom }.
export function stack(parts, { x, y, ...room }) {
  const texts = [];
  let bottom = y;
  for (const { kind, text, gap = 0 } of parts) {
    if (!text) continue;
    const one = put(kind, text, { x, y: bottom + gap, ...room });
    texts.push(one);
    bottom = one.y + one.height;
  }
  return { texts, bottom };
}

// Whether two boxes lie over each other.
export const isOver = (a, b) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

// The events of each lane, in the order of the lanes. Those without one come last.
export function inLanes({ lanes, events }) {
  const own = lanes.map((lane) => ({
    ...lane,
    events: events.filter((event) => event.lane === lane.id),
  }));
  const others = events.filter((event) => event.lane === '');
  return others.length > 0
    ? [...own, { id: '', name: 'No lane', color: '', events: others }]
    : own;
}
