import { useEffect, useState } from 'react';

// Text in a drawing, on the screen and in a picture. A drawing is a list of
// shapes, from the back to the front, with the names of tokens as colors:
//   { type: 'box', x, y, width, height, radius, fill, line }
//   { type: 'shape', points: [[x, y]], fill, line }
//   { type: 'line', points, data }
//   { type: 'dot', x, y, radius, fill, data }
//   { type: 'group', shapes, data }
//   { type: 'text', x, y, text, isBold, align }, where y is the line it stands on
//     and align is start, middle or end
// data: { [name]: value }, for data- attributes on the screen. Tests look for them.

export const FONT_SIZE = 14;

export const token = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--${name}`);

export const fontFor = (isBold, size = FONT_SIZE) =>
  `${isBold ? 600 : 400} ${size}px ${token('font-body')}`;

// Text in lines of at most width. A word that is too long is broken. measure
// gives the width of a text.
export function wrap(text, width, measure) {
  const lines = [];
  let line = '';
  const push = () => {
    if (line) lines.push(line);
    line = '';
  };
  for (const word of text.trim().split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (measure(longer) <= width) {
      line = longer;
      continue;
    }
    push();
    for (const letter of word) {
      if (line && measure(line + letter) > width) push();
      line += letter;
    }
  }
  push();
  return lines;
}

// Gives each line that runs up or down a number, so that two that are side by
// side never have the same one. lines: [{ top, bottom }].
export function numberTracks(lines) {
  const taken = [];
  const byLength = [...lines].sort(
    (a, b) => a.bottom - a.top - (b.bottom - b.top),
  );
  for (const line of byLength) {
    const isFree = (track) =>
      track.every(({ top, bottom }) => line.top > bottom || line.bottom < top);
    let number = taken.findIndex(isFree);
    if (number === -1) number = taken.push([]) - 1;
    taken[number].push(line);
    line.track = number;
  }
  return taken.length;
}

const HEAD = 7; // The size of an arrow's head.

// A line with a head at its end. The last part runs down, or to a side.
export function arrowShapes(points, data) {
  const [x, y] = points.at(-1);
  const [fromX, fromY] = points.at(-2);
  // One step back along the line, and one across it.
  const back = [Math.sign(fromX - x), Math.sign(fromY - y)];
  const at = (along, across) => [
    x + back[0] * along + back[1] * across,
    y + back[1] * along + back[0] * across,
  ];
  return [
    { type: 'line', points: [...points.slice(0, -1), at(HEAD, 0)], data },
    {
      type: 'shape',
      points: [[x, y], at(HEAD * 1.3, HEAD * 0.7), at(HEAD * 1.3, -HEAD * 0.7)],
      fill: 'ink',
    },
  ];
}

let context = null;
let widths = new Map();

// The width of a text at FONT_SIZE.
export const measureText = (text, isBold = false) =>
  widthOf(text, isBold, 'auto');
// The same, for a drawing that has text in other sizes too. On Linux, a browser may round
// each letter to a whole pixel, and then a width can't be scaled. The text itself needs
// text-rendering: geometricPrecision.
export const measureExactly = (text, isBold = false) =>
  widthOf(text, isBold, 'geometricPrecision');
function widthOf(text, isBold, rendering) {
  const key = `${rendering}${isBold ? 'b' : ' '}${text}`;
  if (!widths.has(key)) {
    context ??= document.createElement('canvas').getContext('2d');
    context.font = fontFor(isBold);
    context.textRendering = rendering;
    // Typing makes new texts all the time.
    if (widths.size > 20_000) widths = new Map();
    widths.set(key, context.measureText(text).width);
  }
  return widths.get(key);
}

// Resolves when the font is there to measure and draw this text with. The letters
// of some languages are in a file of their own, which loads when it is needed.
// fonts: such as the ones fontFor gives.
export async function loadFont(text, fonts = [fontFor(true), fontFor(false)]) {
  try {
    await Promise.all(fonts.map((font) => document.fonts.load(font, text)));
  } catch {
    // The device's own font is used, on the screen too.
  }
  widths = new Map();
}

// Draws again each time more of the font is there. Until then, text is measured in
// another one.
export function useFont() {
  const [times, setTimes] = useState(0);
  useEffect(() => {
    const handleLoaded = () => {
      widths = new Map();
      setTimes((times) => times + 1);
    };
    document.fonts.addEventListener('loadingdone', handleLoaded);
    // It may have been there before anyone listened.
    document.fonts.ready.then(handleLoaded);
    return () =>
      document.fonts.removeEventListener('loadingdone', handleLoaded);
  }, []);
  return times;
}
