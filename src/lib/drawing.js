import { useEffect, useState } from 'react';

// Text in a drawing, on the screen and in a picture. A drawing is a list of
// shapes, from the back to the front, with the names of tokens as colors:
//   { type: 'box', x, y, width, height, radius, fill, line }
//   { type: 'shape', points: [[x, y]], fill, line }
//   { type: 'line', points }
//   { type: 'text', x, y, text, isBold, align }, where y is the line it stands on
//     and align is start, middle or end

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

let context = null;
let widths = new Map();

// The width of a text at FONT_SIZE.
export function measureText(text, isBold = false) {
  const key = `${isBold ? 'b' : ' '}${text}`;
  if (!widths.has(key)) {
    context ??= document.createElement('canvas').getContext('2d');
    context.font = fontFor(isBold);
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
  const [, setTimes] = useState(0);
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
}
