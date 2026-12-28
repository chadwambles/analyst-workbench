// What of a timeline goes in a picture, a web page or slides, and what stays out.
import { isFilled } from '../../lib/sheet/work.js';
import { sceneOf } from './draw/scene.js';
import { placed } from './findings.js';

// Returns { scene, left }. A lane that nothing in the file is in can have a name that
// was for this device only, so it stays out. left: how many of each stay out, and in
// ends the events with only their start in it.
export function inFiles(timeline) {
  const whole = sceneOf(timeline);
  const lanes = whole.lanes.filter(({ id }) =>
    whole.events.some(({ lane }) => lane === id),
  );
  const eras = timeline.eras.filter(({ name, start, end }) =>
    [name, start, end].some(isFilled),
  );
  return {
    scene: { ...whole, lanes },
    left: {
      events: timeline.events.length - whole.events.length,
      lanes: whole.lanes.length - lanes.length,
      eras: eras.length - whole.eras.length,
      ends: placed(timeline).filter(
        ({ event, end }) => isFilled(event.end) && !end,
      ).length,
    },
  };
}
