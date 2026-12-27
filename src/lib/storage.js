// Saves each tool's work in this browser. Nothing here throws when storage
// fails. Every call returns a status, so the tool can show a message and keep
// what is on screen.

export function keyFor(toolId) {
  if (typeof toolId !== 'string' || !/^[a-z]+(-[a-z]+)*$/.test(toolId)) {
    throw new Error(`Not a tool id: ${toolId}`);
  }
  return `aw:${toolId}:v1`;
}

function parse(text) {
  try {
    return { status: 'ok', data: JSON.parse(text) };
  } catch {
    return { status: 'damaged', text };
  }
}

function read(key) {
  let text;
  try {
    // Even naming localStorage throws when the browser blocks it.
    text = localStorage.getItem(key);
  } catch {
    return { status: 'blocked' };
  }
  return text === null ? { status: 'empty' } : parse(text);
}

function reasonFor(error) {
  switch (error?.name) {
    case 'QuotaExceededError':
    case 'NS_ERROR_DOM_QUOTA_REACHED': // Older Firefox
      return 'full';
    case 'SecurityError':
      return 'blocked';
    default:
      return 'failed';
  }
}

// Returns { status }: ok (with data), empty, damaged (with the saved text)
// or blocked.
export function load(toolId) {
  return read(keyFor(toolId));
}

// Returns { status }: ok, full, blocked, damaged or failed. Unless it is ok,
// whatever was saved before is still there. Saved work that cannot be read is
// only replaced when replaceDamaged is true.
export function save(toolId, data, { replaceDamaged = false } = {}) {
  const key = keyFor(toolId);

  let text;
  try {
    text = JSON.stringify(data);
  } catch {
    return { status: 'failed' };
  }
  if (text === undefined) return { status: 'failed' };

  const { status } = read(key);
  if (status === 'blocked') return { status };
  if (status === 'damaged' && !replaceDamaged) return { status };

  try {
    localStorage.setItem(key, text);
    return { status: 'ok' };
  } catch (error) {
    return { status: reasonFor(error) };
  }
}

// The saved text as it is, or null when there is none.
export function readText(toolId) {
  try {
    return localStorage.getItem(keyFor(toolId));
  } catch {
    return null;
  }
}

// Puts back what readText gave. For taking back a change to several tools at once.
export function putBack(toolId, text) {
  const key = keyFor(toolId);
  try {
    if (text === null) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
    return true;
  } catch {
    return false;
  }
}

// Calls listener when another tab saves this tool's work. Returns a function
// that stops listening.
export function onOtherTabSave(toolId, listener) {
  const key = keyFor(toolId);
  const handle = (event) => event.key === key && listener();
  window.addEventListener('storage', handle);
  return () => window.removeEventListener('storage', handle);
}
