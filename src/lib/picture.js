import { fontFor, FONT_SIZE, loadFont, token, wrap } from './drawing.js';

// Turns a drawing into a PNG file. See drawing.js for the shapes.

const MARGIN = 24;
const TITLE_SIZE = 26;
const TITLE_LINE = 34;
const MIN_WIDTH = 360; // So a title has room above a small drawing.
const SCALE = 2; // So the picture stays sharp in a document.
// Some browsers can't make more than this, in all or along one side.
const MOST_PIXELS = 16_000_000;
const LONGEST_SIDE = 16_000;

// How much larger than on the screen a picture of this size can be at most.
export const mostScale = (width, height) =>
  Math.min(
    Math.sqrt(MOST_PIXELS / (width * height)),
    LONGEST_SIDE / Math.max(width, height),
  );
export const pictureScale = (width, height) =>
  Math.min(SCALE, mostScale(width, height));

// What a file about something with this title is called. Some characters can't be
// in the name of a file, and Windows keeps some names for itself.
export function fileName(title, fallback, ending) {
  const name = title
    // Signs that turn the direction of text could hide what kind of file it is.
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f-\u009f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '');
  const isKept = /^(con|prn|aux|nul|(com|lpt)\d)$/i.test(name);
  return `${name && !isKept ? name : fallback}.${ending}`;
}
export const pictureName = (title, fallback) =>
  fileName(title, fallback, 'png');

function drawShape(context, { type, points, ...shape }) {
  if (type === 'group') {
    shape.shapes.forEach((one) => drawShape(context, one));
    return;
  }
  context.beginPath();
  if (type === 'text') {
    context.font = fontFor(shape.isBold, FONT_SIZE);
    context.textAlign = shape.align === 'middle' ? 'center' : shape.align;
    context.fillStyle = token('ink');
    context.fillText(shape.text, shape.x, shape.y);
    return;
  }
  if (type === 'box') {
    const { x, y, width, height, radius } = shape;
    context.roundRect(x, y, width, height, radius);
  } else if (type === 'dot') {
    context.arc(shape.x, shape.y, shape.radius, 0, 2 * Math.PI);
  } else {
    points.forEach(([x, y]) => context.lineTo(x, y));
    if (type === 'shape') context.closePath();
  }
  if (shape.fill) {
    context.fillStyle = token(shape.fill);
    context.fill();
  }
  const line = type === 'line' ? 'ink' : shape.line;
  if (line) {
    context.strokeStyle = token(line);
    context.lineWidth = type === 'line' ? 1.5 : 1;
    context.lineJoin = 'round';
    context.stroke();
  }
}

// Resolves to a PNG as a Blob, with the title above the drawing, on white. Or to
// null if the browser can't make one. words is all the text in the drawing, and
// draw returns { width, height, shapes } once that text can be measured.
export async function makePicture({ title, words, draw }) {
  try {
    await loadFont(words);
    const { width, height, shapes } = draw();
    const titleFont = `600 ${TITLE_SIZE}px ${token('font-body')}`;
    await loadFont(title, [titleFont]);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const wide = Math.max(width, MIN_WIDTH);
    context.font = titleFont;
    const lines = wrap(title, wide, (text) => context.measureText(text).width);
    const top = MARGIN + TITLE_LINE * lines.length + MARGIN / 2;
    const fullWidth = wide + 2 * MARGIN;
    const fullHeight = top + height + MARGIN;
    const scale = pictureScale(fullWidth, fullHeight);
    // This also forgets the font set above.
    canvas.width = Math.floor(fullWidth * scale);
    canvas.height = Math.floor(fullHeight * scale);
    context.scale(scale, scale);
    context.fillStyle = token('panel');
    context.fillRect(0, 0, fullWidth, fullHeight);
    context.font = titleFont;
    context.fillStyle = token('ink');
    lines.forEach((text, index) =>
      context.fillText(text, MARGIN, MARGIN + TITLE_SIZE + TITLE_LINE * index),
    );
    context.translate(MARGIN, top);
    shapes.forEach((shape) => drawShape(context, shape));
    return await new Promise((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
  } catch {
    return null;
  }
}
