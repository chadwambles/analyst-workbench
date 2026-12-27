import { decodeText } from './import.js';

// limit: the most bytes, or a function that gets the name of the file and says so.
export const limitFor = (limit, name) =>
  typeof limit === 'function' ? limit(name) : limit;

// Reads a file that the visitor chose. Returns { status, name }: ok (with text),
// large (over limit) or failed. name: of the file.
export async function decodeFile(file, limit = Infinity) {
  const { name } = file;
  if (file.size > limitFor(limit, name)) return { status: 'large', name };
  try {
    return { status: 'ok', name, text: decodeText(await file.arrayBuffer()) };
  } catch {
    return { status: 'failed', name };
  }
}
