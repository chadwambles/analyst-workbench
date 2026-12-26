// What was pressed goes away, so the focus goes to what comes next: the first of
// these parts of an item that is on the page.
export function focusFirst(id, parts) {
  parts
    .map((part) => document.querySelector(`[data-field-id="${id}-${part}"]`))
    .find(Boolean)
    ?.focus();
}
