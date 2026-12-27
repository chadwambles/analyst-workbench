import { unfoldAround } from './goToField.js';

// What was pressed goes away, so the focus goes to what comes next: the first of
// these parts of an item that is on the page.
export function focusFirst(id, parts) {
  const field = parts
    .map((part) => document.querySelector(`[data-field-id="${id}-${part}"]`))
    .find(Boolean);
  unfoldAround(field);
  field?.focus();
}

// The first button in part of a page that does more than fold a section.
export const firstButton = (element) =>
  element?.querySelector('button:not([data-fold])');
