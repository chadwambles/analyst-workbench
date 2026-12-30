// The field of an item or a row, by its part. It may have come up just now.
export const focusField = (id, part) =>
  document
    .querySelector(`[data-field-id="${CSS.escape(`${id}-${part}`)}"]`)
    ?.focus();
