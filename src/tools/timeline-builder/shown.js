// What the drawing of a timeline shows, for the pages that take its place.
let shown = null;

export function rememberView(id, look) {
  shown = { id, look };
  return () => {
    if (shown?.look === look) shown = null;
  };
}

// { left, top, width, height, isNarrow, zoom }, or null when no drawing is in view.
export function viewOf(id) {
  if (shown?.id !== id) return null;
  const view = shown.look();
  return view.width > 0 ? view : null;
}
