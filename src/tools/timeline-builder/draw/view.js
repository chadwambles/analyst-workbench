// What is in view in the box around a drawing, and where to scroll it. box: the element,
// or anything with its scrollLeft, scrollTop, clientWidth and clientHeight.

// The part of the box that nothing lies over.
const clearOf = ({ left = 0, axis = 0 }, { clientWidth, clientHeight }) => ({
  left,
  top: axis,
  width: clientWidth - left,
  height: clientHeight - axis,
});
const middleOf = ({ x, y, width = 0, height = 0 }) => ({
  x: x + width / 2,
  y: y + height / 2,
});

export const dayAt = ({ from, start, zoom }, x) => from + (x - start) / zoom;

// The event nearest to the middle of the view, and the day there: { id, day }.
export function centerOf(drawing, box) {
  const clear = clearOf(drawing, box);
  const x = box.scrollLeft + clear.left + clear.width / 2;
  const y = box.scrollTop + clear.top + clear.height / 2;
  const far = (event) => {
    const middle = middleOf(event.mark);
    return Math.abs(drawing.isDown ? middle.y - y : middle.x - x);
  };
  let best = null;
  for (const event of drawing.events) {
    if (!best || far(event) < far(best)) best = event;
  }
  return {
    id: best?.id,
    day: drawing.isDown ? best?.from : dayAt(drawing, x),
  };
}

// Where to scroll so that one is in view: an event, or today. Nothing when it is.
export function scrollFor(drawing, one, box, isMiddle = false) {
  if (!one) return null;
  const clear = clearOf(drawing, box);
  const { x, y, width = 0, height = 0 } = one.mark ?? one;
  if (isMiddle) {
    return {
      left: drawing.isDown ? 0 : x + width / 2 - clear.left - clear.width / 2,
      top: one.y ? y + height / 2 - clear.top - clear.height / 2 : 0,
    };
  }
  const EDGE = 24;
  // No further than needed, and its start when it is longer than the box.
  const along = (at, size, now, before, room) => {
    const first = at - before - EDGE;
    const last = at + size - before - room + EDGE;
    if (now > first || size + 2 * EDGE > room) return Math.max(0, first);
    return Math.max(now, last);
  };
  const left = drawing.isDown
    ? 0
    : along(x, width, box.scrollLeft, clear.left, clear.width);
  const top = along(y, height, box.scrollTop, clear.top, clear.height);
  return left === box.scrollLeft && top === box.scrollTop
    ? null
    : { left, top };
}

// The first event of which something is in view.
export function firstInView(drawing, box) {
  const clear = clearOf(drawing, box);
  return drawing.events.find(({ mark }) =>
    drawing.isDown
      ? mark.y + mark.height > box.scrollTop + clear.top
      : mark.x + mark.width > box.scrollLeft + clear.left,
  )?.id;
}

export function isInView(drawing, one, box) {
  if (!one) return true;
  const clear = clearOf(drawing, box);
  if (drawing.isDown) {
    // A swimlane on a phone has one in each lane.
    return drawing.todays.some(
      ({ y }) => y >= box.scrollTop && y <= box.scrollTop + box.clientHeight,
    );
  }
  const x = one.x - box.scrollLeft - clear.left;
  return x >= 0 && x <= clear.width;
}

// Where a new drawing goes. held: { day, at }, a day that stays so far from the edge, or
// { id }, an event that stays in the middle.
// middle: from centerOf. isOther: it is in another layout.
export function placeOf(drawing, box, { held, middle, isOther }) {
  const xOf = (day) => drawing.start + (day - drawing.from) * drawing.zoom;
  if (held?.day !== undefined && !drawing.isDown) {
    return { left: xOf(held.day) - held.at, top: box.scrollTop };
  }
  if (held?.id && drawing.isDown) {
    const event = drawing.events.find(({ id }) => id === held.id);
    return scrollFor(drawing, event, box, true);
  }
  if (!middle) return null;
  const event = drawing.events.find(({ id }) => id === middle.id);
  if (drawing.isDown || isOther) {
    // Typing changes a drawing that runs down too, and then it stays where it is.
    if (!isOther && !drawing.isShort) return null;
    return scrollFor(drawing, event, box, true);
  }
  const clear = clearOf(drawing, box);
  return {
    left: xOf(middle.day) - clear.left - clear.width / 2,
    top: box.scrollTop,
  };
}
