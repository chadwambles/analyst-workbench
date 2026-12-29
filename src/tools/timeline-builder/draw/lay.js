import { horizontal, swimlane, ticksIn } from './across.js';
import { lanesDown, vertical } from './down.js';
import { spine, storyline, zigzag } from './story.js';
import { NARROW } from './text.js';

const HEIGHT = 400;
// Of a wider paper, only the marks in view are worked out, see paper.js.
export const FEW = 20_000;
const STORIES = { zigzag, storyline, spine };

const withTicks = (drawing) =>
  drawing.width > FEW ? drawing : { ...drawing, ticks: ticksIn(drawing) };

// Where everything in a scene goes. See drawing.js for the options. A layout that isn't
// there is drawn as vertical.
// isNarrow: on the site the page says so, because the box is a little smaller.
export function lay(
  scene,
  { layout, width, height = HEIGHT, isNarrow = width < NARROW, ...others },
) {
  const options = { ...others, width, height, isNarrow };
  if (scene.events.length + scene.eras.length === 0) {
    const isDown = isNarrow || !['horizontal', 'swimlane'].includes(layout);
    return {
      ...vertical({ ...scene, isToday: false }, options),
      isDown,
      isToScale: !isDown,
    };
  }
  if (Object.hasOwn(STORIES, layout)) return STORIES[layout](scene, options);
  if (isNarrow) {
    if (layout === 'swimlane') return lanesDown(scene, options);
    return vertical(scene, { ...options, isBrief: layout === 'horizontal' });
  }
  if (layout === 'horizontal') return withTicks(horizontal(scene, options));
  if (layout === 'swimlane') return withTicks(swimlane(scene, options));
  return vertical(scene, options);
}
