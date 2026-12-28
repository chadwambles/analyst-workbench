// Draws the boxes of paper.js on a canvas, as Paper.module.css does on a page. What
// stays in view on a page is where it is at that place of the scroll.
import { boxesOf, lineHeight } from './paper.js';
import { put, styleOf } from './text.js';

const NOW = { size: 14, isBold: true };
const RADIUS = 4;
// Whether a text starts in a language that runs from right to left.
const isFromRight = (lines) =>
  /^\P{L}*[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/u.test(lines.join(' '));
const SHADES = ['paper', 'band', 'line', 'text', 'quiet', 'event', 'soft'];

// The colors of a theme. token(name) gives the value of a color.
export function colorsOf(theme, token) {
  const own = Object.fromEntries(
    SHADES.map((name) => [name, token(`timeline-${theme}-${name}`)]),
  );
  const start = theme === 'night' ? 'timeline-night' : 'timeline';
  return {
    ...own,
    edge: (color) => (color ? token(`${start}-${color}`) : own.event),
    fill: (color) => (color ? token(`${start}-${color}-soft`) : own.soft),
  };
}

// A pen for one canvas. fontOf(size, isBold) gives a font.
export function penFor(context, { colors, fontOf, isNarrow = false }) {
  // As wide as it was measured, in any size.
  context.textRendering = 'geometricPrecision';
  const fill = (color, x, y, width, height, radius = 0) => {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fill();
  };
  // Lines of text from y down, each in the middle of its line as on a page.
  function write(lines, x, y, { size, line, isBold, color }) {
    context.font = fontOf(size, isBold);
    context.fillStyle = color;
    context.textAlign = 'left';
    context.direction = isFromRight(lines) ? 'rtl' : 'ltr';
    context.textBaseline = 'alphabetic';
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } =
      context.measureText('Mg');
    const base = (line - up - down) / 2 + up;
    lines.forEach((words, index) =>
      context.fillText(words, x, y + index * line + base),
    );
  }
  function text({ kind, lines, isPale }, x, y) {
    const style = kind === 'now' ? NOW : styleOf(kind, isNarrow);
    const isQuiet = kind === 'quiet' || isPale;
    write(lines, x, y, {
      size: style.size,
      line: lineHeight(kind, isNarrow),
      isBold: Boolean(style.isBold) && !isPale,
      color: isQuiet ? colors.quiet : colors.text,
    });
  }
  const widthOf = ({ kind, lines }) => {
    const style = kind === 'now' ? NOW : styleOf(kind, isNarrow);
    context.font = fontOf(style.size, style.isBold);
    return Math.max(...lines.map((words) => context.measureText(words).width));
  };
  return { fill, write, text, widthOf };
}

// view: { left, top, width, height }, the part of the drawing to show, at 0, 0.
export function paint(context, drawing, { view, colors, fontOf, isNarrow }) {
  const pen = penFor(context, { colors, fontOf, isNarrow });
  const { left, top, width, height } = view;

  function mark({ x, y, width: wide, height: tall, look, color, kids }) {
    const isDot = look === 'dot';
    const edge = isDot ? 2.5 : 1.5;
    context.fillStyle = look === 'vague' ? colors.paper : colors.fill(color);
    context.strokeStyle = colors.edge(color);
    context.lineWidth = edge;
    context.setLineDash(look === 'vague' ? [4, 3] : []);
    context.beginPath();
    context.roundRect(
      x + edge / 2,
      y + edge / 2,
      wide - edge,
      tall - edge,
      isDot ? (wide - edge) / 2 : RADIUS - edge / 2,
    );
    context.fill();
    context.stroke();
    context.setLineDash([]);
    for (const kid of kids ?? []) {
      const at = Math.min(
        Math.max(x + 8, left + kid.stick.left),
        x + wide - pen.widthOf(kid) - 2,
      );
      const line = lineHeight(kid.kind, isNarrow);
      pen.text(kid, at, y + (tall - line * kid.lines.length) / 2);
    }
  }

  function draw(box, color) {
    const { look, x = 0, y = 0, width: wide, height: tall, kids } = box;
    if (box.event) {
      for (const kid of kids) draw({ ...kid, color: box.color }, box.color);
      return;
    }
    switch (look) {
      case 'band':
        pen.fill(colors.band, x, y, wide, tall);
        break;
      case 'rule':
        pen.fill(colors.line, x, y, wide, tall);
        break;
      case 'line':
        pen.fill(colors.quiet, x, y, wide, tall);
        break;
      case 'stem':
        context.globalAlpha = 0.5;
        pen.fill(colors.quiet, x, y, wide, tall);
        context.globalAlpha = 1;
        break;
      case 'today':
        pen.fill(colors.text, x, y, wide, tall);
        break;
      case 'edge':
        pen.fill(colors.edge(color), x, y, wide, tall);
        break;
      case 'dashed':
        for (let at = 0; at < tall; at += 10) {
          pen.fill(colors.quiet, x, y + at, wide, Math.min(5, tall - at));
        }
        break;
      case 'strip':
        pen.fill(colors.fill(color), x, y, wide, tall, RADIUS);
        for (const kid of kids ?? []) {
          const at = Math.min(
            Math.max(x + 8 + (kid.shift ?? 0), left + kid.stick.left),
            Math.max(x + 8 + (kid.shift ?? 0), x + wide - pen.widthOf(kid)),
          );
          pen.text(kid, at, y + 2);
        }
        break;
      case 'word':
        pen.fill(colors.paper, x, y, pen.widthOf(box) + 8, 20);
        pen.text(box, x, y);
        break;
      case 'text':
        pen.text(box, x, y);
        break;
      case 'dot':
      case 'bar':
      case 'vague':
        mark(box);
        break;
      case 'lanes':
        for (const lane of kids) drawLane(lane, wide);
        break;
      case 'axis':
        pen.fill(colors.paper, 0, top, wide, tall - 1);
        pen.fill(colors.line, 0, top + tall - 1, wide, 1);
        for (const kid of kids) {
          if (kid.kind !== 'now') pen.text(kid, kid.x, top + kid.y);
          else {
            const own = pen.widthOf(kid);
            const at = kid.x - own / 2;
            pen.fill(colors.paper, at - 6, top + kid.y, own + 12, 20);
            pen.text(kid, at, top + kid.y);
          }
        }
        break;
      case 'corner':
        pen.fill(colors.paper, left, top, wide, tall - 1);
        pen.fill(colors.line, left, top + tall - 1, wide, 1);
        break;
      default: // An area is only for a press.
    }
  }
  function drawLane({ look, y, height: tall, kids }, wide) {
    pen.fill(colors.paper, left, y, wide, tall);
    pen.fill(colors.line, left, y + tall - 1, wide, 1);
    if (look !== 'lane') return;
    pen.fill(colors.line, left + wide - 1, y, 1, tall);
    const [name] = kids;
    const own = lineHeight(name.kind, isNarrow) * name.lines.length;
    const at = Math.max(
      y + 12,
      Math.min(top + name.stick.top, y + tall - own - 1),
    );
    pen.text(name, left + 12, at);
  }

  context.save();
  context.beginPath();
  context.rect(0, 0, width, height);
  context.clip();
  context.translate(-left, -top);
  const boxes = boxesOf(drawing, {
    view: { from: left, to: left + width },
    isNarrow,
  });
  for (const box of boxes) draw(box, box.color);
  context.restore();
}

const GAP = 16;
const LINE = 18;

// The names of the colors under a drawing: { height, items }. measure: see text.js.
export function legendOf(lanes, width, measure) {
  const items = [];
  let [x, y] = [12, 8];
  let tall = 0;
  for (const { name, color } of lanes.filter((lane) => lane.color)) {
    const room = { x: 0, y: 0, width: width - 42, measure };
    const words = put('small', name, room);
    if (x > 12 && x + 18 + words.width > width - 12) {
      x = 12;
      y += tall + 4;
      tall = 0;
    }
    items.push({ x, y, color, lines: words.lines });
    tall = Math.max(tall, words.lines.length * LINE);
    x += 18 + words.width + GAP;
  }
  return { items, height: items.length > 0 ? y + tall + 7 : 0 };
}

export function paintLegend(context, legend, { width, colors, fontOf }) {
  if (legend.items.length === 0) return;
  const pen = penFor(context, { colors, fontOf });
  pen.fill(colors.line, 0, 0, width, 1);
  for (const { x, y, color, lines } of legend.items) {
    context.fillStyle = colors.fill(color);
    context.strokeStyle = colors.edge(color);
    context.lineWidth = 1.5;
    context.beginPath();
    const middle = y + (lines.length * LINE) / 2;
    context.roundRect(x + 0.75, middle - 5.25, 10.5, 10.5, 3);
    context.fill();
    context.stroke();
    pen.text({ kind: 'small', lines }, x + 18, y);
  }
}
