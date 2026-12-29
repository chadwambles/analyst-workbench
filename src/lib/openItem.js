// A link to one item of a tool. Its id is in the part of the address that browsers
// keep to themselves. It is an id that the site made, and nothing that was typed.
const START = '#item=';

export const itemPath = (toolId, itemId) =>
  `/tools/${toolId}${START}${encodeURIComponent(itemId)}`;

// The id in the address, once. Without this, a refresh would go back to that item
// after the visitor has opened another.
export function takeAskedItem() {
  const { hash, pathname } = window.location;
  if (!hash.startsWith(START)) return null;
  window.history.replaceState(window.history.state, '', pathname);
  try {
    return decodeURIComponent(hash.slice(START.length));
  } catch {
    return null;
  }
}
