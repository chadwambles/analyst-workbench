import { decodeText } from './import.js';

// Reads a file that the visitor chose. Returns { status, name }: ok (with text),
// large (over limit, in bytes) or failed. name: of the file.
export async function decodeFile(file, limit = Infinity) {
  const { name } = file;
  if (file.size > limit) return { status: 'large', name };
  try {
    return { status: 'ok', name, text: decodeText(await file.arrayBuffer()) };
  } catch {
    return { status: 'failed', name };
  }
}
