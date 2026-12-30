import { unfoldAround } from '../../lib/goToField.js';

// The field of an item or a row, by its part. It may have come up just now, and what it is in
// opens.
export function focusField(id, part) {
  const field = document.querySelector(
    `[data-field-id="${CSS.escape(`${id}-${part}`)}"]`,
  );
  unfoldAround(field);
  field?.focus();
}
