// The lines under a drawing: what the site and the web page say about it.
export const HAS_BOX = ['horizontal', 'swimlane']; // In the others the details are in view.

// canZoomIn: whether zooming in can still make room.
export const hiddenWords = (count, canZoomIn = true) =>
  `${count === 1 ? "1 title doesn't" : `${count.toLocaleString('en-US')} titles don't`} fit. ${canZoomIn ? 'Zoom in, or use' : 'Use'} Vertical.`;

export function zoomOf({ zoom, least, most }) {
  const canZoom = most !== undefined;
  return {
    canZoom,
    canZoomIn: canZoom && zoom < most * 0.999,
    canZoomOut: canZoom && zoom > least * 1.001,
  };
}

export function notesOf(drawing, { layout, isNarrow }) {
  const isScaled = drawing.isToScale || (isNarrow && layout === 'horizontal');
  return [
    drawing.hidden > 0 &&
      hiddenWords(drawing.hidden, zoomOf(drawing).canZoomIn),
    !isScaled && 'In order of time, not to scale.',
    drawing.isShort && 'Long stretches are shortened where the line is dashed.',
  ].filter(Boolean);
}
