// R15 in specs/timeline-builder.md: a picture of what is on screen, or of all of it.
import { mostScale } from '../../lib/picture.js';
import { lay } from './draw/lay.js';
import { zoomOf } from './draw/notes.js';
import {
  colorsOf,
  legendOf,
  paint,
  paintLegend,
  penFor,
} from './draw/paint.js';
import { isOver, put } from './draw/text.js';

const MARGIN = 24;
const LEAST_WIDTH = 1920;
const SHARP = 2;
const LEAST_TEXT = 20 / 13; // The smallest text is 13 pixels on the page.
const WIDE = 952; // The whole timeline is drawn as on a computer, also on a phone.

// was: what is on screen, { width, height, isNarrow, left, top, zoom }.
// kind: 'view' or 'whole'. Returns what makePicture needs, with the size it gets in
// pixels, or with isTooLong. outside: how many events are not in it.
export function pictureOf({ scene, layout, kind, was, today, measure }) {
  const isWhole = kind === 'whole';
  // Drawn as on a computer, on a phone.
  const isOther = isWhole && (was.isNarrow || was.width === 0);
  const room = isOther
    ? { width: WIDE, height: 400, isNarrow: false, zoom: null }
    : was;
  const { width, height: seen, isNarrow, zoom } = room;
  const drawing = lay(scene, {
    ...{ layout, width, height: seen, isNarrow, zoom },
    ...{ today, measure },
  });
  // Without the lanes that stay out, it can be less tall than on screen.
  const top = Math.max(0, Math.min(was.top, drawing.height - seen));
  const view = isWhole
    ? { left: 0, top: 0, width: drawing.width, height: drawing.height }
    : {
        left: was.left,
        top,
        width,
        height: Math.min(seen, drawing.height),
      };
  const outside = drawing.events.filter(
    ({ mark }) =>
      !isOver(mark, {
        ...view,
        x: view.left + (drawing.left ?? 0),
        y: view.top,
        width: view.width - (drawing.left ?? 0),
      }),
  ).length;
  const title = put('big', scene.title, {
    ...{ x: 0, y: 0, width: view.width, measure },
  });
  const legend = legendOf(scene.lanes, view.width, measure);
  const wide = view.width + 2 * MARGIN;
  const tall =
    MARGIN + title.height + MARGIN / 2 + view.height + legend.height + MARGIN;
  const most = mostScale(wide, tall);
  const least = Math.max(LEAST_WIDTH / wide, LEAST_TEXT);
  const scale = Math.max(least, Math.min(SHARP, most));
  const size = [Math.ceil(wide * scale - 0.001), Math.ceil(tall * scale)];
  return {
    ...{ drawing, view, title, legend, isNarrow, wide, tall, size },
    ...{ isOther, outside, ...zoomOf(drawing) },
    scale: size[0] / wide,
    isTooLong: least > most,
  };
}

// Draws a picture on a canvas. theme, token and fontOf: see draw/paint.js.
export function drawPicture(canvas, plan, { theme, token, fontOf }) {
  const { drawing, view, title, legend, isNarrow, wide, tall, size } = plan;
  [canvas.width, canvas.height] = size;
  const context = canvas.getContext('2d');
  const colors = colorsOf(theme, token);
  context.scale(plan.scale, plan.scale);
  const pen = penFor(context, { colors, fontOf });
  pen.fill(colors.paper, 0, 0, wide, tall + 1);
  pen.text(title, MARGIN, MARGIN);
  context.translate(MARGIN, MARGIN + title.height + MARGIN / 2);
  paint(context, drawing, { view, colors, fontOf, isNarrow });
  context.translate(0, view.height);
  paintLegend(context, legend, { width: view.width, colors, fontOf });
}
