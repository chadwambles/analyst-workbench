import { showWhole } from './useWholeFocus.js';

// Opens the folded section that a field is in.
export function unfoldAround(field) {
  field
    ?.closest('[hidden]')
    ?.closest('section')
    .querySelector('[data-fold][aria-expanded="false"]')
    ?.click();
}

// Puts the cursor in a field of the page. fieldId: the id of the row or the item, and
// the part. What the field waits in unfolds first: its row, or its section.
export function goToField(page, fieldId) {
  const find = () =>
    page.querySelector(`[data-field-id="${CSS.escape(fieldId)}"]`);
  if (!find()) {
    const row = [...page.querySelectorAll('[data-row]')].find(({ dataset }) =>
      fieldId.startsWith(`${dataset.row}-`),
    );
    const closed = row
      ? row.querySelectorAll('[data-number][aria-expanded="false"]')
      : page.querySelectorAll(
          '[data-fields] [data-fold][aria-expanded="false"]',
        );
    for (const button of closed) button.click();
  }
  const field = find();
  unfoldAround(field);
  field.focus();
  showWhole(field);
}
