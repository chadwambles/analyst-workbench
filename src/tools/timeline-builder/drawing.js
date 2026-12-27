// R10 and R11 in specs/timeline-builder.md: where everything on a timeline goes. The
// parts are in draw/, and the downloaded web page has the same ones.
import { lay } from './draw/lay.js';
import { sceneOf } from './draw/scene.js';

// zoom: pixels for a day, or null for all of it in view. today: the number of the day.
// measure(text, isBold): the width at 14 pixels. height: of the box it is in.
export const draw = (timeline, options) => lay(sceneOf(timeline), options);

export const hiddenWords = (count) =>
  `${count === 1 ? "1 title doesn't" : `${count.toLocaleString('en-US')} titles don't`} fit. Zoom in, or use Vertical.`;
