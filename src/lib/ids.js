// A unique id for a new item. Works in every browser on https and localhost.
export function newId() {
  return crypto.randomUUID();
}
